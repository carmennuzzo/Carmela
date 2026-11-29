import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Copy,
  Heart,
  HelpCircle,
  LockKeyhole,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/ui/Brand.jsx';
import IosEmoji from '../components/ui/IosEmoji.jsx';
import { REGIONI } from '../../shared/regioni.js';
import {
  DEFAULT_PRO_PROFILE,
  ORDINI_PROFESSIONALI,
  PRO_CATEGORIES,
  loadProPreviewProfile,
  saveProPreviewProfile,
  validateProRegistration,
} from '../lib/professionalProfile.js';
import { accountDemo } from '../lib/demoAccounts.js';

// TEAM 1 visual only. TEAM 2 owns AuthContext (JWT, session and Supabase).
export default function LoginPage({ onBack, initialAudience = 'family' }) {
  const { signIn, signUp, demoSignIn, isLiveMode } = useAuth();
  const [audience, setAudience] = useState(initialAudience);
  const [mode, setMode] = useState('login');
  const [values, setValues] = useState({ name: '', email: '', password: '', accountType: '' });
  const [proValues, setProValues] = useState({
    name: '',
    categoria: PRO_CATEGORIES[0],
    specializzazione: '',
    ordine: ORDINI_PROFESSIONALI[0],
    provinciaOrdine: '',
    numeroIscrizione: '',
    annoIscrizione: '',
    regione: 'Campania',
    citta: '',
    studioTelefono: '',
    email: '',
    password: '',
    acceptedVerification: false,
  });
  const [showPasswordHelp, setShowPasswordHelp] = useState(false);
  const [proSubmitted, setProSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const isProView = audience === 'professional';
  const isDedicatedProEntry = initialAudience === 'professional' && isProView;
  // Account di prova pronti per la demo: compaiono solo se è impostata VITE_DEMO_PASSWORD.
  const accountPronti = isLiveMode && mode === 'login'
    ? accountDemo(import.meta.env.VITE_DEMO_PASSWORD, isProView ? 'professional' : 'family')
    : [];

  async function entraConDemo(account) {
    resetFeedback();
    setValues((v) => ({ ...v, email: account.email, password: account.password }));
    setBusy(true);
    try {
      await signIn(account.email, account.password);
    } catch (err) {
      setError(err.message || 'Accesso demo non riuscito.');
    } finally {
      setBusy(false);
    }
  }

  function copia(testo) {
    navigator.clipboard?.writeText(testo).catch(() => {});
  }

  function resetFeedback() {
    setError('');
    setMessage('');
    setProSubmitted(false);
    setShowPasswordHelp(false);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setProSubmitted(false);

    if (isProView && mode === 'register') {
      const validationError = validateProRegistration(proValues);
      if (validationError) {
        setError(validationError);
        return;
      }

      const nextPreview = {
        ...loadProPreviewProfile(),
        ...DEFAULT_PRO_PROFILE,
        displayName: proValues.name.trim(),
        categoria: proValues.categoria,
        professione: proValues.specializzazione.trim(),
        ordine: proValues.ordine,
        provinciaOrdine: proValues.provinciaOrdine.trim(),
        numeroIscrizione: proValues.numeroIscrizione.trim().toUpperCase(),
        annoIscrizione: proValues.annoIscrizione.trim(),
        regione: proValues.regione,
        provincia: proValues.citta.trim() || proValues.provinciaOrdine.trim(),
        studioTelefono: proValues.studioTelefono.trim(),
      };
      saveProPreviewProfile(nextPreview);

      if (!isLiveMode) {
        setProSubmitted(true);
        setMessage(
          `Richiesta ricevuta per ${nextPreview.displayName} (${nextPreview.ordine} · N° ${nextPreview.numeroIscrizione}). Verifica dell’Albo completata in 24h nella versione live.`
        );
        return;
      }

      setBusy(true);
      try {
        const result = await signUp({
          name: proValues.name.trim(),
          email: proValues.email.trim(),
          password: proValues.password,
          accountType: 'caregiver',
        });
        setProSubmitted(true);
        setMessage(
          result.confirmationRequired
            ? 'Controlla la tua email per confermare l’account. La verifica del numero di iscrizione all’Ordine verrà completata dal team.'
            : 'Account creato. La verifica del numero di iscrizione all’Ordine verrà completata prima dell’attivazione pubblica.'
        );
      } catch (err) {
        setError(err.message || 'Registrazione non riuscita.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!isLiveMode) {
      setError('Per accedere con un account reale configura Supabase. Qui sotto puoi provare subito la demo.');
      return;
    }
    if (mode === 'register' && values.password.length < 8) {
      setError('La password deve avere almeno 8 caratteri.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(values.email, values.password);
      } else {
        const result = await signUp(values);
        if (result.confirmationRequired) {
          setMessage('Controlla la tua email per confermare la registrazione.');
        }
      }
    } catch (err) {
      setError(err.message || 'Operazione non riuscita.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-form-side">
        <header className="auth-header">
          <button className="brand-button" onClick={onBack} aria-label="Torna alla pagina iniziale">
            <Brand />
          </button>
          <button className="auth-home-link" onClick={onBack}>
            <ArrowLeft size={16} /> Torna al sito
          </button>
        </header>

        <div className={`auth-form-container ${isProView && mode === 'register' ? 'is-pro-register' : ''}`}>
          {!isDedicatedProEntry && (
            <div className="auth-audience-switch" role="group" aria-label="Seleziona area di accesso">
              <button
                type="button"
                className={!isProView ? 'active' : ''}
                onClick={() => {
                  setAudience('family');
                  resetFeedback();
                }}
              >
                <IosEmoji symbol="👨‍👩‍👧" /> Famiglia / Paziente
              </button>
              <button
                type="button"
                className={isProView ? 'active' : ''}
                onClick={() => {
                  setAudience('professional');
                  resetFeedback();
                }}
              >
                <IosEmoji symbol="🩺" /> Dottore / Dottoressa
              </button>
            </div>
          )}

          <span className="eyebrow">
            {isProView ? 'PORTALE DOTTORI E PROFESSIONISTI · CARMELA PRO' : 'IL TUO SPAZIO PERSONALE'}
          </span>
          <h1>
            {isProView
              ? mode === 'login'
                ? 'Accesso dottori e professionisti.'
                : 'Iscriviti come dottore o dottoressa.'
              : mode === 'login'
                ? 'Bentornato.'
                : 'Piacere di conoscerti.'}
          </h1>
          <p className="auth-lead">
            {isProView
              ? mode === 'login'
                ? 'Accedi con le tue credenziali verificate per gestire foto, links, richieste e profilo pubblico.'
                : 'Inserisci i dati dell’Ordine o Albo professionale per richiedere la verifica e pubblicare il tuo profilo.'
              : mode === 'login'
                ? 'Accedi a Carmela. Le cose importanti ti aspettano.'
                : 'Crea il tuo spazio gratuito, un passo alla volta.'}
          </p>

          <div className="auth-switch" role="group" aria-label="Tipo di accesso">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login');
                resetFeedback();
              }}
            >
              Accedi
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'active' : ''}
              onClick={() => {
                setMode('register');
                resetFeedback();
              }}
            >
              Registrati
            </button>
          </div>

          {isProView && (
            <div className="pro-login-callout">
              <strong>
                <Award size={15} /> Verifica iscrizione all’Ordine professionale
              </strong>
              <p>
                {mode === 'login'
                  ? 'Come sui portali medici certificati, ogni profilo sanitario è collegato al numero di iscrizione all’Ordine (FNOMCeO, OPI, CNOP, Albi territoriali).'
                  : 'Dopo l’invio controlliamo il tuo numero di iscrizione sull’Albo ufficiale (entro 24 ore) prima di rendere visibile la scheda alle famiglie.'}
              </p>
            </div>
          )}

          <form className="simple-form auth-fields" onSubmit={submit}>
            {!isProView && mode === 'register' && (
              <>
                <label>
                  Tipo di account
                  <select
                    required
                    value={values.accountType}
                    onChange={(e) => setValues({ ...values, accountType: e.target.value })}
                  >
                    <option value="" disabled>
                      Seleziona il tuo ruolo
                    </option>
                    <option value="patient">Paziente</option>
                    <option value="caregiver">Caregiver</option>
                  </select>
                </label>
                {values.accountType && (
                  <small>
                    {values.accountType === 'patient'
                      ? 'Potrai scegliere quali richieste dei caregiver approvare.'
                      : 'Potrai inviare richieste di collegamento alle persone che assisti.'}
                  </small>
                )}
                <label>
                  Come ti chiami?
                  <input
                    required
                    maxLength={70}
                    value={values.name}
                    onChange={(e) => setValues({ ...values, name: e.target.value })}
                    placeholder="Il tuo nome"
                    autoComplete="name"
                  />
                </label>
              </>
            )}

            {isProView && mode === 'register' ? (
              <>
                <div className="two-col-fields">
                  <label>
                    Titolo, nome e cognome
                    <input
                      required
                      maxLength={80}
                      value={proValues.name}
                      onChange={(e) => setProValues({ ...proValues, name: e.target.value })}
                      placeholder="Es. Dott. Marco Rossi"
                      autoComplete="name"
                    />
                  </label>
                  <label>
                    Professione sanitaria / sociale
                    <select
                      required
                      value={proValues.categoria}
                      onChange={(e) => setProValues({ ...proValues, categoria: e.target.value })}
                    >
                      {PRO_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="two-col-fields">
                  <label>
                    Specializzazione principale
                    <input
                      required
                      maxLength={80}
                      value={proValues.specializzazione}
                      onChange={(e) => setProValues({ ...proValues, specializzazione: e.target.value })}
                      placeholder="Es. Geriatria, Neurologia..."
                    />
                  </label>
                  <label>
                    Telefono studio (opzionale)
                    <input
                      type="tel"
                      maxLength={30}
                      value={proValues.studioTelefono}
                      onChange={(e) => setProValues({ ...proValues, studioTelefono: e.target.value })}
                      placeholder="Es. 0823 000000"
                    />
                  </label>
                </div>

                <div className="pro-albo-box">
                  <span className="pro-albo-title">
                    <ShieldCheck size={16} /> Dati iscrizione all’Ordine / Albo
                  </span>
                  <label>
                    Ordine o Albo di appartenenza
                    <select
                      required
                      value={proValues.ordine}
                      onChange={(e) => setProValues({ ...proValues, ordine: e.target.value })}
                    >
                      {ORDINI_PROFESSIONALI.map((ord) => (
                        <option key={ord} value={ord}>
                          {ord}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="pro-albo-row">
                    <label>
                      Provincia Ordine
                      <input
                        required
                        maxLength={40}
                        value={proValues.provinciaOrdine}
                        onChange={(e) => setProValues({ ...proValues, provinciaOrdine: e.target.value })}
                        placeholder="Es. Caserta"
                      />
                    </label>
                    <label>
                      N° iscrizione Albo
                      <input
                        required
                        maxLength={30}
                        value={proValues.numeroIscrizione}
                        onChange={(e) => setProValues({ ...proValues, numeroIscrizione: e.target.value })}
                        placeholder="Es. CE-04821"
                      />
                    </label>
                    <label>
                      Anno iscrizione
                      <input
                        type="number"
                        min="1950"
                        max="2030"
                        value={proValues.annoIscrizione}
                        onChange={(e) => setProValues({ ...proValues, annoIscrizione: e.target.value })}
                        placeholder="Es. 2014"
                      />
                    </label>
                  </div>
                </div>

                <div className="two-col-fields">
                  <label>
                    Regione dello studio
                    <select
                      value={proValues.regione}
                      onChange={(e) => setProValues({ ...proValues, regione: e.target.value })}
                    >
                      {REGIONI.map((regione) => (
                        <option key={regione} value={regione}>
                          {regione}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Città / Comune studio
                    <input
                      maxLength={60}
                      value={proValues.citta}
                      onChange={(e) => setProValues({ ...proValues, citta: e.target.value })}
                      placeholder="Es. Caserta"
                    />
                  </label>
                </div>

                <div className="two-col-fields">
                  <label>
                    Email professionale
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={proValues.email}
                      onChange={(e) => setProValues({ ...proValues, email: e.target.value })}
                      placeholder="dott.nome@studio.it"
                    />
                  </label>
                  <label>
                    Password (min. 8 caratteri)
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={proValues.password}
                      onChange={(e) => setProValues({ ...proValues, password: e.target.value })}
                      placeholder="Crea una password"
                    />
                  </label>
                </div>

                <label className="calendar-toggle-label">
                  <input
                    type="checkbox"
                    checked={proValues.acceptedVerification}
                    onChange={(e) => setProValues({ ...proValues, acceptedVerification: e.target.checked })}
                  />
                  <span>
                    Confermo la veridicità dell’iscrizione all’Ordine e autorizzo la verifica sull’Albo professionale
                    prima della pubblicazione.
                  </span>
                </label>
              </>
            ) : (
              <>
                <label>
                  {isProView ? 'Email professionale o associata all’Ordine' : 'Indirizzo email'}
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={values.email}
                    onChange={(e) => setValues({ ...values, email: e.target.value })}
                    placeholder={isProView ? 'dott.nome@studio.it' : 'nome@email.it'}
                  />
                </label>
                <label>
                  Password
                  <input
                    required
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    minLength={!isProView && mode === 'register' ? 8 : undefined}
                    value={values.password}
                    onChange={(e) => setValues({ ...values, password: e.target.value })}
                    placeholder="Inserisci la password"
                  />
                </label>
                {isProView && mode === 'login' && (
                  <div className="pro-password-row">
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setShowPasswordHelp((v) => !v)}
                    >
                      <HelpCircle size={14} /> Hai dimenticato la password?
                    </button>
                  </div>
                )}
                {isProView && showPasswordHelp && (
                  <div className="pro-help-note" role="status">
                    In modalità produzione ricevi il link di ripristino sull’email verificata associata al tuo profilo
                    Ordine. Qui puoi accedere subito tramite la demo professionista qui sotto.
                  </div>
                )}
              </>
            )}

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="form-success" role="status">
                <p style={{ margin: 0 }}>{message}</p>
                {proSubmitted && !isLiveMode && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ marginTop: 10 }}
                    onClick={() => demoSignIn('professional')}
                  >
                    <Stethoscope size={15} /> Apri anteprima Area professionista <ArrowRight size={15} />
                  </button>
                )}
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy
                ? 'Un momento…'
                : isProView
                  ? mode === 'login'
                    ? 'Accedi al portale medici'
                    : 'Invia richiesta e verifica Ordine'
                  : mode === 'login'
                    ? 'Accedi'
                    : 'Crea account'}{' '}
              <ArrowRight size={17} />
            </button>
          </form>

          {accountPronti.length > 0 && (
            <div className="demo-accounts" aria-label="Account demo">
              <span className="demo-accounts-title">Account demo pronti all’uso</span>
              {accountPronti.map((account) => (
                <div className="demo-account" key={account.email}>
                  <div className="demo-account-info">
                    <strong>{account.etichetta}</strong>
                    <small>{account.descrizione}</small>
                    <dl>
                      <dt>Email</dt>
                      <dd>
                        <code>{account.email}</code>
                        <button type="button" className="demo-copy" onClick={() => copia(account.email)} aria-label={`Copia email ${account.etichetta}`}>
                          <Copy size={13} />
                        </button>
                      </dd>
                      <dt>Password</dt>
                      <dd>
                        <code>{account.password}</code>
                        <button type="button" className="demo-copy" onClick={() => copia(account.password)} aria-label={`Copia password ${account.etichetta}`}>
                          <Copy size={13} />
                        </button>
                      </dd>
                    </dl>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => entraConDemo(account)}>
                    Entra <ArrowRight size={15} />
                  </button>
                </div>
              ))}
              <small>Solo dati inventati. Account condivisi: non inserire dati personali.</small>
            </div>
          )}

          {!isLiveMode && (
            <div className="demo-login">
              <span>Vuoi esplorare senza registrarti?</span>
              {isProView ? (
                <button
                  type="button"
                  className="btn btn-outline btn-block"
                  onClick={() => demoSignIn('professional')}
                >
                  <Stethoscope size={17} /> Entra nella demo Dottore / Dottoressa <ArrowRight size={17} />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-outline btn-block"
                    onClick={() => demoSignIn('caregiver')}
                  >
                    Entra nella demo <ArrowRight size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-subtle btn-block"
                    onClick={() => setAudience('professional')}
                  >
                    <Stethoscope size={17} /> Vai alla sezione Dottore / Dottoressa <ArrowRight size={17} />
                  </button>
                </>
              )}
              <small>Solo dati inventati, nessuna registrazione necessaria.</small>
            </div>
          )}

          <div className="auth-safe-note">
            <LockKeyhole size={16} /> Il prototipo non è destinato a dati sanitari reali.
          </div>
        </div>
        <footer className="auth-form-footer">Carmela · Per chi si prende cura</footer>
      </section>

      <aside className="auth-visual-side">
        <div className="auth-visual-content">
          <span className="auth-visual-emblem">
            {isProView ? <Stethoscope size={35} /> : <Heart size={35} fill="currentColor" />}
          </span>
          <h2>
            {isProView ? (
              <>
                Vicini alle famiglie,
                <br />
                con <em>profilo verificato.</em>
              </>
            ) : (
              <>
                Le cose importanti
                <br />
                meritano <em>semplicità.</em>
              </>
            )}
          </h2>
          <p>
            {isProView
              ? 'Un portale dedicato a medici e specialisti con controllo dell’iscrizione all’Ordine, come sulle migliori piattaforme sanitarie.'
              : 'Un piccolo aiuto nella quotidianità può fare una grande differenza.'}
          </p>
          <div className="auth-promise">
            <span>
              <CheckCircle2 size={18} />
            </span>
            <div>
              <strong>{isProView ? 'Verifica iscrizione all’Ordine / Albo' : 'Un posto per organizzarti'}</strong>
              <small>
                {isProView
                  ? 'Controllo FNOMCeO, OPI, CNOP e ordini territoriali prima della pubblicazione.'
                  : 'Le tue persone, gli impegni e le informazioni.'}
              </small>
            </div>
          </div>
          <div className="auth-promise">
            <span>
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>{isProView ? 'Immagine, LinkedIn e social professionali' : 'Un ambiente pensato con cura'}</strong>
              <small>
                {isProView
                  ? 'Completi la scheda con foto, sito dello studio, LinkedIn e canali ufficiali.'
                  : 'Accesso personale e attenzione alla privacy.'}
              </small>
            </div>
          </div>
        </div>
        <span className="auth-visual-foot">Con te, un giorno alla volta. ♡</span>
      </aside>
    </div>
  );
}
