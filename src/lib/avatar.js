// Ritratto illustrato dell'utente, scelto da sesso e fascia d'età.
// Entrambi i dati sono facoltativi: senza sesso resta l'iniziale del nome,
// senza anno di nascita si usa il ritratto adulto.

export const SESSI = [
  { id: 'f', label: 'Donna' },
  { id: 'm', label: 'Uomo' },
];

/** giovane sotto i 40 anni, adulto fino a 64, anziano da 65. */
export function fasciaEta(annoNascita, oggi = new Date()) {
  const anno = Number(annoNascita);
  if (!Number.isInteger(anno) || anno < 1900) return 'adulto';
  const eta = oggi.getFullYear() - anno;
  if (eta < 0) return 'adulto';
  if (eta < 40) return 'giovane';
  if (eta < 65) return 'adulto';
  return 'anziano';
}

const FILE = {
  f: { giovane: 'persona-f-giovane', adulto: 'persona-f-adulta', anziano: 'persona-f-anziana' },
  m: { giovane: 'persona-m-giovane', adulto: 'persona-m-adulto', anziano: 'persona-m-anziano' },
};

/** URL del ritratto, oppure null se il sesso non è indicato. */
export function avatarPersona({ sesso, annoNascita } = {}, oggi = new Date()) {
  const serie = FILE[sesso];
  return serie ? `/avatars/${serie[fasciaEta(annoNascita, oggi)]}.svg` : null;
}
