// TEAM 3 — Retrieval lessicale BM25 sui chunk del corpus. Funzioni pure.
//
// BM25 è la ricerca per parole "fatta bene": una parola rara nel corpus pesa più
// di una comune, ripeterla in un chunk aiuta ma con rendimento decrescente, e i
// chunk lunghi non vincono solo perché contengono più parole.
// L'indice si costruisce una volta (all'avvio della funzione) e si riusa.
// Prossimo passo: affiancare gli embedding (ricerca ibrida) a questa base.

const stopwords = new Set(['come','cosa','quali','quale','quanto','quanti','quando','dove','perche','della','delle','degli','dello','dalla','dalle','dagli','nella','nelle','negli','sulla','sulle','sugli','alla','alle','agli','con','per','una','uno','che','chi','sono','sei','posso','puoi','voglio','vorrei','devo','tra','fra','gli','dai','dei','del','nel','sul','mio','mia','miei','mie','suo','sua','suoi','sue','qual','non','anche','piu','molto','ogni','questo','questa','quello','quella','essere','avere','fare','ho','hai','ha','mi','ti','ci','vi','si','ne','lo','la','le','li','il','un','al','ai','ed','di','da','in','su','e','o','a','i']);

export function tokenize(text) {
  // Le percentuali contano ("Iva al 4%"): diventano un token unico, "4pct".
  const testo = String(text || '').toLowerCase().replace(/(\d+(?:[.,]\d+)?)\s*%/g, (_, n) => ` ${n.replace(/[.,]/g, '')}pct `);
  return (testo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{2,}/g) || [])
    .filter((word) => !stopwords.has(word));
}

/**
 * Stemming leggero per l'italiano: singolare e plurale, maschile e femminile
 * finiscono sulla stessa radice ("detrazione"/"detrazioni" → "detrazion",
 * "figlio"/"figli" → "figl"). Le parole corte e i numeri restano come sono.
 */
export function radice(parola) {
  if (parola.length <= 4 || /\d/.test(parola)) return parola;
  let r = parola.replace(/[aeiou]$/, '');
  if (r.length > 4 && r.endsWith('i')) r = r.slice(0, -1);
  return r;
}

const termini = (testo) => tokenize(testo).map(radice);

// Le persone chiedono con parole di tutti i giorni, le fonti usano il linguaggio
// amministrativo: "badante" non compare mai, "addetti all'assistenza" sì.
// Le espansioni si aggiungono ai termini della domanda (non li sostituiscono).
// Piccolo e mirato: il rimedio generale sono gli embedding (ricerca semantica).
export const ESPANSIONI = {
  badante: ['addetti', 'assistenza', 'personale'],
  badanti: ['addetti', 'assistenza', 'personale'],
  macchina: ['auto', 'veicoli', 'autovetture'],
  automobile: ['auto', 'veicoli', 'autovetture'],
  auto: ['veicoli', 'autovetture'],
  comprare: ['acquisto'],
  acquistare: ['acquisto'],
  carrozzina: ['ausili', 'locomozione'],
  detrarre: ['detrazione'],
  scaricare: ['detrazione', 'deduzione'],
  bollo: ['tassa', 'automobilistica'],
};

/** Termini della domanda, con le espansioni del linguaggio comune. */
export function terminiDomanda(domanda) {
  const parole = tokenize(domanda);
  const estese = parole.flatMap((p) => [p, ...(ESPANSIONI[p] ?? [])]);
  return [...new Set(estese.map(radice))];
}

const K1 = 1.2;
const B = 0.75;
// Il titolo dice di cosa parla il chunk: le sue parole contano doppio.
const PESO_TITOLO = 2;

/** Indice BM25 su documenti { id, title, text, ... }. */
export function costruisciIndice(documenti) {
  const docs = documenti.map((doc) => {
    const tutti = [...Array(PESO_TITOLO).fill(termini(doc.title)).flat(), ...termini(doc.text)];
    const tf = new Map();
    for (const t of tutti) tf.set(t, (tf.get(t) ?? 0) + 1);
    return { doc, tf, lunghezza: tutti.length };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const media = docs.reduce((n, d) => n + d.lunghezza, 0) / (docs.length || 1);
  return { docs, df, media, n: docs.length };
}

// Sotto MINIMO nessun chunk è abbastanza pertinente: meglio "non ho una fonte"
// che una risposta costruita su un testo che non c'entra. RELATIVO scarta i chunk
// molto più deboli del migliore. Valori tarati sul corpus con scripts/cerca.js.
export const MINIMO = 3;
export const RELATIVO = 0.35;

/**
 * I chunk più pertinenti per la domanda, con il loro punteggio.
 * `filtro(doc)` esclude a monte (es. ambito, validità); `perPagina` limita i
 * chunk dalla stessa pagina, per non riempire il contesto con un solo documento.
 */
export function cerca(indice, domanda, { limite = 4, perPagina = 2, filtro = () => true, minimo = MINIMO } = {}) {
  const richiesti = terminiDomanda(domanda);
  if (!richiesti.length) return [];
  const punteggi = [];
  for (const d of indice.docs) {
    if (!filtro(d.doc)) continue;
    let punteggio = 0;
    for (const t of richiesti) {
      const f = d.tf.get(t);
      if (!f) continue;
      const df = indice.df.get(t);
      const idf = Math.log(1 + (indice.n - df + 0.5) / (df + 0.5));
      punteggio += idf * (f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.lunghezza) / indice.media));
    }
    if (punteggio > 0) punteggi.push({ doc: d.doc, punteggio });
  }
  punteggi.sort((a, b) => b.punteggio - a.punteggio);
  const soglia = Math.max(minimo, (punteggi[0]?.punteggio ?? 0) * RELATIVO);
  const scelti = [];
  const perUrl = new Map();
  for (const { doc, punteggio } of punteggi) {
    if (punteggio < soglia || scelti.length >= limite) break;
    const chiave = doc.url ?? doc.id;
    if ((perUrl.get(chiave) ?? 0) >= perPagina) continue;
    perUrl.set(chiave, (perUrl.get(chiave) ?? 0) + 1);
    scelti.push({ ...doc, score: Math.round(punteggio * 100) / 100 });
  }
  return scelti;
}

/**
 * Esclude i chunk scaduti (valido_fino passato) e quelli di altre regioni.
 * Senza regione si usano solo le fonti nazionali.
 */
export function filtroPertinenza({ oggi, regione = null }) {
  return (doc) =>
    (!doc.valido_fino || doc.valido_fino >= oggi) && (!doc.ambito || doc.ambito === 'nazionale' || doc.ambito === regione);
}

/** Fonti per la UI: una per pagina, nell'ordine di pertinenza, senza testo. */
export function fontiPerUi(docs) {
  const viste = new Set();
  return docs
    .filter((d) => {
      const chiave = d.url ?? d.id;
      if (viste.has(chiave)) return false;
      viste.add(chiave);
      return true;
    })
    .map(({ id, title, url }) => ({ id, title, url }));
}

/** Compatibilità con lo starter: indice costruito al volo su pochi documenti. */
export function retrieve(question, documents, limit = 3) {
  return cerca(costruisciIndice(documents), question, { limite: limit, minimo: 0 });
}
