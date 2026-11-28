// TEAM 3 — Ingestion: fonti ufficiali → api/_data/corpus.js (+ corpus.md leggibile)
//
// Uso:  node scripts/ingest/ingest.js            (usa la cache dei download)
//       node scripts/ingest/ingest.js --aggiorna (riscarica tutto)
//
// Gira offline rispetto all'app: si lancia a mano quando cambiano le fonti, e il
// file prodotto si committa. /api/chat legge solo quel file.
// È un modulo JavaScript (non JSON) perché Vercel lo includa sicuramente nella funzione.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { dominioUfficiale, fonti, fontiInAttesa, validaFonti } from './fonti.js';
import { scaricaConCache } from './scarica.js';
import { estraiArticoli } from './akn.js';
import { scaricaAKN, sezioniNormattiva } from './normattiva.js';
import { estraiPaginaInps, sezioniInps } from './inps.js';
import { paginePdf, sezioniDaPagine } from './pdf.js';
import { estraiPaginaAde, linkCapitoli, sezioniAde } from './agenzia-entrate.js';
import { chunkDaSezioni } from './chunk.js';
import { corpusInMarkdown } from './rapporto.js';

const USCITA = join(process.cwd(), 'api', '_data', 'corpus.js');
const RAPPORTO = join(process.cwd(), 'api', '_data', 'corpus.md');

// Un estrattore per sorgente: (fonte, opzioni) → { sezioni, meta, note[] }.
// Per una fonte nuova basta aggiungere una voce qui e il suo modulo.
const ESTRATTORI = {
  async normattiva(fonte, { vigenza, usaCache }) {
    const { xml, daCache } = await scaricaAKN(fonte.urn, { vigenza, usaCache });
    const articoli = estraiArticoli(xml);
    // Un filtro che non trova niente è quasi sempre un numero di articolo sbagliato.
    const presenti = new Set(articoli.map((a) => a.num));
    const mancanti = (fonte.articoli ?? []).map((a) => (typeof a === 'string' ? a : a.art)).filter((a) => !presenti.has(a));
    if (mancanti.length) throw new Error(`articoli non trovati: ${mancanti.join(', ')}`);
    const note = [];
    // Un comma richiesto che manca di solito è stato abrogato: avvisa, non bloccare.
    for (const filtro of (fonte.articoli ?? []).filter((a) => typeof a === 'object')) {
      const art = articoli.find((a) => a.num === filtro.art);
      const persi = filtro.commi.filter((n) => !art.commi.some((c) => c.num === n));
      if (persi.length) note.push(`art. ${filtro.art}: commi assenti o abrogati: ${persi.join(', ')}`);
    }
    return { sezioni: sezioniNormattiva(fonte, articoli), meta: {}, note, daCache };
  },

  async inps(fonte, { usaCache }) {
    const { corpo, daCache } = await scaricaConCache(fonte.url, { usaCache, estensione: 'html' });
    const pagina = estraiPaginaInps(corpo.toString('utf8'));
    if (!pagina.sezioni.length) throw new Error('nessuna sezione trovata nella pagina');
    const note = pagina.aggiornato_il ? [] : ['data di aggiornamento non trovata'];
    return { sezioni: sezioniInps(fonte, pagina), meta: pagina.aggiornato_il ? { aggiornato_il: pagina.aggiornato_il } : {}, note, daCache };
  },

  async pdf(fonte, { usaCache }) {
    const { corpo, daCache } = await scaricaConCache(fonte.url, { usaCache, estensione: 'pdf' });
    if (corpo.subarray(0, 5).toString() !== '%PDF-') throw new Error('il link non restituisce un PDF');
    const { sezioni, vuote } = sezioniDaPagine(await paginePdf(corpo), fonte.url, fonte.pagine);
    const note = vuote.length ? [`pagine senza testo (forse scansioni, servirebbe OCR): ${vuote.join(', ')}`] : [];
    return { sezioni, meta: fonte.pubblicato_il ? { aggiornato_il: fonte.pubblicato_il } : {}, note, daCache };
  },

  async ade(fonte, { usaCache }) {
    const scaricaPagina = async (url) => (await scaricaConCache(url, { usaCache, estensione: 'html' })).corpo.toString('utf8');
    const { daCache } = await scaricaConCache(fonte.url, { usaCache, estensione: 'html' });
    const html = await scaricaPagina(fonte.url);
    const indice = estraiPaginaAde(html);
    const pagine = [{ url: fonte.url, pagina: indice }];
    const note = [];
    if (fonte.capitoli) {
      const capitoli = linkCapitoli(html).filter((u) => u !== fonte.url && dominioUfficiale(u));
      if (!capitoli.length) throw new Error('nessun capitolo trovato nel menu della guida');
      // Uno alla volta: sono pagine di un sito pubblico, non serve parallelizzare.
      for (const url of capitoli) {
        try {
          pagine.push({ url, pagina: estraiPaginaAde(await scaricaPagina(url)) });
        } catch (e) {
          // Un link rotto sul sito dell'ente non deve bloccare tutto, ma deve vedersi.
          if (!/HTTP 404/.test(e.message)) throw e;
          note.push(`capitolo non raggiungibile (404, link rotto sul sito): ${url}`);
        }
      }
      if (!indice.edizione) note.push("edizione della guida non trovata nell'indice");
    }
    // In una guida a capitoli il titolo della pagina distingue i capitoli; in una
    // fonte di una sola pagina ripeterebbe il titolo della fonte.
    const sezioni = pagine.flatMap((p) => sezioniAde(p.pagina, p.url, { conTitoloPagina: Boolean(fonte.capitoli) }));
    return { sezioni, meta: indice.edizione ? { aggiornato_il: indice.edizione } : {}, note, daCache, pagine: pagine.length };
  },
};

async function main() {
  // Si validano anche le fonti in attesa: devono restare pronte da attivare.
  const errori = validaFonti([...fonti, ...fontiInAttesa]);
  if (errori.length) {
    console.error('Fonti non valide:\n- ' + errori.join('\n- '));
    process.exit(1);
  }
  const oggi = new Date().toISOString().slice(0, 10);
  const opzioni = { vigenza: oggi.replaceAll('-', ''), usaCache: !process.argv.includes('--aggiorna') };

  const chunks = [];
  const avvisi = [];
  for (const fonte of fonti) {
    let risultato;
    try {
      risultato = await ESTRATTORI[fonte.sorgente](fonte, opzioni);
    } catch (e) {
      throw new Error(`${fonte.id}: ${e.message}`);
    }
    const daFonte = chunkDaSezioni(fonte, risultato.sezioni, { meta: risultato.meta });
    const pagine = risultato.pagine ? `${risultato.pagine} pagine, ` : '';
    console.log(`${fonte.id}: ${pagine}${risultato.sezioni.length} sezioni, ${daFonte.length} chunk${risultato.daCache ? ' (cache)' : ''}`);
    for (const nota of risultato.note) {
      console.warn(`  attenzione: ${nota}`);
      avvisi.push({ fonte: fonte.id, testo: nota });
    }
    chunks.push(...daFonte);
  }

  // Gli avvisi restano nel corpus: chi lo legge sa cosa manca e perché.
  const corpus = { generato_il: oggi, embedding: null, avvisi, chunks };
  const intestazione = '// Generato da scripts/ingest/ingest.js: non modificare a mano. Versione leggibile: corpus.md\n';
  await writeFile(USCITA, `${intestazione}export default ${JSON.stringify(corpus, null, 2)};\n`);
  await writeFile(RAPPORTO, corpusInMarkdown(corpus, fonti));
  const caratteri = chunks.reduce((n, c) => n + c.text.length, 0);
  console.log(`\n${chunks.length} chunk da ${fonti.length} fonti, ${caratteri} caratteri → ${USCITA}`);
  console.log(`rapporto leggibile → ${RAPPORTO}`);
}

main().catch((e) => {
  console.error(`Ingestion fallita: ${e.message}`);
  process.exit(1);
});
