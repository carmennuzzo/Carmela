import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Heart, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/ui/Brand.jsx';

// TEAM 1 visual only. TEAM 2 owns AuthContext (JWT, session and Supabase).
export default function LoginPage({ onBack }) {
  const { signIn, signUp, demoSignIn, isLiveMode } = useAuth();
  const [mode,setMode] = useState('login');
  const [values,setValues] = useState({name:'',email:'',password:'',accountType:''});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  async function submit(e) {
    e.preventDefault();setError('');setMessage('');
    if(!isLiveMode) {setError('Per accedere con un account reale configura Supabase. Puoi provare subito la demo.');return;}
    if(mode==='register' && values.password.length<8){setError('La password deve avere almeno 8 caratteri.');return;}
    setBusy(true);
    try {if(mode==='login') await signIn(values.email,values.password);else {const result=await signUp(values);if(result.confirmationRequired)setMessage('Controlla la tua email per confermare la registrazione.');}}
    catch(e){setError(e.message||'Operazione non riuscita.');}finally{setBusy(false);}
  }
  return <div className="auth-page"><section className="auth-form-side"><header className="auth-header"><button className="brand-button" onClick={onBack} aria-label="Torna alla pagina iniziale"><Brand/></button><button className="auth-home-link" onClick={onBack}><ArrowLeft size={16}/> Torna al sito</button></header>
      <div className="auth-form-container"><span className="eyebrow">IL TUO SPAZIO PERSONALE</span><h1>{mode==='login'?'Bentornato.':'Piacere di conoscerti.'}</h1><p className="auth-lead">{mode==='login'?'Accedi a Carmela. Le cose importanti ti aspettano.':'Crea il tuo spazio gratuito, un passo alla volta.'}</p>
        <div className="auth-switch" role="group" aria-label="Tipo di accesso"><button type="button" className={mode==='login'?'active':''} onClick={()=>{setMode('login');setError('');setMessage('');}}>Accedi</button><button type="button" className={mode==='register'?'active':''} onClick={()=>{setMode('register');setError('');setMessage('');}}>Registrati</button></div>
        <form className="simple-form auth-fields" onSubmit={submit}>
          {mode === 'register' && <label>Tipo di account
            <select required value={values.accountType} onChange={e => setValues({ ...values, accountType: e.target.value })}>
              <option value="" disabled>Seleziona il tuo ruolo</option>
              <option value="patient">Paziente</option>
              <option value="caregiver">Caregiver</option>
            </select>
          </label>}
          {mode === 'register' && values.accountType && <small>{values.accountType === 'patient'
            ? 'Potrai scegliere quali richieste dei caregiver approvare.'
            : 'Potrai inviare richieste di collegamento alle persone che assisti.'}</small>}
          {mode==='register' && <label>Come ti chiami?<input required maxLength={70} value={values.name} onChange={e=>setValues({...values,name:e.target.value})} placeholder="Il tuo nome" autoComplete="name"/></label>}
          <label>Indirizzo email<input required type="email" autoComplete="email" value={values.email} onChange={e=>setValues({...values,email:e.target.value})} placeholder="nome@email.it" /></label>
          <label>Password<input required type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='register'?8:undefined} value={values.password} onChange={e=>setValues({...values,password:e.target.value})} placeholder="Inserisci la password" /></label>
          {error && <div className="form-error" role="alert">{error}</div>}{message && <div className="form-success" role="status">{message}</div>}
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy?'Un momento…':mode==='login'?'Accedi':'Crea account'} <ArrowRight size={17}/></button>
        </form>
        {!isLiveMode && <div className="demo-login"><span>Vuoi esplorare senza registrarti?</span><button type="button" className="btn btn-outline btn-block" onClick={demoSignIn}>Entra nella demo <ArrowRight size={17}/></button><small>Solo dati inventati, nessuna registrazione necessaria.</small></div>}
        <div className="auth-safe-note"><LockKeyhole size={16}/> Il prototipo non è destinato a dati sanitari reali.</div>
      </div>
      <footer className="auth-form-footer">Carmela · Per chi si prende cura</footer>
    </section><aside className="auth-visual-side"><div className="auth-visual-content"><span className="auth-visual-emblem"><Heart size={35} fill="currentColor"/></span><h2>Le cose importanti<br/>meritano <em>semplicità.</em></h2><p>Un piccolo aiuto nella quotidianità può fare una grande differenza.</p><div className="auth-promise"><span><CheckCircle2 size={18}/></span><div><strong>Un posto per organizzarti</strong><small>Le tue persone, gli impegni e le informazioni.</small></div></div><div className="auth-promise"><span><ShieldCheck size={18}/></span><div><strong>Un ambiente pensato con cura</strong><small>Accesso personale e attenzione alla privacy.</small></div></div></div><span className="auth-visual-foot">Con te, un giorno alla volta. ♡</span></aside>
  </div>;
}
