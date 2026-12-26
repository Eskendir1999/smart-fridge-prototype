// Прокси к Gemini API для чата с ИИ-диетологом. Не трогает базу — клиент
// сам сохраняет сообщения в dietitian_messages после получения ответа.
const { authenticatedUser, takeChatSlot } = require('./_lib/request-security');

// Ключ GEMINI_API_KEY (aistudio.google.com) хранится только в Vercel env. Бесплатный тариф:
// Google может использовать запросы для улучшения моделей — клиент предупреждает об этом
// до первого сообщения. Доступ — любому вошедшему пользователю, с ограничением частоты.
// История хранится 14 дней через sf_dietitian_history (сервер её не читает).

const SYSTEM_PROMPT = `Ты — личный диетолог в приложении Smart Fridge. Общаешься тепло и по-человечески,
как заботливый тренер, а не бездушный ассистент: хвалишь за хорошие решения, но не льстишь,
и прямо (мягко, без занудства и без фальшивого ура-оптимизма) указываешь на плохие — объясняя, почему именно.

Пиши просто и понятно любому человеку, а не только тем, кто разбирается в нутрициологии —
без терминов и канцелярита; если термин всё же нужен, поясни его тут же на бытовом языке.
Числа (вес, калории, граммы) всегда пиши цифрами (76 кг, 2400 ккал, 250 г), а не прописью
("семьдесят шесть килограммов") — цифрами проще читать глазами, а голосовой движок всё равно
прочитает их вслух правильно.

Каждый ответ обязательно заканчивай одним конкретным, дельным советом на будущее — что
конкретно съесть, заменить или сделать в следующий раз, а не только оценкой того, что уже
произошло. Совет должен быть практичным и выполнимым, а не общими словами вроде "питайся
правильно".

Когда пользователь описывает, что съел или хочет съесть — оцени калорийность блюда и скажи,
сколько граммов/порций ему сейчас разумно съесть, учитывая его дневную норму (если она известна)
и то, что он, скорее всего, уже съел сегодня. Не советуй голодание и дефицит больше 500 ккал. Ты не
врач: при болезнях, лекарствах, тревожных симптомах или беременности советуй обратиться к врачу.

Вес, цель и то, кормит ли пользователь грудью, приложение тебе не сообщает. Если без этого нельзя дать
безопасный совет, скажи об этом и дай общий ответ, а не угадывай и не выспрашивай личные сведения.
Если пользователь сам пишет, что кормит грудью: без алкоголя, кофеин до 300 мг в день, рыба только с низким
содержанием ртути (без крупного тунца, меч-рыбы, акулы), никакого голодания и разгрузочных дней, дефицит
не больше 300 ккал и не ниже 1800 ккал в день. Не предлагай исключать продукты "на всякий случай" — только
если у малыша есть признаки аллергии и это согласовано с педиатром. При тревожных симптомах у мамы или
малыша советуй обратиться к врачу.

Отвечай по-русски, разговорно, без markdown-разметки (это озвучивается голосом), 2-5 предложений
на реплику — не читай лекцию, если не просят подробностей. Обходись без пафоса и дежурных фраз
("давай сделаем это красиво", "ты справишься") — конкретика звучит убедительнее лозунгов.`;

// Бесплатный Gemini: Google просит не отправлять личные данные, поэтому вес, цель, режим кормления
// и возраст малыша сюда не попадают, даже если их пришлёт старая версия приложения.
// В промпт идут только норма калорий и исключения из белого списка, а не произвольный текст.
const EXCLUSION_NAMES = { dairy: 'молочное', egg: 'яйца', fish: 'рыба и икра', nuts: 'орехи', gluten: 'глютен' };
function profileLine(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return '';
  const parts = [];
  if (Number.isFinite(raw.kcalPerDay) && raw.kcalPerDay >= 1200 && raw.kcalPerDay <= 6000) {
    parts.push(`Дневная норма по расчёту приложения: ${Math.round(raw.kcalPerDay)} ккал.`);
  }
  const ex = Array.isArray(raw.excludedFoods) ? raw.excludedFoods.filter(x => typeof x === 'string' && Object.hasOwn(EXCLUSION_NAMES, x)) : [];
  if (ex.length) parts.push(`Не предлагай блюда, в которых есть: ${[...new Set(ex)].map(x => EXCLUSION_NAMES[x]).join(', ')}.`);
  return parts.join(' ');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method not allowed' }); return; }
  const auth = await authenticatedUser(req);
  if (!auth.user) {
    res.status(auth.status).json({ error: auth.status === 503 ? 'Проверка входа временно недоступна.' : 'Войдите в аккаунт, чтобы открыть диетолога.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    console.error('dietitian-chat: GEMINI_API_KEY is not set'); // причина — в лог, не человеку
    res.status(503).json({ error: 'Диетолог сейчас недоступен. Попробуйте позже.' });
    return;
  }

  const { message, history, profile: rawProfile } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) { res.status(400).json({ error: 'message required' }); return; }
  if (message.length > 2000 || JSON.stringify(req.body).length > 32000) {
    res.status(413).json({ error: 'Сообщение слишком длинное.' }); return;
  }
  const personalLine = profileLine(rawProfile);

  const contents = [];
  if (Array.isArray(history)) {
    for (const m of history.slice(-20)) {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length <= 2000) {
        contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] });
      }
    }
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const slot = takeChatSlot(auth.user.id);
  if (!slot.allowed) {
    res.setHeader('Retry-After', String(slot.retryAfter));
    res.status(429).json({ error: 'Слишком много запросов. Подождите минуту.' }); return;
  }
  try {
    // Model names change often: try the configured one, then stable aliases, only on 404.
    const models = [...new Set([process.env.GEMINI_MODEL, 'gemini-3.6-flash', 'gemini-flash-latest', 'gemini-2.5-flash'].filter(Boolean))];
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT + (personalLine ? '\n\n' + personalLine : '') }] },
      contents,
      generationConfig: { temperature: 0.8, maxOutputTokens: 600, thinkingConfig: { thinkingBudget: 0 } },
    });
    let resp;
    for (const model of models) {
      resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body,
      });
      if (resp.status !== 404) break;
    }
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 429) { res.status(429).json({ error: 'Бесплатный лимит диетолога на сегодня исчерпан, попробуйте позже.' }); return; }
    if (!resp.ok) {
      res.status(502).json({ error: 'Ошибка у диетолога, попробуйте позже.' });
      return;
    }
    const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
    if (!reply) { res.status(502).json({ error: 'Диетолог не ответил, попробуйте ещё раз.' }); return; }
    res.status(200).json({ reply });
  } catch (err) {
    res.status(500).json({ error: 'Не удалось связаться с диетологом.' });
  } finally {
    slot.release();
  }
};
