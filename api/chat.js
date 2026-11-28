import { authenticateRequest } from './_lib/auth.js';
import { onlyPost, parseBody, send } from './_lib/http.js';
import { retrieve } from './_lib/retrieval.js';
import { knowledge } from './_data/knowledge.js';
import { parseRecipientId, loadRecipientContext } from './_lib/recipient.js';
import { costruisciIstruzioni } from './_lib/prompt.js';
import { configLLM, chiediLLM } from './_lib/llm.js';

// TEAM 3 — Real source-grounded chatbot endpoint; never call the LLM from the browser.
// TODO: verified document ingestion, per-user rate limit, moderation, retrieval quality tests.
// DO NOT allow personal health data in real usage until privacy assessment is completed.
export default async function handler(req, res) {
  if (!onlyPost(req,res)) return;
  try {
    const { client } = await authenticateRequest(req); // verifies signed-in user, never trusts client-supplied ID
    const { question, recipient_id } = parseBody(req);
    if (typeof question !== 'string' || question.trim().length < 3 || question.length > 1200) {
      return send(res, 400, { error: 'La domanda deve contenere da 3 a 1200 caratteri.' });
    }
    // Opzionale: domanda posta per conto di un assistito. Il profilo si legge dal
    // database con il JWT dell'utente (RLS), mai dal body della richiesta.
    const contesto = await loadRecipientContext(client, parseRecipientId(recipient_id));
    const docs = retrieve(question, knowledge);
    if (!docs.length) {
      return send(res, 200, {
        reply: 'Non ho trovato una fonte adatta nella documentazione attualmente disponibile. Per favore, consulta i canali istituzionali o rivolgiti a un professionista.',
        sources: [],
      });
    }
    const llm = configLLM();
    if (!llm) return send(res, 503, { error: 'API AI non configurata (LLM_BASE_URL, LLM_API_KEY, LLM_MODEL). Vedi .env.example.' });

    const instruction = costruisciIstruzioni(docs, contesto);
    const modelReply = await chiediLLM(llm, { sistema: instruction, utente: question.trim() });
    return send(res,200,{reply:modelReply,sources:docs.map(({id,title,url})=>({id,title,url}))});
  } catch (error) {
    // Avoid returning raw upstream errors or secrets to the frontend.
    return send(res, error.status || 500, { error: error.status ? error.message : 'Errore temporaneo del servizio. Riprova.' });
  }
}
