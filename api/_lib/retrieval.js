// TEAM 3 — Minimal keyword retrieval: genuine source selection, NO embedding service.
// Upgrade path: chunking + embeddings + pgvector, keeping citations and auth checks.
const stopwords = new Set(['come','cosa','quali','quanto','dove','della','delle','degli','dello','con','per','una','uno','che','sono','posso','voglio','tra','gli','alle','alla','dai','dei','nel','nella','sul','sulla','mio','mia','miei','mie','qual','e','in','di','a','da','il','la','le','lo','i','un','al','ai','ed','si']);
export function tokenize(text) {
  return (String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{2,}/g) || [])
    .filter((word) => !stopwords.has(word));
}
export function retrieve(question, documents, limit = 3) {
  const terms = [...new Set(tokenize(question))];
  if (!terms.length) return [];
  return documents.map((doc) => {
    const title = new Set(tokenize(doc.title));
    const keywords = new Set(tokenize(doc.keywords));
    const body = new Set(tokenize(doc.text));
    const score = terms.reduce((n,term) => n + (title.has(term) ? 5 : 0) + (keywords.has(term) ? 3 : 0) + (body.has(term) ? 1 : 0), 0);
    return { ...doc, score };
  }).filter((doc) => doc.score > 0).sort((a,b) => b.score - a.score).slice(0, limit);
}
