// Chi può fare cosa su un assistito, lato interfaccia.
//
// È la stessa regola di my_recipient_ids in supabase/schema.sql: la UI la usa solo
// per nascondere i pulsanti che non servono, il controllo vero resta nel database
// (RLS). Livelli di accesso possibili, dal più ampio:
//   proprietario  il caregiver che ha creato l'assistito;
//   completo      familiare del cerchio che legge e scrive tutto;
//   terapie       familiare che in più aggiorna terapie, registro e attività;
//   lettura       familiare che vede soltanto;
//   paziente      la persona assistita, collegata al suo account: vede soltanto.

export const ETICHETTE_ACCESSO = {
  proprietario: 'Caregiver principale',
  completo: 'Permesso completo',
  terapie: 'Aggiorna terapie e registro',
  lettura: 'Solo visualizzazione',
  paziente: 'Sola lettura',
};

const AMMESSI = {
  lettura: ['proprietario', 'completo', 'terapie', 'lettura', 'paziente'],
  terapie: ['proprietario', 'completo', 'terapie'],
  completo: ['proprietario', 'completo'],
  proprietario: ['proprietario'],
};

/** true se con questo accesso si può fare un'azione che richiede quel livello. */
export function puo(accesso, livello) {
  return Boolean(AMMESSI[livello]?.includes(accesso));
}

/**
 * Errore leggibile da un errore di Supabase. Il rifiuto delle policy (RLS) o dei
 * grant diventa una frase per chi usa l'app; gli altri messaggi restano com'erano.
 */
export function erroreDb(errore, riserva = 'Operazione non riuscita.') {
  const testo = errore?.message || '';
  if (errore?.code === '42501' || /row-level security|permission denied/i.test(testo)) {
    return new Error('Non hai il permesso per questa modifica: chiedi al caregiver principale.');
  }
  return new Error(testo || riserva);
}
