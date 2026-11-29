import { useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardCheck, Handshake, Heart, MessageCircle, Stethoscope, UsersRound } from 'lucide-react';
import Brand from '../components/ui/Brand.jsx';

const features = [
  { title: 'Attività di ogni giorno', text: 'Tieni a portata di mano farmaci e cose da fare.', icon: ClipboardCheck },
  { title: 'Appuntamenti', text: 'Ritrova in un solo calendario visite e scadenze.', icon: CalendarDays },
  { title: 'Informazioni e aiuto', text: 'Chiedi a Carmelina dove trovare servizi e agevolazioni.', icon: MessageCircle },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VUOTO = { nome: '', email: '', ruolo: '', organizzazione: '', messaggio: '' };

// Come nella landing del ramo main ("Entra nel progetto"). Avvocati e OSS non fanno
// più parte della piattaforma, quindi non compaiono.
const CHI_CERCHIAMO = [
  { icon: UsersRound, titolo: 'Associazioni', testo: 'Porta Carmela ai tuoi iscritti e co-progettiamo insieme i servizi per i vostri caregiver.' },
  { icon: Heart, titolo: 'Volontari', testo: 'Offri una o due ore al mese: per chi è esausto il tuo tempo vale moltissimo.' },
  { icon: Stethoscope, titolo: 'Medici & Specialisti', testo: 'Consulenze video e second opinion per chi assiste, anche fuori dall’ambulatorio.' },
  { icon: Handshake, titolo: 'Altri professionisti', testo: 'Psicologi, commercialisti, mediatori familiari ed esperti welfare che lavorano con caregiver e anziani.' },
];
const RUOLI = [
  ['associazione', 'Rappresento un’associazione'],
  ['volontario', 'Voglio fare volontariato'],
  ['medico', 'Medico / Geriatra / Specialista'],
  ['psicologo', 'Psicologo / Psicoterapeuta'],
  ['welfare', 'Esperto welfare / Patronato'],
  ['fiscale', 'Commercialista / Fiscalista'],
  ['altro', 'Altro professionista'],
];

// Sezione 2: "Entra nel progetto" con la candidatura "Collabora con Carmela", come nel
// ramo main. Dimostrativa (come lì): controlla i campi e ringrazia, non invia nulla.
function CollaboraSezione() {
  const [form, setForm] = useState(VUOTO);
  const [errore, setErrore] = useState('');
  const [inviato, setInviato] = useState(false);
  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  function invia(e) {
    e.preventDefault();
    if (!form.nome.trim()) return setErrore('Scrivi nome e cognome.');
    if (!EMAIL.test(form.email.trim())) return setErrore('Scrivi un’email valida.');
    if (!form.ruolo) return setErrore('Scegli il tuo ruolo.');
    if (!form.messaggio.trim()) return setErrore('Raccontaci in poche righe cosa vorresti portare.');
    setErrore('');
    setInviato(true);
  }

  return <section className="public-progetto" id="collabora" aria-labelledby="collabora-titolo">
    <div className="public-progetto-intro">
      <span className="eyebrow">COSTRUIAMO INSIEME</span>
      <h2 id="collabora-titolo">Entra nel progetto.</h2>
      <p>Cerchiamo associazioni, volontari, medici e professionisti che vogliono fare la differenza per i caregiver italiani.</p>
    </div>
    <ul className="public-features public-progetto-chi" aria-label="Chi cerchiamo">
      {CHI_CERCHIAMO.map(({ icon: Icon, titolo, testo }) => <li key={titolo}>
        <Icon size={28} aria-hidden="true"/>
        <h3>{titolo}</h3>
        <p>{testo}</p>
      </li>)}
    </ul>
    <div className="landing-candidatura" id="form-candidatura">
      <div className="landing-candidatura-testo">
        <span className="eyebrow">CANDIDATURA APERTA</span>
        <h3>Collabora con <span>Carmela.</span></h3>
        <p>Dicci chi sei e cosa puoi portare. Ogni candidatura viene letta personalmente dal team. Ti rispondiamo entro 7 giorni.</p>
      </div>
      {inviato ? <div className="landing-candidatura-grazie" role="status">
        <CheckCircle2 size={28}/>
        <strong>Grazie. Ti leggiamo.</strong>
        <p>La tua candidatura è arrivata. Il team di Carmela la leggerà personalmente e ti risponderà entro 7 giorni all’indirizzo che hai indicato.</p>
        <small>Anteprima: in questa versione la candidatura non viene salvata.</small>
      </div> : <form className="landing-candidatura-form" onSubmit={invia} noValidate>
        <div className="landing-candidatura-riga">
          <label className="visually-hidden" htmlFor="collab-nome">Nome e cognome</label>
          <input id="collab-nome" required maxLength={100} autoComplete="name" placeholder="Nome e cognome" value={form.nome} onChange={set('nome')} />
          <label className="visually-hidden" htmlFor="collab-email">Email professionale</label>
          <input id="collab-email" type="email" required maxLength={120} autoComplete="email" placeholder="Email professionale" value={form.email} onChange={set('email')} />
        </div>
        <label className="visually-hidden" htmlFor="collab-ruolo">Chi sei?</label>
        <select id="collab-ruolo" required value={form.ruolo} onChange={set('ruolo')}>
          <option value="">Chi sei? (scegli il tuo ruolo)</option>
          {RUOLI.map(([id, etichetta]) => <option key={id} value={id}>{etichetta}</option>)}
        </select>
        <label className="visually-hidden" htmlFor="collab-org">Organizzazione o studio</label>
        <input id="collab-org" maxLength={120} placeholder="Organizzazione / Studio (opzionale)" value={form.organizzazione} onChange={set('organizzazione')} />
        <label className="visually-hidden" htmlFor="collab-messaggio">Messaggio</label>
        <textarea id="collab-messaggio" required maxLength={1500} rows={4} placeholder="Raccontaci brevemente cosa vorresti portare a Carmela e ai caregiver. Anche 3 righe bastano." value={form.messaggio} onChange={set('messaggio')} />
        {errore && <div className="form-error" role="alert">{errore}</div>}
        <button type="submit" className="btn btn-primary btn-lg">Invia candidatura <ArrowRight size={17}/></button>
      </form>}
    </div>
  </section>;
}

export default function LandingPage({ onStart }) {
  return (
    <div className="public-page">
      <header className="public-header">
        <Brand />
        <button type="button" className="btn btn-outline" onClick={() => onStart('professional')}>Accesso professionisti</button>
      </header>
      <main className="public-main">
        <section className="public-intro">
          <h1>Organizza la cura di ogni giorno</h1>
          <p>Per chi si prende cura di sé e per chi aiuta un familiare.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart('family')}>
            Entra in Carmela <ArrowRight size={22} aria-hidden="true" />
          </button>
        </section>
        <ul className="public-features" aria-label="Cosa puoi fare con Carmela">
          {features.map(({ title, text, icon: Icon }) => (
            <li key={title}>
              <Icon size={28} aria-hidden="true" />
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <CollaboraSezione />
      </main>
    </div>
  );
}
