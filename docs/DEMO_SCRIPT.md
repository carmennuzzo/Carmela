# Demo da 90 secondi — pitch e backup

## Setup prima di parlare

- Desktop: sito online aperto su una tab del browser (opzione demo senza credenziali); un'altra tab in `/api/health` per il backup tecnico.
- Schermo mobile o viewport mobile provato in anticipo.
- Se l'AI live ha problemi, **non fingere che la risposta scriptata sia RAG**. Spiega che è una simulazione e mostra la pipeline backend e i documenti.
- Mai visualizzare dati sanitari reali, password o chiavi sul palco.

## Storytelling (sequenza concreta)

**0–15s: problema.** Maria assiste un familiare, deve coordinare scadenze, informazioni e contatti. Le risorse sono frammentate.

**15–30s: ingresso.** Landing, login dimostrativo o reale. “Carmela accompagna chi assiste, senza chiedere che impari dieci app”.

**30–50s: gestione.** `I miei assistiti` → crea **Anna (profilo inventato)** → `Attività` → aggiungi “Telefonare al centro informazioni” → torna alla dashboard. Mostra che l'attività compare.

**50–70s: orientamento.** `Chiedi a Carmelina` → “Dove trovo informazioni sulla Legge 104?” → cita una fonte INPS. Se RAG live non configurato, mostra l'etichetta “risposta simulata” e spiega che il backend vero è predisposto.

**70–90s: mercato.** `Professionisti` → mostra filtri e profili **di esempio** → `Carmela Pro` → racconta il modello di ricavi futuro e l'idea di pagamento tramite Stripe (TEST, non vendite reali).

**Conclusione:** “In una sola giornata abbiamo messo in piedi il primo viaggio completo. La fase seguente è validare con caregiver e professionisti, migliorare privacy e prodotto.”

## Domande difficili dei giudici (risposte brevi)

- **Come proteggete i dati sanitari?** “Oggi non trattiamo dati clinici reali. Abbiamo RLS per isolare gli utenti; cifratura applicativa e compliance sono milestone prima di raccogliere informazioni sanitarie.”
- **La vostra AI inventa risposte?** “L'API recupera materiale da fonti selezionate e lo passa al modello, mostrando le fonti. Per il lancio dobbiamo ampliare e validare il corpus; fuori scope deve dire che non sa.”
- **Quanto pagano gli utenti?** “Il caregiver resta gratuito in questa ipotesi; il ricavo lato professionisti è da validare tramite test di mercato, non un prezzo già approvato.”
- **Stripe funziona?** “C'è il checkout test predisposto, ma non abbiamo abilitato la vendita finché il webhook e il ledger non sono completi.”

## Backup se salta internet

Con `.env.local` senza Supabase, `npm run dev` avvia la demo front-end senza database o chiamate AI. Preparare una registrazione video locale della demo come piano B, indicandola chiaramente come registrazione.
