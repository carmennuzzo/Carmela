// TEAM 3 — Small SOURCE-BOUNDED knowledge corpus for the starter.
// These are NAVIGATION-LEVEL notes, not clinical/legal claims, and need editorial review.
// TODO: replace/expand with verified, dated public documents and meaningful granular URLs.
// Do NOT put patient-uploaded content in this public knowledge corpus.
export const knowledge = [
  {
    id: 'inps-diritti', title: 'Portale INPS — prestazioni e servizi',
    url: 'https://www.inps.it/',
    keywords: 'inps legge 104 permessi lavorativi disabilità invalidità bonus agevolazioni caregiver diritti',
    text: 'Il portale istituzionale INPS contiene informazioni, requisiti e accessi ai servizi previdenziali e assistenziali. Per verificare diritti e requisiti relativi alla Legge 104, ai permessi e alle agevolazioni, consultare le schede ufficiali aggiornate sul sito INPS. I requisiti non possono essere dedotti senza dati e fonti ufficiali aggiornati.',
  },
  {
    id: 'salute-ssn', title: 'Ministero della Salute — informazioni istituzionali',
    url: 'https://www.salute.gov.it/',
    keywords: 'salute servizi sanitari assistenza domiciliare medicina cure famiglia medico',
    text: 'Il sito istituzionale del Ministero della Salute pubblica informazioni generali sull’organizzazione e sui servizi sanitari. Per i servizi territoriali e l’assistenza domiciliare bisogna verificare anche la propria ASL e le fonti regionali.',
  },
  {
    id: 'organizzazione', title: 'Carmela — guida alla gestione delle attività',
    url: null, // internal product guidance: do not attribute it to INPS
    keywords: 'organizzare calendario appuntamenti attività impegni assistito gestione quotidiana promemoria',
    text: 'Nell’MVP Carmela puoi creare un assistito con soprannome e relazione, poi aggiungere attività e promemoria generici. È un prototipo: non inserire informazioni mediche reali o identificative. La funzione di promemoria non invia notifiche automatiche.',
  },
];
