import { avatarPersona } from '../../lib/avatar.js';

// Ritratto dell'utente (da sesso ed età del profilo personale) o, se manca il
// sesso, l'iniziale del nome come prima.
export default function UserAvatar({ profilo, nome, className }) {
  const src = avatarPersona(profilo);
  const iniziale = String(nome || '').trim().charAt(0).toUpperCase();
  return <span className={`${className}${src ? ' has-portrait' : ''}`} aria-hidden="true">
    {src ? <img src={src} alt="" /> : iniziale}
  </span>;
}
