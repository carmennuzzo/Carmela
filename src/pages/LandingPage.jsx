import { ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCircle2, Heart, LockKeyhole, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import Brand from '../components/ui/Brand.jsx';

// TEAM 1: visual preview uses hard-coded FICTIONAL names; it does not read user data.
const sampleTasks = [
  { time: '09:30', label: 'Ritirare i documenti', done: true },
  { time: '15:00', label: 'Telefonare allo sportello', done: false },
];
export default function LandingPage({ onStart }) {
  return <div className="marketing-page">
    <header className="marketing-header wrap"><Brand/><nav className="marketing-header-actions"><a href="#come-funziona">Come funziona</a><button type="button" onClick={onStart} className="btn btn-dark btn-sm">Accedi <ArrowRight size={16}/></button></nav></header>
    <main>
      <section className="landing-hero wrap">
        <div className="hero-content"><span className="hero-kicker"><span className="kicker-symbol"><Heart size={13} fill="currentColor"/></span> AL FIANCO DI CHI SI PRENDE CURA</span>
          <h1>Prendersi cura,<br/><span>con più serenità.</span></h1>
          <p>Le cose importanti, in un posto semplice. Organizza l'assistenza, trova informazioni affidabili e affronta la giornata con un aiuto in più.</p>
          <div className="hero-buttons"><button type="button" onClick={onStart} className="btn btn-primary btn-lg">Inizia con Carmela <ArrowRight size={18}/></button><a href="#come-funziona" className="btn btn-link">Scopri come funziona <ArrowUpRight size={17}/></a></div>
          <div className="hero-trust"><ShieldCheck size={17}/><span>Pensata per caregiver e famiglie · Anteprima gratuita</span></div>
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
        <div className="benefit-grid"><article className="benefit-card"><span className="benefit-icon benefit-sage"><CalendarDays size={25}/></span><span className="benefit-index">01</span><h3>Organizza la giornata</h3><p>Impegni e promemoria sempre a portata di mano, senza complicazioni.</p></article><article className="benefit-card"><span className="benefit-icon benefit-blue"><Heart size={25}/></span><span className="benefit-index">02</span><h3>Le persone, al centro</h3><p>Uno spazio per chi accompagni, con le informazioni organizzative essenziali.</p></article><article className="benefit-card"><span className="benefit-icon benefit-cream"><MessageCircle size={25}/></span><span className="benefit-index">03</span><h3>Un aiuto quando serve</h3><p>Carmelina ti orienta tra diritti e servizi, aiutandoti a trovare fonti utili.</p></article></div>
      </div></section>
      <section className="landing-ai wrap"><div className="landing-ai-glyph"><Sparkles size={32}/></div><div><span className="eyebrow">TI PRESENTIAMO CARMELINA</span><h2>Le risposte giuste iniziano<br/>da una domanda.</h2><p>Un'assistente informativa per orientarti. Nella versione con AI configurata, le risposte includono le fonti pubbliche consultate.</p><button className="btn btn-white" onClick={onStart}>Conosci Carmelina <ArrowRight size={17}/></button></div><div className="ai-quote" aria-hidden="true"><div className="ai-quote-user">Dove posso trovare informazioni sulla Legge 104?</div><div className="ai-quote-bot"><span><Sparkles size={16}/></span>Ti aiuto a consultare le risorse ufficiali, passo dopo passo.</div><div className="ai-quote-source"><LockKeyhole size={13}/> Fonti istituzionali</div></div></section>
      <section className="landing-cta wrap"><div><span className="eyebrow">UNO SPAZIO FATTO PER TE</span><h2>Inizia dalle cose semplici.</h2><p>Il primo passo è avere tutto un po' più chiaro.</p></div><button type="button" onClick={onStart} className="btn btn-primary btn-lg">Entra in Carmela <ArrowRight size={18}/></button></section>
    </main>
    <footer className="marketing-footer wrap"><Brand compact/><span>Prototipo · Startup Weekend Caserta 2026</span><small>Per chi si prende cura, ogni giorno.</small></footer>
  </div>;
}
