// Profilo personale dell'utente (nome visualizzato, telefono, zona).
// Dati non sanitari salvati nel browser (anteprima); usati dalla barra laterale
// e dalla pagina "Il tuo profilo". Chi salva avvisa gli altri con un evento.

export const EVENTO_PROFILO = 'carmela:profilo-personale';

export function profiloPredefinito(user) {
  return {
    displayName: user?.name || 'Caregiver',
    phone: user?.isDemo ? '+39 333 000 0000 (esempio)' : '',
    city: user?.isDemo ? 'Caserta, Campania' : '',
  };
}

export function loadPersonalProfile(user) {
  const defaults = profiloPredefinito(user);
  if (typeof window === 'undefined' || !window.localStorage || !user?.id) return defaults;
  try {
    const raw = window.localStorage.getItem(`carmela.personalProfile.${user.id}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return defaults;
  }
}

/** Pulisce i campi; il nome vuoto torna a quello dell'account. */
export function pulisciProfilo(draft, user) {
  return {
    displayName: String(draft.displayName ?? '').trim().slice(0, 60) || user?.name || 'Caregiver',
    phone: String(draft.phone ?? '').trim().slice(0, 40),
    city: String(draft.city ?? '').trim().slice(0, 60),
  };
}

export function savePersonalProfile(userId, profile) {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage?.setItem(`carmela.personalProfile.${userId}`, JSON.stringify(profile));
  } catch {
    // Spazio pieno o navigazione privata: il profilo resta valido per questa sessione.
  }
  window.dispatchEvent(new CustomEvent(EVENTO_PROFILO, { detail: profile }));
}
