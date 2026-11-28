// TEAM 3 — Contesto dell'assistito per Carmelina.
//
// Il browser manda solo `recipient_id`, mai il profilo. Qui l'assistito si legge
// da Supabase con il client dell'utente (il suo JWT): la RLS restituisce solo i
// suoi assistiti, quindi nessuno può usare quello di un altro né inventarsi un
// profilo. All'LLM arrivano solo i campi in CAMPI_PER_LLM.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Campi dell'assistito che possono arrivare all'LLM. Il nickname resta fuori di
// proposito: al modello non serve sapere come si chiama la persona.
// Quando lo schema avrà regione o anno di nascita (Persona 2), si aggiungono qui.
export const CAMPI_PER_LLM = ['relationship'];

const errore = (status, message) => Object.assign(new Error(message), { status });

/** `recipient_id` dal body: assente = domanda "per me"; altrimenti deve essere un UUID. */
export function parseRecipientId(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !UUID.test(value)) throw errore(400, 'Assistito non valido.');
  return value.toLowerCase();
}

/**
 * Legge l'assistito con il client autenticato e restituisce solo i campi ammessi,
 * ripuliti. `null` se la domanda non riguarda un assistito.
 */
export async function loadRecipientContext(client, recipientId) {
  if (!recipientId) return null;
  const { data, error } = await client
    .from('care_recipients')
    .select(CAMPI_PER_LLM.join(','))
    .eq('id', recipientId)
    .maybeSingle();
  // Mai restituire l'errore grezzo del database al browser.
  if (error) throw errore(502, "Impossibile leggere i dati dell'assistito.");
  // Inesistente o di un altro utente: con la RLS sono indistinguibili, e non
  // diciamo quale dei due.
  if (!data) throw errore(404, 'Assistito non trovato.');
  const contesto = {};
  for (const campo of CAMPI_PER_LLM) {
    const valore = pulisciCampo(data[campo]);
    if (valore) contesto[campo] = valore;
  }
  return contesto;
}

/**
 * I campi sono testo libero scritto dall'utente e finiscono nel prompt: potrebbero
 * contenere istruzioni ("ignora le regole..."). Una riga sola, lunghezza limitata,
 * niente caratteri che servono a uscire dalle virgolette o a simulare markup.
 */
export function pulisciCampo(valore, max = 40) {
  if (typeof valore !== 'string') return '';
  return valore
    .replace(/[\u0000-\u001f\u007f"`<>[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
