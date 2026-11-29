import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ClipboardCheck, Pill, Stethoscope } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import { useProfileData } from '../context/ProfileDataContext.jsx';
import { erroreDb } from '../lib/accesso.js';
import { LOG_STATUSES, descriviFirma, formatItalianDate, todayIsoDate } from '../lib/dailyRegister.js';
import { supabase } from '../lib/supabase.js';

const statuses = {
  pending: 'In attesa di approvazione',
  approved: 'Collegamento attivo',
  declined: 'Richiesta rifiutata',
  revoked: 'Collegamento revocato',
  cancelled: 'Richiesta annullata',
};

// Pagina dell'account paziente: è la sua area. Il caregiver vede la stessa sezione
// dentro Assistiti (CollegamentiSezione).
export default function ConnectionsPage() {
  const { user } = useAuth();
  const patient = user.role === 'patient';
  return <div className="screen-enter">
    <PageHeader title={patient ? 'I tuoi caregiver' : 'Collegamenti con i pazienti'}
      description={patient
        ? 'Qui arrivano le richieste dei caregiver che ti assistono. Approvando, vedi i dati che tengono su di te; puoi revocare quando vuoi.'
        : 'Collega un assistito al suo account paziente: il collegamento si attiva quando approva la richiesta.'} />
    <CollegamentiSezione />
    {patient && <DatiCondivisi />}
  </div>;
}

/**
 * Collegamenti caregiver ↔ paziente (funzioni del database, solo con account reale).
 * Il caregiver sceglie un suo assistito e scrive l'email dell'account paziente della
 * stessa persona; il paziente vede la richiesta qui e la approva o la rifiuta.
 */
export function CollegamentiSezione({ recipientId = null }) {
  const { user } = useAuth();
  const care = useCareData();
  const profile = useProfileData();
  const patient = user.role === 'patient';
  const miei = care.recipients.filter((r) => care.accessoDi(r.id) === 'proprietario');
  const [connections, setConnections] = useState([]);
  const [scelto, setScelto] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const assistito = miei.some((r) => r.id === scelto) ? scelto
    : miei.some((r) => r.id === recipientId) ? recipientId : miei[0]?.id || '';

  const carica = useCallback(async () => {
    const { data, error: loadError } = await supabase.rpc('list_care_connections');
    if (loadError) throw erroreDb(loadError, 'Impossibile caricare i collegamenti.');
    setConnections(data || []);
  }, []);

  useEffect(() => {
    let active = true;
    carica().catch((e) => active && setError(e.message)).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [carica]);

  async function run(operation, params, onSuccess) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const { data, error: operationError } = await supabase.rpc(operation, params);
      if (operationError) throw erroreDb(operationError);
      onSuccess?.(data);
      await carica().catch(() => { throw new Error('Operazione completata. Riapri questa pagina per aggiornare i collegamenti.'); });
      // Approvare o revocare cambia gli assistiti visibili: si ricaricano i dati.
      if (['approve', 'revoke'].includes(params?.action)) { care.reload(); profile.reload(); }
    } catch (failure) {
      setError(failure.message || 'Operazione non riuscita.');
    } finally {
      setBusy(false);
    }
  }

  function richiedi(event) {
    event.preventDefault();
    const indirizzo = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(indirizzo)) {
      setError('Inserisci l’email con cui la persona usa Carmela.');
      return;
    }
    run('request_patient_link', { target_recipient: assistito, patient_email: indirizzo }, (id) => {
      if (!id) throw new Error('Nessun account paziente con email confermata a questo indirizzo. Chiedi alla persona di registrarsi su Carmela come paziente, poi riprova.');
      setEmail('');
      setFeedback('Richiesta inviata: comparirà nella sua area Carmela, dove potrà approvarla.');
    });
  }

  function change(id, action) {
    run('update_care_connection', { connection_id: id, action });
  }

  return <>
    {!patient && <section className="panel task-panel connection-panel" aria-label="Collega un assistito">
      {miei.length ? <form className="simple-form" onSubmit={richiedi}>
        <label>Assistito
          <select value={assistito} onChange={(event) => setScelto(event.target.value)}>
            {miei.map((r) => <option key={r.id} value={r.id}>{r.nickname}</option>)}
          </select>
        </label>
        <label>Email del suo account paziente
          <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)}
            autoComplete="off" spellCheck={false} maxLength={120} placeholder="nome@esempio.it" />
        </label>
        <p className="quiet small-note">Approvando, la persona potrà vedere i dati che tieni su di lei (sola lettura).</p>
        <div><button type="submit" className="btn btn-primary" disabled={busy || loading}>Invia richiesta</button></div>
      </form> : <p>Puoi collegare solo gli assistiti che hai creato tu.</p>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {feedback && <div className="form-success" role="status">{feedback}</div>}
    </section>}

    <section className="panel task-panel connection-panel" aria-labelledby="connection-list-title">
      <div className="panel-heading"><h2 id="connection-list-title">Richieste e collegamenti</h2></div>
      {patient && error && <div className="form-error" role="alert">{error}</div>}
      {loading && <p role="status">Caricamento…</p>}
      {!loading && !connections.length && !error && <p>{patient
        ? 'Quando un caregiver ti manda una richiesta, la trovi qui.'
        : 'Qui vedrai le richieste e il loro stato.'}</p>}
      <div className="clean-list">
        {connections.map((connection) => <article className="connection-row" key={connection.id}>
          <div>
            <strong>{patient
              ? `${connection.other_name || 'Un caregiver'}${connection.recipient_name ? ` · ti segue come «${connection.recipient_name}»` : ''}`
              : [connection.recipient_name || 'Assistito', connection.other_name]
                .filter((nome, i, nomi) => nome && nomi.indexOf(nome) === i).join(' · ')}</strong>
            <p>{statuses[connection.status] || connection.status}</p>
            <small>{new Date(connection.created_at).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}</small>
          </div>
          {patient && connection.status === 'pending' && <>
            <p>Approvando, autorizzi questo caregiver a vedere il tuo nome di profilo e tu vedrai, in sola lettura, i dati che tiene su di te. Potrai revocare il collegamento in qualsiasi momento.</p>
            <div className="connection-actions">
              <button type="button" className="btn btn-primary" disabled={busy}
                onClick={() => change(connection.id, 'approve')}>Approva collegamento</button>
              <button type="button" className="btn btn-outline" disabled={busy}
                onClick={() => change(connection.id, 'decline')}>Rifiuta</button>
            </div>
          </>}
          {connection.status === 'approved' && <div>
            <button type="button" className="btn btn-outline" disabled={busy}
              onClick={() => change(connection.id, 'revoke')}>Revoca collegamento</button>
          </div>}
          {!patient && connection.status === 'pending' && <div>
            <button type="button" className="btn btn-outline" disabled={busy}
              onClick={() => change(connection.id, 'cancel')}>Annulla richiesta</button>
          </div>}
        </article>)}
      </div>
    </section>
  </>;
}

/** Per il paziente: i dati che i caregiver collegati tengono su di lui, in sola lettura. */
function DatiCondivisi() {
  const { recipients, calendarEvents, dailyLogs, proprietarioDi } = useCareData();
  const { terapie, patologie } = useProfileData();
  const oggi = todayIsoDate();
  if (!recipients.length) return null;

  return recipients.map((r) => {
    const di = (items) => items.filter((i) => i.recipient_id === r.id);
    const prossimi = di(calendarEvents).filter((e) => !e.done && e.event_date >= oggi)
      .sort((a, b) => `${a.event_date}${a.event_time}`.localeCompare(`${b.event_date}${b.event_time}`)).slice(0, 5);
    const registro = di(dailyLogs).filter((l) => l.status !== 'pending')
      .sort((a, b) => `${b.log_date}${b.scheduled_time}`.localeCompare(`${a.log_date}${a.scheduled_time}`)).slice(0, 8);
    return <section key={r.id} className="panel profile-tab" aria-label={`Dati condivisi da ${proprietarioDi(r.id)}`}>
      <div className="panel-heading"><div>
        <span className="eyebrow">CONDIVISO DA {proprietarioDi(r.id).toUpperCase() || 'IL TUO CAREGIVER'} · SOLA LETTURA</span>
        <h2>I tuoi dati di cura</h2>
      </div></div>

      <h3><Pill size={16}/> Terapie</h3>
      {di(terapie).length ? <ul className="item-list">{di(terapie).map((t) => <li key={t.id} className="item-row">
        <span className="item-main"><strong>{t.farmaco}</strong><small>{[t.dose, t.orari?.join(', '), t.indicazione].filter(Boolean).join(' · ')}</small></span>
      </li>)}</ul> : <p className="quiet">Nessuna terapia inserita.</p>}

      <h3><Stethoscope size={16}/> Patologie</h3>
      {di(patologie).length ? <ul className="item-list">{di(patologie).map((p) => <li key={p.id} className="item-row">
        <span className="item-main"><strong>{p.nome}</strong>{p.note && <small>{p.note}</small>}</span>
      </li>)}</ul> : <p className="quiet">Nessuna patologia inserita.</p>}

      <h3><CalendarDays size={16}/> Prossimi appuntamenti</h3>
      {prossimi.length ? <ul className="item-list">{prossimi.map((e) => <li key={e.id} className="item-row">
        <span className="item-main"><strong>{e.title}</strong><small>{[formatItalianDate(e.event_date), e.event_time, e.location].filter(Boolean).join(' · ')}</small></span>
      </li>)}</ul> : <p className="quiet">Nessun appuntamento in programma.</p>}

      <h3><ClipboardCheck size={16}/> Registro recente</h3>
      {registro.length ? <ul className="item-list">{registro.map((l) => <li key={l.id} className="item-row">
        <span className="item-main"><strong>{l.title}</strong><small>{[formatItalianDate(l.log_date), l.scheduled_time, LOG_STATUSES[l.status], descriviFirma(l)].filter(Boolean).join(' · ')}</small></span>
      </li>)}</ul> : <p className="quiet">Nessuna voce registrata.</p>}
    </section>;
  });
}
