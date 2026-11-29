import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock3,
  LockKeyhole,
  Plus,
  Repeat,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import IosEmoji from '../components/ui/IosEmoji.jsx';
import HistoryPage from './HistoryPage.jsx';
import RegistroSettimanale from '../components/RegistroSettimanale.jsx';
import {
  LOG_STATUSES,
  PRIORITY_LEVELS,
  REGISTER_CATEGORIES,
  buildDayEntries,
  categoryEmoji,
  descriviFirma,
  formatTimeFromIso,
  priorityMeta,
  shiftIsoDate,
  todayIsoDate,
} from '../lib/dailyRegister.js';

const formatTaskDate = (date) =>
  new Date(date).toLocaleString('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function PriorityBadge({ priority }) {
  if (!priority || priority === 'normal') return null;
  const info = priorityMeta(priority);
  return (
    <span className={`priority-badge priority-${priority}`}>
      <IosEmoji symbol={info.emoji} /> {info.label}
    </span>
  );
}

function buildCalmSubtitle(entry) {
  const parts = [];
  if (entry.dosage_or_details) parts.push(entry.dosage_or_details);
  if (entry.status !== 'pending' && (entry.completed_by_name || entry.performed_by_name)) {
    const verb = entry.status === 'done' ? 'Svolta da' : 'Segnalata da';
    const when = entry.completed_at ? ` alle ${formatTimeFromIso(entry.completed_at)}` : '';
    parts.push(`${verb} ${descriviFirma(entry)}${when}`);
  } else {
    if (entry.assigned_to_name) parts.push(`Assegnata a ${entry.assigned_to_name}`);
    if (entry.responsible_name && entry.responsible_name !== entry.assigned_to_name) {
      parts.push(`Resp. ${entry.responsible_name}`);
    }
  }
  if (entry.notes) parts.push(entry.notes);
  return parts.join(' · ');
}

/**
 * Registro attività semplificato e diretto con Storico & Report integrato.
 */
export default function TasksPage({ navigate, initialTab = 'today', recipientFocus = null }) {
  const { user, isLiveMode } = useAuth();
  const {
    recipients,
    tasks,
    routines,
    dailyLogs,
    circlePeople,
    registerNotice,
    addTask,
    toggleTask,
    addRoutine,
    toggleRoutineActive,
    recordDailyEntry,
    addAdHocLog,
    puoSu,
  } = useCareData();

  const today = todayIsoDate();
  const [activeTab, setActiveTab] = useState(initialTab === 'history' ? 'history' : 'today');
  // Aperto dalla scheda di un assistito, parte da quell'assistito.
  const [selectedRecipientId, setSelectedRecipientId] = useState(recipientFocus || '');
  const [selectedDate, setSelectedDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showRoutinesManager, setShowRoutinesManager] = useState(false);
  const [showReminders, setShowReminders] = useState(false);

  // Inline bright composer (no dark modal backdrop)
  const [composerOpen, setComposerOpen] = useState(false);
  const [repeatEveryDay, setRepeatEveryDay] = useState(true);
  const [newForm, setNewForm] = useState({
    category: 'terapia',
    priority: 'normal',
    title: '',
    dosage_or_details: '',
    scheduled_time: '08:00',
    due_at: '',
    responsible_name: user?.name || '',
    assigned_to_name: user?.name || '',
  });

  // Inline row completion confirmation
  const [activeCheckKey, setActiveCheckKey] = useState('');
  // Chi registra firma con il proprio account; "svolta da" serve solo se l'ha fatto un altro.
  const [checkForm, setCheckForm] = useState({ status: 'done', performed_by_name: '', notes: '' });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setActiveTab(initialTab === 'history' ? 'history' : 'today');
  }, [initialTab]);

  const activeRecipient = useMemo(
    () => recipients.find((r) => r.id === selectedRecipientId) || recipients[0] || null,
    [recipients, selectedRecipientId]
  );
  // Cerchio familiare (src/lib/accesso.js): 'terapie' registra, 'completo' pianifica.
  const puoRegistrare = Boolean(activeRecipient) && puoSu(activeRecipient.id, 'terapie');
  const puoPianificare = Boolean(activeRecipient) && puoSu(activeRecipient.id, 'completo');

  const allDayEntries = useMemo(
    () =>
      buildDayEntries({
        routines,
        logs: dailyLogs,
        recipientId: activeRecipient?.id,
        date: selectedDate,
      }),
    [routines, dailyLogs, activeRecipient?.id, selectedDate]
  );

  const visibleEntries = useMemo(() => {
    if (categoryFilter === 'all') return allDayEntries;
    return allDayEntries.filter((item) => item.category === categoryFilter);
  }, [allDayEntries, categoryFilter]);

  const dayStats = useMemo(
    () => ({
      done: allDayEntries.filter((i) => i.status === 'done').length,
      missed: allDayEntries.filter((i) => i.status === 'missed').length,
      pending: allDayEntries.filter((i) => i.status === 'pending').length,
    }),
    [allDayEntries]
  );

  const recipientRoutines = useMemo(
    () =>
      routines
        .filter((r) => r.recipient_id === activeRecipient?.id)
        .sort((a, b) => (a.scheduled_time || '').localeCompare(b.scheduled_time || '')),
    [routines, activeRecipient?.id]
  );

  const recipientOneOffTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.recipient_id === activeRecipient?.id)
        .sort((a, b) => new Date(a.due_at) - new Date(b.due_at)),
    [tasks, activeRecipient?.id]
  );

  function toggleComposer() {
    setError('');
    setFeedback('');
    setRepeatEveryDay(puoPianificare);
    setNewForm({
      category: 'terapia',
      priority: 'normal',
      title: '',
      dosage_or_details: '',
      scheduled_time: '08:00',
      due_at: `${selectedDate}T09:00`,
      responsible_name: user?.name || '',
      assigned_to_name: user?.name || '',
    });
    setComposerOpen((open) => !open);
  }

  // Dalla vista settimanale: "Nuova voce" apre il composer nel registro del giorno,
  // un clic su una cella apre quel giorno.
  function apriComposer() {
    setActiveTab('today');
    if (!composerOpen) toggleComposer();
  }
  function apriGiorno(data) {
    setSelectedDate(data);
    setActiveTab('today');
  }

  function startInlineCheck(entry, initialStatus) {
    setError('');
    setFeedback('');
    if (activeCheckKey === entry.key && checkForm.status === initialStatus) {
      setActiveCheckKey('');
      return;
    }
    setActiveCheckKey(entry.key);
    setCheckForm({
      status: initialStatus,
      performed_by_name: entry.performed_by_name || '',
      notes: entry.notes || '',
    });
  }

  async function submitInlineCheck(event, entry) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await recordDailyEntry({
        entry,
        status: checkForm.status,
        performed_by_name: checkForm.performed_by_name,
        notes: checkForm.notes,
      });
      setActiveCheckKey('');
      setFeedback('Registro aggiornato.');
    } catch (err) {
      setError(err.message || 'Impossibile aggiornare il registro.');
    } finally {
      setBusy(false);
    }
  }

  async function resetEntry(entry) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await recordDailyEntry({
        entry,
        status: 'pending',
        performed_by_name: '',
        notes: entry.notes || '',
      });
      setActiveCheckKey('');
      setFeedback('Attività riportata su "Da fare".');
    } catch (err) {
      setError(err.message || 'Operazione non riuscita.');
    } finally {
      setBusy(false);
    }
  }

  async function submitNewActivity(event) {
    event.preventDefault();
    if (!activeRecipient) return;
    setBusy(true);
    setError('');
    try {
      if (repeatEveryDay) {
        await addRoutine({
          recipient_id: activeRecipient.id,
          category: newForm.category,
          priority: newForm.priority,
          title: newForm.title,
          dosage_or_details: newForm.dosage_or_details,
          scheduled_time: newForm.scheduled_time,
          responsible_name: newForm.responsible_name,
          assigned_to_name: newForm.assigned_to_name,
        });
        setFeedback('Attività aggiunta al piano di tutti i giorni!');
      } else if (newForm.due_at && newForm.due_at.slice(0, 10) !== selectedDate) {
        await addTask({
          title: newForm.title.trim(),
          recipient_id: activeRecipient.id,
          due_at: newForm.due_at,
        });
        setFeedback('Attività singola aggiunta!');
      } else {
        await addAdHocLog({
          recipient_id: activeRecipient.id,
          log_date: selectedDate,
          category: newForm.category,
          priority: newForm.priority,
          title: newForm.title,
          scheduled_time: newForm.scheduled_time,
          responsible_name: newForm.responsible_name,
          assigned_to_name: newForm.assigned_to_name,
          status: 'pending',
          notes: newForm.dosage_or_details,
        });
        setFeedback('Attività aggiunta al registro di oggi!');
      }
      setComposerOpen(false);
    } catch (err) {
      setError(err.message || 'Impossibile salvare.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen-enter">
      <PageHeader
        eyebrow="REGISTRO E STORICO · RF-16 / RF-17"
        title="Registro e storico"
        description="Le attività della giornata di un assistito, lo storico completo e il report esportabile per il medico."
        action={
          activeTab !== 'history' ? (
            <button type="button" className="btn btn-primary" disabled={!puoRegistrare} onClick={activeTab === 'week' ? apriComposer : toggleComposer}>
              {composerOpen ? <X size={17} /> : <Plus size={17} />}{' '}
              {composerOpen ? 'Chiudi' : 'Aggiungi attività'}
            </button>
          ) : null
        }
      />

      {!recipients.length ? (
        <div className="panel">
          <EmptyState
            icon={CalendarDays}
            title="Aggiungi prima un assistito"
            description="Per usare il registro aggiungi prima la persona che assisti dalla Home."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('dashboard')}>
                Vai alla Home <ArrowRight size={16} />
              </button>
            }
          />
        </div>
      ) : (
        <>
          {/* Clean bar: Recipient switcher + Registro / Storico & Report tabs */}
          <section className="panel register-toolbar" aria-label="Assistito e vista registro">
            <div className="register-recipient-pills" role="group" aria-label="Seleziona assistito">
              {recipients.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  className={`recipient-pill ${activeRecipient?.id === person.id ? 'active' : ''}`}
                  onClick={() => setSelectedRecipientId(person.id)}
                >
                  <strong>{person.nickname}</strong>
                  {person.relationship && <span>{person.relationship}</span>}
                </button>
              ))}
            </div>

            <div className="register-view-tabs" role="tablist" aria-label="Sezione del registro e storico">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'today'}
                className={activeTab === 'today' ? 'active' : ''}
                onClick={() => setActiveTab('today')}
              >
                <ClipboardCheck size={16} /> Registro di oggi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'week'}
                className={activeTab === 'week' ? 'active' : ''}
                onClick={() => {
                  setComposerOpen(false);
                  setActiveTab('week');
                }}
              >
                <CalendarRange size={16} /> Settimana
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'history'}
                className={activeTab === 'history' ? 'active' : ''}
                onClick={() => {
                  setComposerOpen(false);
                  setActiveTab('history');
                }}
              >
                <BarChart3 size={16} /> Storico & Report
              </button>
            </div>
          </section>

          {activeTab === 'history' ? (
            <HistoryPage embedded selectedRecipientIdOverride={activeRecipient?.id} navigate={navigate} />
          ) : activeTab === 'week' && activeRecipient ? (
            <RegistroSettimanale
              key={activeRecipient.id}
              recipient={activeRecipient}
              puoRegistrare={puoRegistrare}
              onNuovaVoce={apriComposer}
              onApriGiorno={apriGiorno}
              onVediStorico={() => setActiveTab('history')}
              navigate={navigate}
            />
          ) : (
            <>
              {registerNotice && (
                <div className="inline-banner">
                  <ShieldAlert size={18} />
                  <span>{registerNotice}</span>
                </div>
              )}

              {error && <div className="form-error" role="alert">{error}</div>}
              {feedback && <div className="form-success" role="status">{feedback}</div>}

              {composerOpen && (
                <section className="panel inline-composer" aria-label="Aggiungi attività al registro">
                  <div className="inline-composer-head">
                    <div>
                      <span className="eyebrow">NUOVA VOCE</span>
                      <h2>Aggiungi per {activeRecipient?.nickname}</h2>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setComposerOpen(false)}>
                      <X size={16} /> Chiudi
                    </button>
                  </div>

                  <form className="simple-form" onSubmit={submitNewActivity}>
                    <div className="choice-block">
                      <span className="choice-label">Categoria</span>
                      <div className="emoji-chip-grid" role="group" aria-label="Categoria attività">
                        {REGISTER_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            className={`emoji-choice-btn ${newForm.category === cat.id ? 'active' : ''}`}
                            onClick={() => setNewForm({ ...newForm, category: cat.id })}
                          >
                            <IosEmoji symbol={cat.emoji} /> {cat.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="two-col-fields">
                      <label>
                        Cosa fare / Cosa ha mangiato
                        <input
                          autoFocus
                          required
                          maxLength={140}
                          value={newForm.title}
                          onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                          placeholder={
                            newForm.category === 'terapia'
                              ? 'Es. Medicina X — 1 compressa'
                              : newForm.category === 'alimentazione'
                                ? 'Es. Pranzo: pastina in brodo e mela'
                                : 'Es. Bagno assistito / Ritiro referti'
                          }
                        />
                      </label>
                      {repeatEveryDay ? (
                        <label>
                          Orario
                          <input
                            type="time"
                            required
                            value={newForm.scheduled_time}
                            onChange={(e) => setNewForm({ ...newForm, scheduled_time: e.target.value })}
                          />
                        </label>
                      ) : (
                        <label>
                          Data e orario
                          <input
                            type="datetime-local"
                            required
                            value={newForm.due_at}
                            onChange={(e) => {
                              const v = e.target.value;
                              setNewForm({
                                ...newForm,
                                due_at: v,
                                scheduled_time: v.includes('T') ? v.split('T')[1].slice(0, 5) : newForm.scheduled_time,
                              });
                            }}
                          />
                        </label>
                      )}
                    </div>

                    <div className="two-col-fields">
                      <div className="choice-block">
                        <span className="choice-label">Frequenza</span>
                        <div className="emoji-chip-grid" role="group" aria-label="Frequenza">
                          <button
                            type="button"
                            className={`emoji-choice-btn ${repeatEveryDay ? 'active' : ''}`}
                            disabled={!puoPianificare}
                            title={puoPianificare ? undefined : 'Solo con il permesso completo'}
                            onClick={() => setRepeatEveryDay(true)}
                          >
                            Tutti i giorni
                          </button>
                          <button
                            type="button"
                            className={`emoji-choice-btn ${!repeatEveryDay ? 'active' : ''}`}
                            onClick={() => setRepeatEveryDay(false)}
                          >
                            Solo una data
                          </button>
                        </div>
                      </div>
                      <div className="choice-block">
                        <span className="choice-label">Urgenza</span>
                        <div className="emoji-chip-grid" role="group" aria-label="Urgenza">
                          {PRIORITY_LEVELS.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className={`emoji-choice-btn priority-opt-${p.id} ${newForm.priority === p.id ? 'active' : ''}`}
                              onClick={() => setNewForm({ ...newForm, priority: p.id })}
                            >
                              <IosEmoji symbol={p.emoji} /> {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="three-col-fields">
                      <label>
                        Chi se ne occupa
                        <input
                          required
                          list="circle-people-list"
                          maxLength={80}
                          value={newForm.assigned_to_name}
                          onChange={(e) => setNewForm({ ...newForm, assigned_to_name: e.target.value })}
                          placeholder="Es. Marco"
                        />
                      </label>
                      <label>
                        Responsabile
                        <input
                          required
                          list="circle-people-list"
                          maxLength={80}
                          value={newForm.responsible_name}
                          onChange={(e) => setNewForm({ ...newForm, responsible_name: e.target.value })}
                          placeholder="Es. Maria"
                        />
                      </label>
                      <label>
                        Note / Dose <small>(facoltativo)</small>
                        <input
                          maxLength={240}
                          value={newForm.dosage_or_details}
                          onChange={(e) => setNewForm({ ...newForm, dosage_or_details: e.target.value })}
                          placeholder="Es. Con acqua dopo pranzo"
                        />
                      </label>
                    </div>

                    <div className="modal-actions">
                      <button type="button" className="btn btn-outline" onClick={() => setComposerOpen(false)}>
                        Annulla
                      </button>
                      <button type="submit" className="btn btn-primary" disabled={busy}>
                        {busy ? 'Salvataggio…' : 'Salva nel registro'} <ArrowRight size={16} />
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Simple, spacious daily register */}
              <section className="panel task-panel register-panel">
                <div className="register-day-header">
                  <div className="date-navigator">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-label="Giorno precedente"
                      onClick={() => setSelectedDate(shiftIsoDate(selectedDate, -1))}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <label className="date-picker-label">
                      <CalendarDays size={16} />
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                        aria-label="Data del registro"
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-label="Giorno successivo"
                      onClick={() => setSelectedDate(shiftIsoDate(selectedDate, 1))}
                    >
                      <ChevronRight size={16} />
                    </button>
                    {selectedDate !== today && (
                      <button type="button" className="btn btn-subtle btn-sm" onClick={() => setSelectedDate(today)}>
                        Oggi
                      </button>
                    )}
                  </div>

                  <p className="register-summary-text" role="status">
                    <span>
                      <strong>{dayStats.done}</strong> svolte
                    </span>
                    <span>
                      <strong>{dayStats.pending}</strong> da fare
                    </span>
                    {dayStats.missed > 0 && (
                      <span>
                        <strong>{dayStats.missed}</strong> non svolte
                      </span>
                    )}
                  </p>
                </div>

                <div className="category-filter-row" role="group" aria-label="Filtra per categoria">
                  <button
                    type="button"
                    className={`filter-chip ${categoryFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setCategoryFilter('all')}
                  >
                    Tutti
                  </button>
                  {REGISTER_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`filter-chip ${categoryFilter === cat.id ? 'active' : ''}`}
                      onClick={() => setCategoryFilter(cat.id)}
                    >
                      <IosEmoji symbol={cat.emoji} /> {cat.shortLabel}
                    </button>
                  ))}
                </div>

                {visibleEntries.length ? (
                  <div className="register-list-simple">
                    {visibleEntries.map((entry) => {
                      const subtitle = buildCalmSubtitle(entry);
                      const isEditingRow = activeCheckKey === entry.key;

                      return (
                        <article
                          key={entry.key}
                          className={`register-row-simple status-${entry.status} priority-row-${entry.priority || 'normal'}`}
                        >
                          <div className="register-simple-time">
                            <span className="register-simple-icon">
                              <IosEmoji symbol={categoryEmoji(entry.category)} />
                            </span>
                            <strong>{entry.scheduled_time || '--:--'}</strong>
                          </div>

                          <div className="register-simple-body">
                            <div className="register-title-line">
                              <strong>{entry.title}</strong>
                              <PriorityBadge priority={entry.priority} />
                              <span className={`status-chip status-${entry.status}`}>{LOG_STATUSES[entry.status]}</span>
                            </div>
                            {subtitle && <p className="register-simple-sub">{subtitle}</p>}

                            {isEditingRow && (
                              <form className="inline-check-panel" onSubmit={(e) => submitInlineCheck(e, entry)}>
                                <div className="inline-check-grid">
                                  <label>
                                    Svolta da <small>(se non sei tu: resta firmata col tuo account)</small>
                                    <input
                                      list="circle-people-list"
                                      maxLength={80}
                                      value={checkForm.performed_by_name}
                                      onChange={(e) => setCheckForm({ ...checkForm, performed_by_name: e.target.value })}
                                    />
                                  </label>
                                  <label>
                                    Nota (facoltativo)
                                    <input
                                      maxLength={500}
                                      value={checkForm.notes}
                                      onChange={(e) => setCheckForm({ ...checkForm, notes: e.target.value })}
                                      placeholder={
                                        entry.category === 'alimentazione'
                                          ? 'Es. Pastina e zucchine, 2 bicchieri d’acqua'
                                          : 'Es. Assunta regolarmente'
                                      }
                                    />
                                  </label>
                                </div>
                                <div className="inline-check-actions">
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() => setActiveCheckKey('')}
                                  >
                                    Annulla
                                  </button>
                                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                                    {busy ? 'Salvataggio…' : 'Conferma'}
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>

                          {puoRegistrare && <div className="register-simple-actions">
                            {entry.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => startInlineCheck(entry, 'done')}
                                >
                                  <Check size={15} /> Fatta
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => startInlineCheck(entry, 'missed')}
                                >
                                  <X size={15} /> Saltata
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => startInlineCheck(entry, entry.status)}
                                >
                                  Modifica
                                </button>
                                {entry.entryType === 'routine' && (
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    title="Riporta su Da fare"
                                    aria-label={`Riporta ${entry.title} su Da fare`}
                                    disabled={busy}
                                    onClick={() => resetEntry(entry)}
                                  >
                                    <RotateCcw size={15} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={CalendarDays}
                    title="Nessuna attività per questa vista"
                    description="Prova a cambiare filtro o premi «Aggiungi attività»."
                    action={
                      <button type="button" className="btn btn-primary" disabled={!puoRegistrare} onClick={toggleComposer}>
                        <Plus size={16} /> Aggiungi attività
                      </button>
                    }
                  />
                )}
              </section>

              {/* Calm secondary toggles kept out of the main flow until clicked */}
              <div className="register-secondary-bar">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowRoutinesManager((v) => !v)}
                >
                  <Repeat size={15} /> Abitudini di tutti i giorni (
                  {recipientRoutines.filter((r) => r.is_active !== false).length})
                  {showRoutinesManager ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {recipientOneOffTasks.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowReminders((v) => !v)}
                  >
                    <Clock3 size={15} /> Altre commissioni ({recipientOneOffTasks.length})
                    {showReminders ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                )}
              </div>

              {showRoutinesManager && (
                <section className="panel task-panel register-panel routines-drawer" aria-label="Abitudini quotidiane">
                  <div className="task-panel-top">
                    <div>
                      <span className="eyebrow">PIANO QUOTIDIANO</span>
                      <h2>Attività di tutti i giorni per {activeRecipient?.nickname}</h2>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowRoutinesManager(false)}>
                      Chiudi
                    </button>
                  </div>
                  {recipientRoutines.length ? (
                    <div className="register-list-simple">
                      {recipientRoutines.map((routine) => (
                        <div key={routine.id} className={`register-row-simple ${routine.is_active === false ? 'routine-paused' : ''}`}>
                          <div className="register-simple-time">
                            <span className="register-simple-icon">
                              <IosEmoji symbol={categoryEmoji(routine.category)} />
                            </span>
                            <strong>{routine.scheduled_time}</strong>
                          </div>
                          <div className="register-simple-body">
                            <div className="register-title-line">
                              <strong>{routine.title}</strong>
                              <PriorityBadge priority={routine.priority} />
                            </div>
                            <p className="register-simple-sub">
                              Assegnata a {routine.assigned_to_name} · Resp. {routine.responsible_name}
                            </p>
                          </div>
                          <div className="register-simple-actions">
                            {puoPianificare && <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => toggleRoutineActive(routine)}
                            >
                              {routine.is_active === false ? 'Riattiva' : 'Metti in pausa'}
                            </button>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="quiet">Nessuna attività ricorrente impostata.</p>
                  )}
                </section>
              )}

              {showReminders && recipientOneOffTasks.length > 0 && (
                <section className="panel task-panel" aria-label="Commissioni in programma">
                  <div className="task-panel-top">
                    <div>
                      <span className="eyebrow">PROMEMORIA</span>
                      <h2>Altre commissioni per {activeRecipient?.nickname}</h2>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowReminders(false)}>
                      Chiudi
                    </button>
                  </div>
                  <div className="full-task-list">
                    {recipientOneOffTasks.map((task) => (
                      <div className={`full-task-row ${task.done ? 'is-done' : ''}`} key={task.id}>
                        <button
                          className={`task-toggle ${task.done ? 'completed' : ''}`}
                          onClick={async () => {
                            setError('');
                            try {
                              await toggleTask(task);
                            } catch (e) {
                              setError(e.message);
                            }
                          }}
                          aria-label={`${task.done ? 'Segna come da fare' : 'Completa'} ${task.title}`}
                          type="button"
                        >
                          {task.done && <Check size={15} />}
                        </button>
                        <div className="full-task-info">
                          <strong>{task.title}</strong>
                          <span>{activeRecipient?.nickname}</span>
                        </div>
                        <time>
                          <Clock3 size={15} />
                          {formatTaskDate(task.due_at)}
                        </time>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {!isLiveMode && <div className="privacy-line">
            <LockKeyhole size={17} />
            <span>In modalità demo i dati restano nella sessione corrente; in produzione sono salvati sul tuo profilo privato.</span>
          </div>}
        </>
      )}

      <datalist id="circle-people-list">
        {circlePeople.map((person) => (
          <option key={person} value={person} />
        ))}
      </datalist>
    </div>
  );
}
