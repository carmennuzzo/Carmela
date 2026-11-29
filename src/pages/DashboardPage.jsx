import { ArrowRight, CalendarCheck2, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronUp, ClipboardCheck, Clock3, FileText, Heart, MessageCircle, Plus, Sparkles, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ProssimoPasso from '../components/ProssimoPasso.jsx';
import RecipientsPage from './RecipientsPage.jsx';
import { buildDayEntries, todayIsoDate } from '../lib/dailyRegister.js';

// TEAM 1: the only question this screen should answer is "Cosa serve oggi?".
// TEAM 2: data contracts stay inside useCareData; no direct Supabase queries here.
const dayLabel = (iso) => new Date(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const taskTime = (iso) => new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const shortDate = (iso) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const sameDay = (a,b) => new Date(a).toDateString() === new Date(b).toDateString();
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera'; };

export default function DashboardPage({ navigate }) {
  const { user } = useAuth();
  const { recipients, tasks, routines, dailyLogs, calendarEvents, toggleTask, loading, error } = useCareData();
  const [toggleError, setToggleError] = useState('');
  const [activeRecipientId, setActiveRecipientId] = useState(null);
  const [showProfileDetails, setShowProfileDetails] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const today = new Date();
  const todayIso = todayIsoDate(today);
  const pending = tasks.filter(task => !task.done).sort((a,b) => new Date(a.due_at) - new Date(b.due_at));
  const todays = pending.filter(task => sameDay(task.due_at, today));
  const featuredTasks = (todays.length ? todays : pending).slice(0, 3);
  const featuredPerson = recipients.find(r => r.id === activeRecipientId) || recipients[0];
  const todayRegisterEntries = featuredPerson
    ? buildDayEntries({ routines, logs: dailyLogs, recipientId: featuredPerson.id, date: todayIso })
    : [];
  const registerPendingCount = todayRegisterEntries.filter(entry => entry.status === 'pending').length;
  const upcomingVisitsCount = featuredPerson
    ? calendarEvents.filter(ev => ev.recipient_id === featuredPerson.id && !ev.done).length
    : 0;
  const firstName = user.name?.trim().split(' ')[0] || 'amica';

  function openRecipientInHome(recipientId) {
    if (recipientId) setActiveRecipientId(recipientId);
    setShowProfileDetails(true);
    setTimeout(() => {
      document.getElementById('home-assistiti-scheda')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  return <div className="screen-enter dashboard-screen">
    <PageHeader eyebrow={dayLabel(today).toUpperCase()} title={<>{greeting()}, {firstName}<span className="hello-dot">.</span></>} description="Le cose importanti di oggi, tutte in un posto." />
    {user.isDemo && <div className="demo-banner"><span><Sparkles size={16}/></span><p><strong>Stai esplorando una demo.</strong> Le informazioni sono inventate e non vengono salvate online.</p></div>}
    <ProssimoPasso navigate={navigate} />
    {(error || toggleError) && <div className="form-error" role="alert">{error || toggleError}</div>}
    <section className="today-grid" aria-label="La tua giornata">
      <div className="today-main panel">
        <div className="section-title-row"><div><span className="eyebrow">PRIMA LE COSE IMPORTANTI</span><h2>La tua giornata</h2></div><span className="today-icon"><CalendarCheck2 size={21}/></span></div>
        <div className="today-summary"><span className="today-count">{todays.length}</span><div><strong>{todays.length === 1 ? 'attività per oggi' : 'attività per oggi'}</strong><p>{todays.length ? 'Procedi con calma, una alla volta.' : 'Nessuna scadenza per oggi.'}</p></div></div>
        <div className="today-task-list">
          {!todays.length && pending.length > 0 && <p className="upcoming-label">Nessun impegno oggi. Ecco i prossimi:</p>}
          {loading ? <p className="quiet">Caricamento delle attività…</p> : featuredTasks.length ? featuredTasks.map(task => <div key={task.id} className="today-task"><button type="button" className="task-toggle" aria-label={`Completa ${task.title}`} onClick={async()=>{setToggleError('');try{await toggleTask(task);}catch(e){setToggleError(e.message);}}}><Check size={14}/></button><div className="today-task-text"><strong>{task.title}</strong><span>{recipients.find(r => r.id === task.recipient_id)?.nickname || 'Assistito'}</span></div><time>{sameDay(task.due_at,today) ? taskTime(task.due_at) : shortDate(task.due_at)}</time></div>) : <div className="today-empty"><CheckCircle2 size={23}/><span>Non hai attività in sospeso. Goditi questo momento.</span></div>}
        </div>
        <div className="panel-footer"><button className="text-link" type="button" onClick={() => navigate('tasks')}>Tutte le attività <ArrowRight size={17}/></button><button type="button" className="btn btn-subtle btn-sm" onClick={() => navigate('tasks')}><Plus size={16}/> Aggiungi attività</button></div>
      </div>
      <div className="person-main panel" aria-label="I tuoi assistiti">
        <div className="section-title-row">
          <div>
            <span className="eyebrow">LE PERSONE CHE ACCOMPAGNI</span>
            <h2>I tuoi assistiti</h2>
          </div>
          {recipients.length > 0 && <span className="count-pill">{recipients.length}</span>}
        </div>
        {recipients.length ? (
          <>
            <div className="home-recipients-list">
              {recipients.map((person, index) => {
                const openCount = tasks.filter(t => t.recipient_id === person.id && !t.done).length;
                const personPendingRegister = buildDayEntries({
                  routines,
                  logs: dailyLogs,
                  recipientId: person.id,
                  date: todayIso,
                }).filter(entry => entry.status === 'pending').length;
                const isSelected = featuredPerson?.id === person.id;

                return (
                  <div
                    key={person.id}
                    className={`home-recipient-card ${isSelected ? 'is-selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="home-recipient-main"
                      onClick={() => setActiveRecipientId(person.id)}
                      aria-pressed={isSelected}
                    >
                      <span className={`letter-avatar avatar-shade-${index % 4}`}>
                        {person.nickname?.charAt(0).toUpperCase() || 'A'}
                      </span>
                      <div className="home-recipient-info">
                        <strong>{person.nickname}</strong>
                        <small>
                          {[person.relationship || 'Assistito', person.regione].filter(Boolean).join(' · ')}
                        </small>
                        <span className="home-recipient-meta">
                          {openCount} {openCount === 1 ? 'attività aperta' : 'attività aperte'} · {personPendingRegister}{' '}
                          nel registro oggi
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => openRecipientInHome(person.id)}
                    >
                      Scheda <ArrowRight size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="home-recipients-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setAddModalOpen(true)}
              >
                <Plus size={15} /> Aggiungi assistito
              </button>
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => {
                  if (!showProfileDetails) openRecipientInHome(featuredPerson?.id);
                  else setShowProfileDetails(false);
                }}
              >
                <UsersRound size={15} /> {showProfileDetails ? 'Nascondi scheda' : `Dettagli ${featuredPerson?.nickname || ''}`}
                {showProfileDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            </div>
          </>
        ) : (
          <EmptyState
            icon={Heart}
            title="Da chi iniziamo?"
            description="Aggiungi il tuo primo assistito per organizzare le attività."
            action={
              <button className="btn btn-outline" type="button" onClick={() => setAddModalOpen(true)}>
                Aggiungi assistito <Plus size={16}/>
              </button>
            }
          />
        )}
      </div>
    </section>

    <section className="panel dashboard-care-strip" aria-label="Registro quotidiano e calendario">
      <div>
        <span className="eyebrow">CURA QUOTIDIANA E VISITE</span>
        <strong>{featuredPerson ? `Per ${featuredPerson.nickname}: ${registerPendingCount} voci da registrare oggi · ${upcomingVisitsCount} appuntamenti in calendario` : 'Tieni traccia di farmaci, pasti, visite e storico per il medico.'}</strong>
      </div>
      <div className="dashboard-care-actions">
        <button type="button" className="btn btn-subtle btn-sm" onClick={() => navigate('tasks')}><ClipboardCheck size={16}/> Registro</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('calendar')}><CalendarDays size={16}/> Calendario</button>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('history')}><FileText size={16}/> Storico & Report</button>
      </div>
    </section>

    {(showProfileDetails || addModalOpen) && (
      <section id="home-assistiti-scheda" className="home-embedded-recipients" aria-label="Scheda completa assistiti">
        {showProfileDetails && recipients.length > 0 && (
          <div className="home-embedded-header">
            <div>
              <span className="eyebrow">GESTIONE ASSISTITI IN HOME</span>
              <h2>Scheda di {featuredPerson?.nickname}</h2>
            </div>
            <button type="button" className="btn btn-subtle btn-sm" onClick={() => setShowProfileDetails(false)}>
              Chiudi scheda <ChevronUp size={15} />
            </button>
          </div>
        )}
        <RecipientsPage
          navigate={navigate}
          embedded
          showWorkspace={showProfileDetails}
          selectedIdOverride={featuredPerson?.id}
          onSelectRecipient={setActiveRecipientId}
          addModalOpen={addModalOpen}
          onAddModalOpenChange={setAddModalOpen}
        />
      </section>
    )}

    <section className="assistant-callout"><div className="assistant-callout-copy"><span className="assistant-small-mark"><Sparkles size={18}/></span><span className="eyebrow">CARMELINA È QUI PER TE</span><h2>Non sai da dove iniziare?</h2><p>Chiedi informazioni su diritti, procedure e servizi. Una risposta chiara può fare la differenza.</p><button className="btn btn-dark" type="button" onClick={() => navigate('ai')}>Fai una domanda <ArrowRight size={17}/></button></div><div className="callout-art" aria-hidden="true"><div className="callout-orb"><MessageCircle size={90} strokeWidth={1.1}/></div><span className="callout-spark one">✦</span><span className="callout-spark two">✧</span></div></section>
    <div className="dashboard-bottom"><span><Clock3 size={16}/> Un passo alla volta, ogni giorno.</span><button className="text-link" type="button" onClick={() => navigate('professionals')}>Scopri dove trovare supporto <ArrowRight size={16}/></button></div>
  </div>;
}
