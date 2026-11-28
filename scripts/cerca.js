// TEAM 3 — Tracing del retrieval da terminale, senza LLM né login.
//
// Uso:  node scripts/cerca.js "quanto si detrae per la badante?"
//       node scripts/cerca.js --tutti "domanda"   (mostra anche i chunk sotto soglia)
//
// Mostra quali chunk /api/chat passerebbe all'LLM, con punteggio, titolo e link.
// Gli id sono quelli di api/_data/corpus.md, dove si legge il testo completo.

import corpus from '../api/_data/corpus.js';
import { knowledge } from '../api/_data/knowledge.js';
import { cerca, costruisciIndice, filtroPertinenza, MINIMO, terminiDomanda } from '../api/_lib/retrieval.js';

const argomenti = process.argv.slice(2);
const tutti = argomenti.includes('--tutti');
const domanda = argomenti.filter((a) => a !== '--tutti').join(' ');
if (!domanda) {
  console.error('Uso: node scripts/cerca.js [--tutti] "domanda"');
  process.exit(1);
}

const indice = costruisciIndice([...corpus.chunks, ...knowledge]);
const filtro = filtroPertinenza({ oggi: new Date().toISOString().slice(0, 10) });
const risultati = cerca(indice, domanda, tutti ? { filtro, limite: 10, minimo: 0, perPagina: 10 } : { filtro });

console.log(`corpus del ${corpus.generato_il} · ${indice.n} documenti · soglia minima ${MINIMO}`);
console.log(`termini cercati: ${terminiDomanda(domanda).join(', ') || '(nessuno)'}\n`);
if (!risultati.length) console.log('Nessun chunk sopra soglia: /api/chat risponderebbe "non ho trovato una fonte" senza chiamare l\'LLM.');
for (const r of risultati) {
  const sotto = r.score < MINIMO ? '  (sotto soglia)' : '';
  console.log(`${String(r.score).padStart(6)}  ${r.id}${sotto}\n        ${r.title}\n        ${r.url ?? 'guida interna dell\'app'}\n`);
}
