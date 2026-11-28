import { useEffect, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

const statuses = {
  invited: 'In attesa di apertura',
  pending: 'In attesa di approvazione',
  approved: 'Collegamento attivo',
  declined: 'Richiesta rifiutata',
  revoked: 'Collegamento revocato',
  cancelled: 'Richiesta annullata',
  expired: 'Invito scaduto',
};

// Pagina dell'account paziente: è la sua area. Il caregiver vede la stessa sezione
// dentro Assistiti (CollegamentiSezione).
export default function ConnectionsPage() {
  const { user } = useAuth();
  const patient = user.role === 'patient';
  return <div className="screen-enter">
    <PageHeader title={patient ? 'I tuoi caregiver' : 'Collegamenti con i pazienti'}
      description={patient
        ? 'Apri un invito e scegli con chi collegare il tuo profilo.'
        : 'Invita la persona che assisti. Il collegamento si attiva quando approva la richiesta.'} />
    <CollegamentiSezione />
  </div>;
}

/** Inviti e collegamenti caregiver ↔ paziente (funzioni del database, solo con account reale). */
export function CollegamentiSezione() {
  const { user } = useAuth();
  const patient = user.role === 'patient';
  const [connections, setConnections] = useState([]);
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    supabase.rpc('list_care_connections').then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError('Impossibile caricare i collegamenti.');
      else setConnections(data);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function run(operation, params, onSuccess) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const { data, error: operationError } = await supabase.rpc(operation, params);
      if (operationError) throw operationError;
      onSuccess?.(data);
      const { data: rows, error: loadError } = await supabase.rpc('list_care_connections');
      if (loadError) throw new Error('Operazione completata. Riapri questa pagina per aggiornare i collegamenti.');
      setConnections(rows);
    } catch (failure) {
      setError(failure.message || 'Operazione non riuscita.');
    } finally {
      setBusy(false);
    }
  }

  function claim(event) {
    event.preventDefault();
    const inviteCode = code.trim();
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(inviteCode)) {
      setError('Inserisci il codice completo che hai ricevuto.');
      return;
    }
    run('claim_care_invite', { invite_code: inviteCode }, () => {
      setCode('');
      setFeedback('Richiesta aperta. Controlla chi l’ha inviata e scegli se approvarla.');
    });
  }

  function change(id, action) {
    run('update_care_connection', { connection_id: id, action });
  }

  return <>
    <section className="panel task-panel connection-panel" aria-label={patient ? 'Apri un invito' : 'Crea un invito'}>
      {patient ? <form className="simple-form" onSubmit={claim}>
        <label>Codice ricevuto
          <input required value={code} onChange={event => setCode(event.target.value)}
            autoComplete="off" spellCheck={false} maxLength={80} />
        </label>
        <div><button type="submit" className="btn btn-primary" disabled={busy || loading}>Apri richiesta</button></div>
      </form> : <>
        <p>Condividi il codice in privato con la persona che assisti. Scade dopo 48 ore e si può usare una sola volta.</p>
        <button type="button" className="btn btn-primary" disabled={busy || loading}
          onClick={() => run('create_care_invite', {}, setInvite)}>Genera codice</button>
        {invite && <div className="simple-form connection-code">
          <label>Codice da condividere<input readOnly value={invite} onFocus={event => event.target.select()} /></label>
          <p>Copialo prima di lasciare questa pagina.</p>
        </div>}
      </>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {feedback && <div className="form-success" role="status">{feedback}</div>}
    </section>

    <section className="panel task-panel connection-panel" aria-labelledby="connection-list-title">
      <div className="panel-heading"><h2 id="connection-list-title">Richieste e collegamenti</h2></div>
      {loading && <p role="status">Caricamento…</p>}
      {!loading && !connections.length && !error && <p>Qui vedrai le richieste e il loro stato.</p>}
      <div className="clean-list">
        {connections.map(connection => <article className="connection-row" key={connection.id}>
          <div>
            <strong>{connection.other_name || statuses[connection.status]}</strong>
            {connection.other_name && <p>{statuses[connection.status]}</p>}
            <small>{new Date(connection.created_at).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}</small>
          </div>
          {patient && connection.status === 'pending' && <>
            <p>Approvando, autorizzi questo caregiver a vedere il tuo nome di profilo. Potrai revocare il collegamento in qualsiasi momento.</p>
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
          {!patient && ['invited', 'pending'].includes(connection.status) && <div>
            <button type="button" className="btn btn-outline" disabled={busy}
              onClick={() => change(connection.id, 'cancel')}>Annulla richiesta</button>
          </div>}
        </article>)}
      </div>
    </section>
  </>;
}
