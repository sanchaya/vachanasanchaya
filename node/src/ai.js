import { isKannada, tokens } from './text.js';
import { VACHANAS, verse } from './views/ui.js';

const openai = (url, headers = {}) => ({
  url: () => url,
  headers: (key) => ({ authorization: `Bearer ${key}`, ...headers }),
  body: (model, system, prompt) => ({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], temperature: 0.7, max_tokens: 2000 }),
  answer: (r) => r.choices?.[0]?.message?.content,
});

/** Model names at the other services change often. They are kept as the Rails site had them. */
export const PROVIDERS = {
  anthropic: {
    name: 'Anthropic', models: [['claude-sonnet-5-6', 'Claude Sonnet 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']],
    url: () => 'https://api.anthropic.com/v1/messages',
    headers: (key) => ({ 'x-api-key': key, 'anthropic-version': '2023-06-01' }),
    body: (model, system, prompt) => ({ model, max_tokens: 16000, system, messages: [{ role: 'user', content: prompt }] }),
    answer: (r) => (r.stop_reason === 'refusal' ? null : r.content?.filter((b) => b.type === 'text').map((b) => b.text).join('\n')),
  },
  google: {
    name: 'Google Gemini', models: [['gemini-2.0-flash', 'Gemini 2.0 Flash'], ['gemini-2.0-flash-lite', 'Gemini 2.0 Flash Lite'], ['gemini-1.5-flash', 'Gemini 1.5 Flash'], ['gemini-1.5-pro', 'Gemini 1.5 Pro']],
    url: (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    headers: (key) => ({ 'x-goog-api-key': key }),
    body: (model, system, prompt) => ({ contents: [{ role: 'user', parts: [{ text: prompt }] }], system_instruction: { parts: [{ text: system }] }, generation_config: { temperature: 0.7, max_output_tokens: 2000 } }),
    answer: (r) => r.candidates?.[0]?.content?.parts?.map((p) => p.text).join(''),
  },
  openai: { name: 'OpenAI', models: [['gpt-4o-mini', 'GPT-4o Mini'], ['gpt-4o', 'GPT-4o'], ['gpt-3.5-turbo', 'GPT-3.5 Turbo']], ...openai('https://api.openai.com/v1/chat/completions') },
  openrouter: {
    name: 'OpenRouter', models: [['google/gemini-2.0-flash-001', 'Gemini 2.0 Flash'], ['meta-llama/llama-3.3-70b-instruct', 'Llama 3.3 70B'], ['deepseek/deepseek-chat', 'DeepSeek V3'], ['qwen/qwen-2.5-72b-instruct', 'Qwen 2.5 72B'], ['microsoft/phi-3-mini-128k-instruct', 'Phi-3 Mini'], ['anthropic/claude-3.5-haiku', 'Claude 3.5 Haiku'], ['cohere/command-r-plus-08-2024', 'Command R+'], ['mistralai/mistral-7b-instruct', 'Mistral 7B']],
    ...openai('https://openrouter.ai/api/v1/chat/completions'),
  },
  groq: { name: 'Groq', models: [['llama-3.3-70b-versatile', 'Llama 3.3 70B'], ['llama-3.1-8b-instant', 'Llama 3.1 8B'], ['mixtral-8x7b-32768', 'Mixtral 8x7B'], ['gemma2-9b-it', 'Gemma 2 9B']], ...openai('https://api.groq.com/openai/v1/chat/completions') },
  together: { name: 'Together AI', models: [['meta-llama/Llama-3.2-3B-Instruct-Turbo', 'Llama 3.2 3B'], ['microsoft/Phi-3.5-mini-instruct', 'Phi-3.5 Mini'], ['Qwen/Qwen2.5-7B-Instruct-Turbo', 'Qwen 2.5 7B'], ['mistralai/Mistral-7B-Instruct-v0.3', 'Mistral 7B v0.3'], ['google/gemma-2-9b-it', 'Gemma 2 9B']], ...openai('https://api.together.xyz/v1/chat/completions') },
};

/** The texts sent with the question: whole words first, then parts of words. Those with most of the words lead. */
export async function sourcesFor(site, q) {
  const { corpus, db } = site;
  const words = [...new Set([...tokens(q)].map((t) => t.text).filter((w) => [...w].length >= 3 || (isKannada(w) && [...w].length >= 2)))].slice(0, 12);
  for (const [mode, list] of [['exact', words], ['starts', words.slice(0, 4)], ['contains', words.slice(0, 3)]]) {
    const score = new Map();
    for (const w of list) for (const h of corpus.byVachana(corpus.search(w, mode))) score.set(h.id, (score.get(h.id) ?? 0) + 1);
    if (score.size) return { total: score.size, rows: await db.byIds(VACHANAS, [...score].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([id]) => id)) };
  }
  return { total: 0, rows: [] };
}

export async function ask(site, { q, provider, model, key, t }) {
  const p = PROVIDERS[provider];
  if (!q) return { error: t('ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ.', 'Write a question.') };
  if (!p || !p.models.some(([m]) => m === model)) return { error: t('ಪಟ್ಟಿಯಿಂದ ಮಾದರಿ ಆರಿಸಿ.', 'Choose a model from the list.') };
  if (!key) return { error: t(`${p.name} ಬಳಸಲು ಎಪಿಐ ಕೀ ಬೇಕು.`, `${p.name} needs an API key.`) };
  const { total, rows } = await sourcesFor(site, q);
  const system = site.t('You are a Kannada vachana literature research scholar. Respond in Kannada with English terms in parentheses where helpful. Be insightful, cite specific vachanas, and provide scholarly analysis. If the vachanas given do not answer the question, say so.');
  const prompt = site.t(`A user asks: "\u0001${q}\u0001"

${total ? `Found ${total} vachanas matching the search terms. The first ${rows.length} follow. Use them as primary sources.` : 'No matching vachanas were found in the database.'}

\u0001${rows.map((v, i) => `${i + 1}. "${verse(v.vachana)}"\n   (${v.poet}, ${v.vachanaid ?? v.id})`).join('\n\n')}\u0001

Provide a thorough research response in Kannada (ಕನ್ನಡ), using English terms in parentheses where helpful. Cover:

1. ಸಾರಾಂಶ (Summary): a direct answer based on the vachanas above.
2. ಪ್ರಮುಖ ವಿಚಾರಗಳು (Key themes): recurring ideas and patterns.
3. ವಚನಕಾರರ ದೃಷ್ಟಿಕೋನ (Perspectives): how different authors approach the topic.
4. ವಿಶ್ಲೇಷಣೆ (Analysis): your scholarly assessment.

At the end, suggest one or two follow-up research questions.`);
  try {
    const r = await fetch(p.url(model), {
      method: 'POST', headers: { 'content-type': 'application/json', ...p.headers(key) },
      body: JSON.stringify(p.body(model, system, prompt)), signal: AbortSignal.timeout(120000),
    });
    const reply = await r.json().catch(() => ({}));
    if (!r.ok || reply.error) return { error: trouble(r.status, String(reply.error?.message ?? ''), p.name, t), sources: rows };
    const answer = p.answer(reply)?.trim();
    return answer ? { answer, sources: rows } : { error: t('ಸೇವೆ ಉತ್ತರ ನೀಡಲಿಲ್ಲ. ಪ್ರಶ್ನೆಯನ್ನು ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಕೇಳಿ.', 'The service gave no answer. Try asking in another way.'), sources: rows };
  } catch (e) {
    return { error: e.name === 'TimeoutError' ? t('ಉತ್ತರ ತಡವಾಯಿತು. ಬೇರೆ ಮಾದರಿ ಬಳಸಿ ನೋಡಿ.', 'The answer took too long. Try another model.') : t(`${p.name} ಸಂಪರ್ಕಿಸಲು ಆಗಲಿಲ್ಲ.`, `${p.name} could not be reached.`), sources: rows };
  }
}

function trouble(status, message, name, t) {
  if (status === 401 || status === 403 || /api.key/i.test(message)) return t(`${name} ಈ ಕೀಯನ್ನು ಒಪ್ಪಲಿಲ್ಲ. ಕೀ ಸರಿಯಿದೆಯೇ ನೋಡಿ.`, `${name} did not accept this key. Check it and try again.`);
  if (status === 402 || /quota|payment|billing/i.test(message)) return t('ಈ ಮಾದರಿಗೆ ಹಣ ಪಾವತಿಸಬೇಕು. ಬೇರೆ ಮಾದರಿ ಆರಿಸಿ.', 'This model needs a paid plan. Choose another model.');
  if (status === 404 || /not.found/i.test(message)) return t('ಈ ಮಾದರಿ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ಬೇರೆ ಮಾದರಿ ಆರಿಸಿ.', 'This model is no longer offered. Choose another model.');
  if (status === 429) return t('ತುಂಬಾ ವಿನಂತಿಗಳು. ಸ್ವಲ್ಪ ಸಮಯ ಬಿಟ್ಟು ಪ್ರಯತ್ನಿಸಿ.', 'Too many requests. Wait a moment and try again.');
  return `${name}: ${message.slice(0, 300) || status}`;
}
