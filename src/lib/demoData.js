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

// Profilo esteso (anagrafica, patologie, terapie, cerchio): tutto INVENTATO.
export const demoProfili = {
  'demo-recipient-1': {
    recipient_id: 'demo-recipient-1', codice_fiscale: '', comune: 'Caserta', medico_base: 'Dott.ssa Esempio', medico_telefono: '0823 000000', medico_email: 'studio@esempio.example',
    convivenza: 'caregiver', capacita: 'capace', isee_valore: 14200, isee_anno: 2026,
    legge104: 'in_corso', invalidita_percentuale: null, accompagnamento: false,
  },
};

export const demoPatologie = [
  { id: 'demo-pat-1', recipient_id: 'demo-recipient-1', nome: 'Ipertensione', data_diagnosi: '2015-03-01', note: '', created_at: '2026-11-28T08:00:00Z' },
  { id: 'demo-pat-2', recipient_id: 'demo-recipient-1', nome: 'Diabete di tipo 2', data_diagnosi: '2019-06-01', note: 'Controllo glicemia al mattino', created_at: '2026-11-28T08:00:00Z' },
];

export const demoTerapie = [
  { id: 'demo-ter-1', recipient_id: 'demo-recipient-1', farmaco: 'Ramipril 5 mg compresse', principio_attivo: 'Ramipril', aic: '026089025', dose: '1 compressa', orari: ['08:00'], indicazione: 'Pressione', note: '', created_at: '2026-11-28T08:00:00Z' },
  { id: 'demo-ter-2', recipient_id: 'demo-recipient-1', farmaco: 'Metformina 500 mg compresse', principio_attivo: 'Metformina cloridrato', aic: '029112016', dose: '1 compressa', orari: ['08:00', '20:00'], indicazione: 'Diabete', note: 'Durante i pasti', created_at: '2026-11-28T08:00:00Z' },
];

export const demoCerchio = [
  { id: 'demo-cer-1', recipient_id: 'demo-recipient-1', nome: 'Luca', contatto: 'luca@esempio.example', rapporto: 'Figlio/a', permesso: 'terapie', stato: 'attivo', created_at: '2026-11-20T08:00:00Z' },
];

// Professionisti INVENTATI per la demo: nessuno è verificato o contattabile.
const pro = (id, name, professione, specializzazione, citta, provincia, regione, volontario) =>
  ({ id: `demo-pro-${id}`, name, professione, specializzazione, citta, provincia, regione, volontario,
    initials: name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase() });

export const demoProfessionals = [
  pro(1, 'Giulia R.', 'Fisioterapista', 'Riabilitazione a domicilio', 'Caserta', 'Caserta', 'Campania', false),
  pro(2, 'Andrea M.', 'Psicologo', 'Supporto ai caregiver', 'Napoli', 'Napoli', 'Campania', false),
  pro(3, 'Elena P.', 'OSS', 'Assistenza domiciliare', 'Aversa', 'Caserta', 'Campania', false),
  pro(4, 'Marco D.', 'Medico', 'Geriatria', 'Salerno', 'Salerno', 'Campania', false),
  pro(5, 'Anna V.', 'Psicologo', 'Gruppi di auto-aiuto', 'Caserta', 'Caserta', 'Campania', true),
  pro(6, 'Paolo S.', 'Esperto welfare', 'Pratiche Legge 104 e invalidità', 'Benevento', 'Benevento', 'Campania', true),
  pro(7, 'Sara L.', 'Infermiere', 'Medicazioni e prelievi a domicilio', 'Avellino', 'Avellino', 'Campania', false),
  pro(8, 'Luca F.', 'Avvocato', 'Amministrazione di sostegno', 'Roma', 'Roma', 'Lazio', false),
  pro(9, 'Chiara B.', 'Assistente sociale', 'Servizi del Comune e ASL', 'Latina', 'Latina', 'Lazio', true),
  pro(10, 'Davide C.', 'Medico', 'Medicina palliativa', 'Roma', 'Roma', 'Lazio', true),
  pro(11, 'Francesca T.', 'Psicologo', 'Demenze e Alzheimer', 'Milano', 'Milano', 'Lombardia', false),
  pro(12, 'Roberto N.', 'Infermiere', 'Assistenza notturna', 'Bari', 'Bari', 'Puglia', false),
  pro(13, 'Marta G.', 'OSS', 'Igiene e mobilizzazione', 'Palermo', 'Palermo', 'Sicilia', true),
];

// The demo assistant is a local script, NOT a generative model nor genuine RAG.
export const demoAiResponse = {
  reply: 'Posso aiutarti a orientarti tra gli strumenti disponibili per chi assiste un familiare. Per informazioni aggiornate su prestazioni e requisiti, consulta le schede ufficiali INPS. Questa è una risposta dimostrativa: il RAG reale è attivo solo dopo la configurazione delle API.',
  sources: [{ title: 'INPS — portale istituzionale', url: 'https://www.inps.it/' }],
  demo: true,
};
