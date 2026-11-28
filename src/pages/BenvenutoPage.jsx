import { ArrowRight, CalendarHeart, FolderLock, HeartHandshake, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePercorso } from '../context/PercorsoContext.jsx';
import { PASSI } from '../lib/percorso.js';
import './percorso.css';

// RF-08 / UC-02 passo 1: al primo accesso, tre frasi e un'illustrazione su cosa fa
// Carmela e cosa succede adesso. Un solo pulsante principale.
export default function BenvenutoPage({ navigate }) {
  const { user } = useAuth();
  const { segnaBenvenuto, vaiAlPasso } = usePercorso();
  const nome = user.name?.trim().split(' ')[0] || '';

  function inizia() { segnaBenvenuto(); vaiAlPasso(0); navigate('percorso'); }
  function dopo() { segnaBenvenuto(); navigate('dashboard'); }

  return <div className="screen-enter welcome-screen">
    <div className="welcome-art" aria-hidden="true">
      <span className="welcome-orb"><HeartHandshake size={64} strokeWidth={1.2}/></span>
      <span className="welcome-chip chip-a"><CalendarHeart size={18}/> Terapie</span>
      <span className="welcome-chip chip-b"><FolderLock size={18}/> Documenti</span>
      <span className="welcome-chip chip-c"><Sparkles size={18}/> Bonus</span>
    </div>
    <div className="welcome-copy">
      <span className="eyebrow">BENVENUTO SU CARMELA</span>
      <h1>Ciao{nome ? ` ${nome}` : ''}, siamo felici che tu sia qui.</h1>
      <p>Carmela mette in un posto solo tutto quello che serve per prenderti cura di chi ami: terapie, documenti e impegni.</p>
      <p>Ti chiederemo poche cose, un passo alla volta, sulla persona che assisti: puoi fermarti quando vuoi e riprendere dopo.</p>
      <p>Alla fine Carmelina, la nostra assistente, ti dirà a quali aiuti e bonus potete avere diritto.</p>
      <ol className="welcome-steps" aria-label="I passi del percorso">
        {PASSI.map((p, i) => <li key={p.id}><span>{i + 1}</span>{p.titolo}</li>)}
      </ol>
      <div className="welcome-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={inizia}>Iniziamo <ArrowRight size={18}/></button>
        <button type="button" className="btn btn-link" onClick={dopo}>Lo faccio più tardi</button>
      </div>
      <small className="welcome-note">Ci vogliono circa 5 minuti.</small>
    </div>
  </div>;
}
