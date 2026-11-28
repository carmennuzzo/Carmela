// ONLY fictional, synthetic data. Never copy real patients into demo mode.
export const demoRecipients = [
  { id: 'demo-recipient-1', nickname: 'Antonio', relationship: 'Papà', regione: 'Campania', anno_nascita: 1948, created_at: '2026-11-28T08:00:00Z' },
  { id: 'demo-recipient-2', nickname: 'Lucia', relationship: 'Zia', regione: 'Lazio', anno_nascita: null, created_at: '2026-11-28T08:00:00Z' },
];

export const demoTasks = [
  { id: 'demo-task-1', recipient_id: 'demo-recipient-1', title: 'Ritirare i documenti', due_at: '2026-11-28T15:00:00', done: false },
  { id: 'demo-task-2', recipient_id: 'demo-recipient-1', title: 'Telefonare allo sportello informazioni', due_at: '2026-11-29T10:30:00', done: false },
  { id: 'demo-task-3', recipient_id: 'demo-recipient-2', title: 'Organizzare il trasporto', due_at: '2026-11-30T09:00:00', done: true },
];

export const demoProfessionals = [
  { id: 'demo-pro-1', name: 'Giulia R.', category: 'Fisioterapia', location: 'Caserta', tag: 'Disponibilità da verificare', initials: 'GR' },
  { id: 'demo-pro-2', name: 'Andrea M.', category: 'Supporto psicologico', location: 'Napoli', tag: 'Profilo esempio', initials: 'AM' },
  { id: 'demo-pro-3', name: 'Elena P.', category: 'Assistenza domiciliare', location: 'Caserta', tag: 'Profilo esempio', initials: 'EP' },
];

// The demo assistant is a local script, NOT a generative model nor genuine RAG.
export const demoAiResponse = {
  reply: 'Posso aiutarti a orientarti tra gli strumenti disponibili per chi assiste un familiare. Per informazioni aggiornate su prestazioni e requisiti, consulta le schede ufficiali INPS. Questa è una risposta dimostrativa: il RAG reale è attivo solo dopo la configurazione delle API.',
  sources: [{ title: 'INPS — portale istituzionale', url: 'https://www.inps.it/' }],
  demo: true,
};
