// TEAM 3 — Adattatore LLM: qualsiasi API compatibile con OpenAI `/chat/completions`
// (NVIDIA Build, Mistral, oppure Ollama / vLLM / llama.cpp in locale).
// chat.js non sa quale provider c'è dietro: per cambiarlo si cambiano le variabili
// d'ambiente, non il codice.

const errore = (status, message) => Object.assign(new Error(message), { status });

// In locale (Ollama, llama.cpp) la chiave non serve; verso un servizio remoto sì.
const LOCALE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/;

/**
 * Legge la configurazione da `env`. Restituisce null se manca qualcosa di
 * indispensabile (chat.js risponde 503); lancia 503 se LLM_EXTRA_BODY non è JSON valido.
 */
export function configLLM(env = process.env) {
  const baseUrl = (env.LLM_BASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (env.LLM_API_KEY || '').trim();
  const model = (env.LLM_MODEL || '').trim();
  if (!baseUrl || !model) return null;
  if (!apiKey && !LOCALE.test(baseUrl)) return null;
  let extra = {};
  if (env.LLM_EXTRA_BODY?.trim()) {
    try {
      extra = JSON.parse(env.LLM_EXTRA_BODY);
    } catch {
      throw errore(503, 'Configurazione AI non valida (LLM_EXTRA_BODY).');
    }
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
      throw errore(503, 'Configurazione AI non valida (LLM_EXTRA_BODY).');
    }
  }
  return { baseUrl, apiKey, model, extra };
}

// Alcuni modelli "ragionano" e mettono il ragionamento nel testo tra <think>…</think>:
// all'utente va solo la risposta.
function togliRagionamento(testo) {
  return testo.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

/** Una domanda, una risposta. Errori già tradotti in status HTTP per il browser. */
export async function chiediLLM(config, { sistema, utente, maxTokens = 600, timeoutMs = 18000, fetchFn = fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const risposta = await fetchFn(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      // `extra` va per primo: i parametri specifici del provider non possono
      // sovrascrivere modello, messaggi o limiti decisi qui.
      body: JSON.stringify({
        ...config.extra,
        model: config.model,
        messages: [
          { role: 'system', content: sistema },
          { role: 'user', content: utente },
        ],
        temperature: 0.2,
        max_tokens: maxTokens,
        stream: false,
      }),
    });
    if (risposta.status === 429) throw errore(429, 'Carmelina è molto richiesta in questo momento. Riprova tra poco.');
    // Mai inoltrare al browser il corpo dell'errore del provider.
    if (!risposta.ok) throw errore(502, 'Servizio AI temporaneamente non disponibile.');
    const dati = await risposta.json().catch(() => null);
    const testo = dati?.choices?.[0]?.message?.content;
    const pulito = typeof testo === 'string' ? togliRagionamento(testo) : '';
    if (!pulito) throw errore(502, 'Il modello non ha prodotto una risposta.');
    return pulito;
  } catch (e) {
    if (e.name === 'AbortError') throw errore(504, 'Il servizio AI non ha risposto in tempo. Riprova.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
