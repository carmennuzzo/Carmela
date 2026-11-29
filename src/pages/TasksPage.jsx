import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LockKeyhole,
  Plus,
  Repeat,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import IosEmoji from '../components/ui/IosEmoji.jsx';
import DosiDiOggi from './profilo/DosiDiOggi.jsx';
import {
  LOG_STATUSES,
  PRIORITY_LEVELS,
  REGISTER_CATEGORIES,
  buildDayEntries,
  categoryEmoji,
  categoryLabel,
  descriviFirma,
  formatItalianDate,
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

/**
 * Registro attività unificato sul modello organizzativo della versione v5:
 * una sola vista del giorno con filtri per categoria, creazione rapida (quotidiana o singola),
 * gestione spunte (Svolta / Non svolta + chi l'ha svolta) e accesso diretto allo Storico & Report.
 */
export default function TasksPage({ navigate }) {
  const { user } = useAuth();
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
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [selectedDate, setSelectedDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showRoutinesManager, setShowRoutinesManager] = useState(false);

  // Inline creation panels (bright card, never darkens background)
  const [composerMode, setComposerMode] = useState(''); // '' | 'new' | 'meal'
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
  const [mealForm, setMealForm] = useState({
    category: 'alimentazione',
    priority: 'normal',
    title: '',
    scheduled_time: '12:30',
    performed_by_name: '',
    notes: '',
  });

  // Inline row completion confirmation
  const [activeCheckKey, setActiveCheckKey] = useState('');
  // Chi registra firma con il proprio account; "svolta da" serve solo se l'ha fatto un altro.
  const [checkForm, setCheckForm] = useState({ status: 'done', performed_by_name: '', notes: '' });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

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
      total: allDayEntries.length,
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

  // Merge one-off care_tasks for the selected recipient so nothing from Attività is separated or lost
  const recipientOneOffTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.recipient_id === activeRecipient?.id)
        .sort((a, b) => new Date(a.due_at) - new Date(b.due_at)),
    [tasks, activeRecipient?.id]
  );

  function openNewComposer() {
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
    setComposerMode((prev) => (prev === 'new' ? '' : 'new'));
  }

  function openMealComposer() {
    setError('');
    setFeedback('');
    setMealForm({
      category: 'alimentazione',
      priority: 'normal',
      title: '',
      scheduled_time: '12:30',
      performed_by_name: '',
      notes: '',
    });
    setComposerMode((prev) => (prev === 'meal' ? '' : 'meal'));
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
        const catEmoji = categoryEmoji(newForm.category);
        const prio = priorityMeta(newForm.priority);
        const prefix = newForm.priority === 'urgent' ? `${prio.emoji} ` : `${catEmoji} `;
        const titleWithEmoji = /^[💊🍽️🧼🩺📌🚨🟠🟢]/.test(newForm.title.trim())
          ? newForm.title.trim()
          : `${prefix}${newForm.title.trim()}`;
        await addTask({
          title: titleWithEmoji,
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
        setFeedback('Attività registrata per questa data!');
      }
      setComposerMode('');
    } catch (err) {
      setError(err.message || 'Impossibile salvare.');
    } finally {
      setBusy(false);
    }
  }

  async function submitMeal(event) {
    event.preventDefault();
    if (!activeRecipient) return;
    setBusy(true);
    setError('');
    try {
      await addAdHocLog({
        recipient_id: activeRecipient.id,
        log_date: selectedDate,
        category: mealForm.category,
        priority: mealForm.priority,
        title: mealForm.title,
        scheduled_time: mealForm.scheduled_time,
        responsible_name: user?.name || '',
        assigned_to_name: mealForm.performed_by_name.trim() || user?.name || '',
        status: 'done',
        performed_by_name: mealForm.performed_by_name,
        notes: mealForm.notes,
      });
      setComposerMode('');
      setFeedback('Voce registrata nel diario del giorno.');
    } catch (err) {
      setError(err.message || 'Impossibile salvare.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen-enter">
      <PageHeader
        eyebrow="REGISTRO ATTIVITÀ · RF-16"
        title={<><IosEmoji symbol="📋" /> Registro attività. Ogni gesto tracciato.</>}
        description="Tutte le attività quotidiane con orario, responsabile, a chi sono assegnate e stato svolta / non svolta."
        action={
          <div className="register-header-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={!puoRegistrare}
              onClick={openMealComposer}
            >
              <IosEmoji symbol="🍽️" /> Registra pasto
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!puoRegistrare}
              onClick={openNewComposer}
            >
              <Plus size={17} /> Registra attività
            </button>
          </div>
        }
      />

      {!recipients.length ? (
        <div className="panel">
          <EmptyState
            icon={CalendarDays}
            title="Aggiungi prima un assistito"
            description="Per registrare farmaci, pasti e attività quotidiane aggiungi prima il profilo della persona che assisti."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('dashboard')}>
                Vai alla Home <ArrowRight size={16} />
              </button>
            }
          />
        </div>
      ) : (
        <>
          <DosiDiOggi navigate={navigate} />

          {registerNotice && (
            <div className="inline-banner">
              <ShieldAlert size={18} />
              <span>{registerNotice}</span>
            </div>
          )}

          {error && <div className="form-error" role="alert">{error}</div>}
          {feedback && <div className="form-success" role="status">{feedback}</div>}

          {/* Bright inline composer — no dark overlay */}
          {composerMode === 'new' && (
            <section className="panel inline-composer" aria-label="Registra nuova attività">
              <div className="inline-composer-head">
                <div>
                  <span className="eyebrow">NUOVA ATTIVITÀ NEL REGISTRO</span>
                  <h2><IosEmoji symbol="➕" /> Registra attività per {activeRecipient?.nickname}</h2>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setComposerMode('')}>
                  <X size={16} /> Chiudi
                </button>
              </div>

              <form className="simple-form" onSubmit={submitNewActivity}>
                <div className="choice-block">
                  <span className="choice-label">Tipo di attività</span>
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

                <div className="choice-block">
                  <span className="choice-label">Urgenza</span>
                  <div className="emoji-chip-grid" role="group" aria-label="Urgenza attività">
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

                <div className="choice-block">
                  <span className="choice-label">Frequenza</span>
                  <div className="emoji-chip-grid" role="group" aria-label="Frequenza attività">
                    <button
                      type="button"
                      className={`emoji-choice-btn ${repeatEveryDay ? 'active' : ''}`}
                      disabled={!puoPianificare}
                      title={puoPianificare ? undefined : 'Solo con il permesso completo'}
                      onClick={() => setRepeatEveryDay(true)}
                    >
                      <IosEmoji symbol="🔁" /> Da fare tutti i giorni
                    </button>
                    <button
                      type="button"
                      className={`emoji-choice-btn ${!repeatEveryDay ? 'active' : ''}`}
                      onClick={() => setRepeatEveryDay(false)}
                    >
                      <IosEmoji symbol="📅" /> Solo per una data specifica
                    </button>
                  </div>
                </div>

                <div className="two-col-fields">
                  <label>
                    Descrizione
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
                            ? 'Es. Pranzo / Merenda'
                            : 'Es. Bagno assistito / Ritiro referti'
                      }
                    />
                  </label>
                  {repeatEveryDay ? (
                    <label>
                      Orario quotidiano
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

                <div className="three-col-fields">
                  <label>
                    Responsabile (chi controlla)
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
                    Assegna a (chi la fa)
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
                    Note / Dose <small>(facoltativo)</small>
                    <input
                      maxLength={240}
                      value={newForm.dosage_or_details}
                      onChange={(e) => setNewForm({ ...newForm, dosage_or_details: e.target.value })}
                      placeholder="Es. Dopo colazione con acqua"
                    />
                  </label>
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={() => setComposerMode('')}>
                    Annulla
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? 'Salvataggio…' : 'Salva attività'} <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            </section>
          )}

          {composerMode === 'meal' && (
            <section className="panel inline-composer" aria-label="Registra pasto o nota">
              <div className="inline-composer-head">
                <div>
                  <span className="eyebrow">DIARIO DI {formatItalianDate(selectedDate).toUpperCase()}</span>
                  <h2><IosEmoji symbol="🍽️" /> Registra cosa ha mangiato {activeRecipient?.nickname}</h2>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setComposerMode('')}>
                  <X size={16} /> Chiudi
                </button>
              </div>

              <form className="simple-form" onSubmit={submitMeal}>
                <div className="three-col-fields">
                  <label>
                    Pasto o bevanda
                    <input
                      autoFocus
                      required
                      maxLength={140}
                      value={mealForm.title}
                      onChange={(e) => setMealForm({ ...mealForm, title: e.target.value })}
                      placeholder="Es. Cena / Merenda / Colazione"
                    />
                  </label>
                  <label>
                    Orario
                    <input
                      type="time"
                      value={mealForm.scheduled_time}
                      onChange={(e) => setMealForm({ ...mealForm, scheduled_time: e.target.value })}
                    />
                  </label>
                  <label>
                    Svolta da <small>(se non sei tu)</small>
                    <input
                      list="circle-people-list"
                      maxLength={80}
                      value={mealForm.performed_by_name}
                      onChange={(e) => setMealForm({ ...mealForm, performed_by_name: e.target.value })}
                    />
                  </label>
                </div>

                <label>
                  Cosa ha mangiato e bevuto?
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={mealForm.notes}
                    onChange={(e) => setMealForm({ ...mealForm, notes: e.target.value })}
                    placeholder="Es. Pastina in brodo, zucchine lesse, 2 bicchieri d'acqua"
                  />
                </label>

                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={() => setComposerMode('')}>
                    Annulla
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? 'Salvataggio…' : 'Salva pasto'} <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Recipient bar & direct link to Storico + Recurring manager toggle */}
          <section className="panel register-toolbar" aria-label="Assistito e azioni registro">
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

            <div className="register-toolbar-right">
              <button
                type="button"
                className={`btn btn-sm ${showRoutinesManager ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setShowRoutinesManager((prev) => !prev)}
              >
                <Repeat size={15} /> Task di tutti i giorni ({recipientRoutines.filter((r) => r.is_active !== false).length})
              </button>
              <button type="button" className="btn btn-subtle btn-sm" onClick={() => navigate('history')}>
                <IosEmoji symbol="📊" /> Storico & Export medico <ArrowRight size={15} />
              </button>
            </div>
          </section>

          {/* Optional compact drawer for pausing/resuming daily recurring templates */}
          {showRoutinesManager && (
            <section className="panel task-panel register-panel routines-drawer" aria-label="Gestione task ricorrenti">
              <div className="task-panel-top">
                <div>
                  <span className="eyebrow">PIANIFICAZIONE RICORRENTE</span>
                  <h2><IosEmoji symbol="🔁" /> Task attive ogni giorno per {activeRecipient?.nickname}</h2>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowRoutinesManager(false)}>
                  Chiudi
                </button>
              </div>
              {recipientRoutines.length ? (
                <div className="register-list">
                  {recipientRoutines.map((routine) => (
                    <div key={routine.id} className={`register-row ${routine.is_active === false ? 'routine-paused' : ''}`}>
                      <div className="register-time-col">
                        <span className="register-time">
                          <Clock3 size={15} /> {routine.scheduled_time}
                        </span>
                        <span className="category-tag">
                          <IosEmoji symbol={categoryEmoji(routine.category)} /> {categoryLabel(routine.category)}
                        </span>
                      </div>
                      <div className="register-main-col">
                        <div className="register-title-line">
                          <strong>{routine.title}</strong>
                          <PriorityBadge priority={routine.priority} />
                        </div>
                        <div className="register-people-meta">
                          <span>Responsabile: <strong>{routine.responsible_name}</strong></span>
                          <span>Assegnata a: <strong>{routine.assigned_to_name}</strong></span>
                        </div>
                      </div>
                      <div className="register-actions-col">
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
                <p className="quiet">Nessuna task ricorrente impostata.</p>
              )}
            </section>
          )}

          {/* Main v5-style Registro list: date + filter chips + chronological timeline */}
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
                    Torna a oggi
                  </button>
                )}
              </div>

              <div className="day-progress-pills">
                <span className="status-chip status-done"><IosEmoji symbol="✅" /> Svolte: {dayStats.done}</span>
                <span className="status-chip status-missed"><IosEmoji symbol="❌" /> Non svolte: {dayStats.missed}</span>
                <span className="status-chip status-pending"><IosEmoji symbol="⏳" /> Da fare: {dayStats.pending}</span>
              </div>
            </div>

            {/* Clean v5 filter bar with emojis */}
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
                  <IosEmoji symbol={cat.emoji} /> {cat.label}
                </button>
              ))}
            </div>

            {visibleEntries.length ? (
              <div className="register-list">
                {visibleEntries.map((entry) => (
                  <article
                    key={entry.key}
                    className={`register-row status-${entry.status} priority-row-${entry.priority || 'normal'}`}
                  >
                    <div className="register-time-col">
                      <span className="register-time">
                        <Clock3 size={15} /> {entry.scheduled_time || '--:--'}
                      </span>
                      <span className="category-tag">
                        <IosEmoji symbol={categoryEmoji(entry.category)} /> {categoryLabel(entry.category)}
                      </span>
                    </div>

                    <div className="register-main-col">
                      <div className="register-title-line">
                        <strong>{entry.title}</strong>
                        <PriorityBadge priority={entry.priority} />
                        <span className={`status-chip status-${entry.status}`}>{LOG_STATUSES[entry.status]}</span>
                      </div>
                      {entry.dosage_or_details && <p className="register-details">{entry.dosage_or_details}</p>}
                      <div className="register-people-meta">
                        {entry.responsible_name && (
                          <span>
                            <strong>Responsabile:</strong> {entry.responsible_name}
                          </span>
                        )}
                        {entry.assigned_to_name && (
                          <span>
                            <strong>Assegnata a:</strong> {entry.assigned_to_name}
                          </span>
                        )}
                        {entry.status !== 'pending' && descriviFirma(entry) && (
                          <span className="completed-by-badge">
                            <UserCheck size={14} />{' '}
                            {entry.status === 'done' ? 'Svolta da' : 'Segnalata da'}{' '}
                            <strong>{descriviFirma(entry)}</strong>
                            {entry.completed_at ? ` alle ${formatTimeFromIso(entry.completed_at)}` : ''}
                          </span>
                        )}
                      </div>
                      {entry.notes && (
                        <div className="register-note-box">
                          <strong>Nota:</strong> {entry.notes}
                        </div>
                      )}

                      {activeCheckKey === entry.key && (
                        <form className="inline-check-panel" onSubmit={(e) => submitInlineCheck(e, entry)}>
                          <div className="inline-check-grid">
                            <label>
                              <><IosEmoji symbol="👤" /> Svolta da <small>(se non sei tu: la voce resta firmata col tuo account)</small></>
                              <input
                                list="circle-people-list"
                                maxLength={80}
                                value={checkForm.performed_by_name}
                                onChange={(e) => setCheckForm({ ...checkForm, performed_by_name: e.target.value })}
                              />
                            </label>
                            <label>
                              {entry.category === 'alimentazione'
                                ? <><IosEmoji symbol="🍽️" /> Cosa ha mangiato?</>
                                : checkForm.status === 'missed'
                                  ? <><IosEmoji symbol="📝" /> Motivo per il medico</>
                                  : <><IosEmoji symbol="📝" /> Note (facoltativo)</>}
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

                    {puoRegistrare && <div className="register-actions-col">
                      <button
                        type="button"
                        className={`btn btn-sm ${entry.status === 'done' ? 'btn-primary' : 'btn-subtle'}`}
                        onClick={() => startInlineCheck(entry, 'done')}
                      >
                        <Check size={16} /> Svolta
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${entry.status === 'missed' ? 'btn-danger' : 'btn-outline'}`}
                        onClick={() => startInlineCheck(entry, 'missed')}
                      >
                        <X size={16} /> Non svolta
                      </button>
                      {entry.status !== 'pending' && entry.entryType === 'routine' && (
                        <button
                          type="button"
                          className="icon-btn"
                          title="Riporta su Da fare"
                          aria-label={`Riporta ${entry.title} su Da fare`}
                          disabled={busy}
                          onClick={() => resetEntry(entry)}
                        >
                          <RotateCcw size={16} />
                        </button>
                      )}
                    </div>}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="Nessuna attività registrata per questa data"
                description="Premi «Registra attività» per aggiungere un farmaco, un pasto o un compito quotidiano."
                action={
                  <button type="button" className="btn btn-primary" disabled={!puoRegistrare} onClick={openNewComposer}>
                    <Plus size={16} /> Registra attività
                  </button>
                }
              />
            )}
          </section>

          {/* Scheduled one-off reminders integrated cleanly below */}
          {recipientOneOffTasks.length > 0 && (
            <section className="panel task-panel" aria-label="Promemoria in programma">
              <div className="task-panel-top">
                <div>
                  <span className="eyebrow">PROMEMORIA E COMMISSIONI</span>
                  <h2><IosEmoji symbol="📌" /> Altre attività in programma per {activeRecipient?.nickname}</h2>
                </div>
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

          <div className="privacy-line">
            <LockKeyhole size={17} />
            <span>In modalità demo i dati restano nella sessione corrente; in produzione sono salvati sul tuo profilo privato.</span>
          </div>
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
