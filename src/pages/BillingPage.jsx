import { useState } from 'react';
import { ArrowRight, CheckCircle2, CreditCard, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import PageHeader from '../components/ui/PageHeader.jsx';

// TEAM 4: test-only server checkout. Never mark subscription paid from the return URL.
export default function BillingPage() {
  const {user,isLiveMode} = useAuth();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function checkout() {
    setMessage('');setBusy(true);
    try {
      if(!isLiveMode)throw new Error('Il checkout non è disponibile nella demo.');
      if(user.role!=='professional')throw new Error('Funzione riservata ai professionisti autorizzati.');
      const {data:{session}}=await supabase.auth.getSession();
      if(!session?.access_token)throw new Error('Effettua il login.');
      const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({plan:'pro_monthly'})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Checkout non disponibile');
      window.location.assign(data.url);
    } catch(e) {setMessage(e.message);} finally {setBusy(false);}
  }
  return <div className="screen-enter"><PageHeader eyebrow="PER I PROFESSIONISTI" title="Carmela Pro" description="Uno spazio futuro per creare connessioni utili con le famiglie."/>
    <div className="inline-banner"><ShieldAlert size={18}/><span>Checkout disponibile <strong>solo in modalità test</strong>. Abbonamenti e webhook sono ancora da completare.</span></div>
    <div className="billing-layout"><div className="billing-story"><span className="benefit-icon benefit-sage"><CreditCard size={26}/></span><h2>Il supporto è più vicino, quando è semplice trovarlo.</h2><p>Stiamo progettando gli strumenti per valorizzare professionisti e servizi che aiutano chi si prende cura.</p></div><div className="panel plan-card"><span className="eyebrow">ANTEPRIMA PER PROFESSIONISTI</span><h2>Profilo Pro</h2><p className="plan-price">Prezzo <em>da definire</em></p><p>Un modello sostenibile da validare con professionisti e partner.</p><div className="plan-benefits"><span><CheckCircle2 size={18}/> Profilo dedicato</span><span><CheckCircle2 size={18}/> Visibilità sul territorio</span><span><CheckCircle2 size={18}/> Richieste di contatto</span></div><button className="btn btn-primary btn-block" type="button" onClick={checkout} disabled={busy}>{busy?'Apertura…':'Checkout di prova'} <ArrowRight size={17}/></button>{message && <div className="form-error" role="status">{message}</div>}<small>Nessun addebito reale previsto in questa fase.</small></div></div>
  </div>;
}
