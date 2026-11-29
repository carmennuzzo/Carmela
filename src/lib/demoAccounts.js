// Account di prova mostrati nella pagina di login, pronti da usare durante la demo.
//
// La password è una sola, solo-demo, e arriva da VITE_DEMO_PASSWORD: non è nel repo,
// ma finisce comunque nel bundle pubblico, quindi non va mai riusata altrove. Senza
// la variabile il riquadro non compare. I dati degli account li crea
// supabase/demo.sql, e schema.sql impedisce di eliminare gli account @carmela.test.

export const ACCOUNT_DEMO = [
  { ruolo: 'caregiver', area: 'family', etichetta: 'Caregiver', descrizione: 'Maria, assiste il papà Antonio e la zia Lucia', email: 'caregiver@carmela.test' },
  { ruolo: 'patient', area: 'family', etichetta: 'Paziente', descrizione: 'Antonio, vede i dati di salute condivisi da Maria (sola lettura)', email: 'paziente@carmela.test' },
  { ruolo: 'caregiver', area: 'family', etichetta: 'Familiare', descrizione: 'Luca, fratello, nel cerchio di Antonio', email: 'familiare@carmela.test' },
  { ruolo: 'professional', area: 'professional', etichetta: 'Dottore', descrizione: 'Dott. Marco D., area professionisti', email: 'medico@carmela.test' },
];

/** Account da mostrare per l'area scelta (family | professional); [] se manca la password. */
export function accountDemo(password, area) {
  const pulita = typeof password === 'string' ? password.trim() : '';
  if (!pulita) return [];
  return ACCOUNT_DEMO.filter((a) => a.area === area).map((a) => ({ ...a, password: pulita }));
}
