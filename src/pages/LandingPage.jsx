import { useState } from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCircle2, FileText, Handshake, Heart, LockKeyhole, MessageCircle, ShieldCheck, Sparkles, Stethoscope, UsersRound } from 'lucide-react';
import Brand from '../components/ui/Brand.jsx';

// TEAM 1: visual preview uses hard-coded FICTIONAL names; it does not read user data.
const sampleTasks = [
  { time: '09:30', label: 'Ritirare i documenti', done: true },
  { time: '15:00', label: 'Telefonare allo sportello', done: false },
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

  return <section className="landing-collabora-progetto" id="collabora" aria-labelledby="collabora-titolo"><div className="wrap">
    <div className="section-intro">
      <span className="eyebrow">COSTRUIAMO INSIEME</span>
      <h2 id="collabora-titolo">Entra nel progetto.</h2>
      <p>Cerchiamo associazioni, volontari, medici e professionisti che vogliono fare la differenza per i caregiver italiani.</p>
    </div>
    <div className="landing-collabora-grid">
      {CHI_CERCHIAMO.map(({ icon: Icon, titolo, testo }) => <article key={titolo} className="benefit-card">
        <span className="benefit-icon benefit-blue"><Icon size={24}/></span>
        <h3>{titolo}</h3>
        <p>{testo}</p>
      </article>)}
    </div>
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
  </div></section>;
}

export default function LandingPage({ onStart }) {
  return <div className="marketing-page">
    <header className="marketing-header wrap"><Brand/><nav className="marketing-header-actions"><a href="#come-funziona">Come funziona</a><a href="#collabora">Collabora</a><a href="#professionisti">Professionisti</a><button type="button" onClick={() => onStart('family')} className="btn btn-dark btn-sm">Accedi <ArrowRight size={16}/></button></nav></header>
    <main>
      <section className="landing-hero wrap">
        <div className="hero-content"><span className="hero-kicker"><span className="kicker-symbol"><Heart size={13} fill="currentColor"/></span> AL FIANCO DI CHI SI PRENDE CURA</span>
          <h1>Prendersi cura,<br/><span>con più serenità.</span></h1>
          <p>Le cose importanti, in un posto semplice. Organizza l'assistenza, trova informazioni affidabili e affronta la giornata con un aiuto in più.</p>
          <div className="hero-buttons"><button type="button" onClick={() => onStart('family')} className="btn btn-primary btn-lg">Inizia con Carmela <ArrowRight size={18}/></button><a href="#professionisti" className="btn btn-link">Sei un dottore o una dottoressa? <ArrowUpRight size={17}/></a></div>
          <div className="hero-trust"><ShieldCheck size={17}/><span>Gratis per caregiver e famiglie · Rete verificata di professionisti</span></div>
        </div>
        <div className="hero-product" aria-label="Anteprima illustrativa della dashboard Carmela">
          <div className="hero-product-glow"/>
          <div className="product-window"><div className="product-top"><Brand compact/><span className="product-caption">Anteprima</span></div>
            <div className="product-welcome"><span>LA TUA GIORNATA</span><h2>Buongiorno, Maria.</h2><p>Un passo alla volta, hai tutto qui.</p></div>
            <div className="product-person"><span className="product-initial">A</span><div><span>TI PRENDI CURA DI</span><strong>Antonio</strong><small>Il tuo papà</small></div><span className="product-person-heart"><Heart size={19}/></span></div>
            <div className="product-mini-head"><strong>Da fare oggi</strong><span>2 attività</span></div>
            {sampleTasks.map(item => <div className="product-task" key={item.label}><span className={`product-tick ${item.done ? 'is-checked' : ''}`}>{item.done && <Check size={13}/>}</span><span className={item.done ? 'product-task-done' : ''}>{item.label}</span><small>{item.time}</small></div>)}
            <div className="product-ai"><span className="product-ai-icon"><Sparkles size={17}/></span><div><strong>Un dubbio? Chiedi a Carmelina.</strong><span>Informazioni spiegate con semplicità.</span></div><ArrowRight size={16}/></div>
          </div>
          <span className="float-decoration float-heart"><Heart size={22} fill="currentColor"/></span><span className="float-decoration float-check"><CheckCircle2 size={26}/></span>
        </div>
      </section>
      <section className="landing-benefits" id="come-funziona"><div className="wrap"><div className="section-intro"><span className="eyebrow">TUTTO QUELLO CHE SERVE, NIENTE DI PIÙ</span><h2>Più chiarezza.<br/>Meno pensieri.</h2><p>Tre strumenti essenziali, pensati per accompagnarti nelle piccole e grandi cose di ogni giorno.</p></div>
        <div className="benefit-grid"><article className="benefit-card"><span className="benefit-icon benefit-sage"><CalendarDays size={25}/></span><span className="benefit-index">01</span><h3>Organizza la giornata</h3><p>Registro quotidiano con farmaci, pasti, orari, calendario visite e chi svolge ogni attività.</p></article><article className="benefit-card"><span className="benefit-icon benefit-blue"><Heart size={25}/></span><span className="benefit-index">02</span><h3>Le persone, al centro</h3><p>Uno spazio condiviso con la famiglia e lo storico esportabile in PDF per il medico.</p></article><article className="benefit-card"><span className="benefit-icon benefit-cream"><MessageCircle size={25}/></span><span className="benefit-index">03</span><h3>Un aiuto quando serve</h3><p>Carmelina ti orienta tra diritti e servizi, aiutandoti a trovare fonti ufficiali utili.</p></article></div>
      </div></section>
      <section className="landing-ai wrap"><div className="landing-ai-glyph"><Sparkles size={32}/></div><div><span className="eyebrow">TI PRESENTIAMO CARMELINA</span><h2>Le risposte giuste iniziano<br/>da una domanda.</h2><p>Un'assistente informativa per orientarti. Nella versione con AI configurata, le risposte includono le fonti pubbliche consultate.</p><button className="btn btn-white" onClick={() => onStart('family')}>Conosci Carmelina <ArrowRight size={17}/></button></div><div className="ai-quote" aria-hidden="true"><div className="ai-quote-user">Dove posso trovare informazioni sulla Legge 104?</div><div className="ai-quote-bot"><span><Sparkles size={16}/></span>Ti aiuto a consultare le risorse ufficiali, passo dopo passo.</div><div className="ai-quote-source"><LockKeyhole size={13}/> Fonti istituzionali</div></div></section>
      <section className="landing-cta wrap"><div><span className="eyebrow">UNO SPAZIO FATTO PER TE</span><h2>Inizia dalle cose semplici.</h2><p>Il primo passo è avere tutto un po' più chiaro.</p></div><button type="button" onClick={() => onStart('family')} className="btn btn-primary btn-lg">Entra in Carmela <ArrowRight size={18}/></button></section>
      <CollaboraSezione />
      <section className="landing-pro wrap" id="professionisti">
        <div className="landing-pro-head">
          <div className="section-intro">
            <span className="eyebrow">PER DOTTORI, DOTTORESSE E PROFESSIONISTI</span>
            <h2>Come funziona Carmela<br/>per i professionisti.</h2>
            <p>Raggiungi le famiglie del tuo territorio in modo chiaro e sicuro.</p>
          </div>
          <div className="landing-pro-actions">
            <button type="button" onClick={() => onStart('professional')} className="btn btn-primary btn-lg"><Stethoscope size={18}/> Accedi come dottore / dottoressa <ArrowRight size={17}/></button>
            <small>Accesso riservato a profili verificati o anteprima demo dedicata.</small>
          </div>
        </div>
        <div className="benefit-grid">
          <article className="benefit-card pro-step-card">
            <span className="benefit-icon benefit-blue"><UsersRound size={24}/></span>
            <span className="benefit-index">01</span>
            <h3>Profilo verificato sul territorio</h3>
            <p>Specializzazione, zona e disponibilità: le famiglie ti trovano per bisogno concreto.</p>
          </article>
          <article className="benefit-card pro-step-card">
            <span className="benefit-icon benefit-sage"><FileText size={24}/></span>
            <span className="benefit-index">02</span>
            <h3>Dati clinici solo su esportazione</h3>
            <p>Nessun dato sanitario in piattaforma: in visita il caregiver ti porta il PDF.</p>
          </article>
          <article className="benefit-card pro-step-card">
            <span className="benefit-icon benefit-cream"><ShieldCheck size={24}/></span>
            <span className="benefit-index">03</span>
            <h3>Richieste dirette e piano trasparente</h3>
            <p>Ricevi le richieste di contatto nella tua area. Gratis per le famiglie, con Carmela Pro per te.</p>
          </article>
        </div>
      </section>
    </main>
    <footer className="marketing-footer wrap"><Brand compact/><span>Prototipo · Startup Weekend Caserta 2026</span><small>Per chi si prende cura, ogni giorno.</small></footer>
  </div>;
}
