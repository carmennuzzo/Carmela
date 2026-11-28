import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  FileSpreadsheet,
  FileText,
  LockKeyhole,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import CalendarSection from '../components/CalendarSection.jsx';
import {
  LOG_STATUSES,
  REGISTER_CATEGORIES,
  buildDayEntries,
  buildMedicalSummary,
  buildPrintableReportHtml,
  categoryLabel,
  exportMedicalCsv,
  exportMedicalJson,
  filterHistoryLogs,
  formatItalianDate,
  formatTimeFromIso,
  shiftIsoDate,
  todayIsoDate,
} from '../lib/dailyRegister.js';

const EMPTY_ROUTINE = {
  category: 'terapia',
  title: '',
  dosage_or_details: '',
  scheduled_time: '08:00',
  responsible_name: '',
  assigned_to_name: '',
};

const EMPTY_ADHOC = {
  category: 'alimentazione',
  title: '',
  scheduled_time: '12:30',
  completed_by_name: '',
  notes: '',
};

function CategoryIcon({ category }) {
  if (category === 'terapia') return <Pill size={16} />;
  if (category === 'alimentazione') return <Utensils size={16} />;
  return <ClipboardCheck size={16} />;
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printHtmlReport(html) {
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  frame.setAttribute('aria-hidden', 'true');
  document.body.appendChild(frame);

  const cleanup = () => {
    setTimeout(() => frame.remove(), 1500);
  };

  frame.onload = () => {
    try {
      const win = frame.contentWindow;
      if (!win) throw new Error('Anteprima di stampa non disponibile');
      win.focus();
      win.addEventListener('afterprint', cleanup, { once: true });
      win.print();
      setTimeout(cleanup, 60000);
    } catch {
      cleanup();
    }
  };
  frame.srcdoc = html;
}

export default function DailyRegisterPage({ navigate, initialTab = 'today' }) {
  const { user } = useAuth();
  const {
    recipients,
    routines,
    dailyLogs,
    calendarEvents,
    circlePeople,
    registerNotice,
    addRoutine,
    toggleRoutineActive,
    recordDailyEntry,
    addAdHocLog,
  } = useCareData();

  const today = todayIsoDate();
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [tab, setTab] = useState(initialTab);
  const [selectedDate, setSelectedDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [historyCategory, setHistoryCategory] = useState('all');
  const [fromDate, setFromDate] = useState(shiftIsoDate(today, -7));
  const [toDate, setToDate] = useState(today);

  const [routineModalOpen, setRoutineModalOpen] = useState(false);
  const [routineForm, setRoutineForm] = useState({
    ...EMPTY_ROUTINE,
    responsible_name: user?.name || '',
    assigned_to_name: user?.name || '',
  });

  const [adHocModalOpen, setAdHocModalOpen] = useState(false);
  const [adHocForm, setAdHocForm] = useState({
    ...EMPTY_ADHOC,
    completed_by_name: user?.name || '',
  });

  const [checkTarget, setCheckTarget] = useState(null);
  const [checkForm, setCheckForm] = useState({ status: 'done', completed_by_name: '', notes: '' });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const activeRecipient = useMemo(
    () => recipients.find((r) => r.id === selectedRecipientId) || recipients[0] || null,
    [recipients, selectedRecipientId]
  );

  const dayEntries = useMemo(() => {
    const all = buildDayEntries({
      routines,
      logs: dailyLogs,
      recipientId: activeRecipient?.id,
      date: selectedDate,
    });
    if (categoryFilter === 'all') return all;
    return all.filter((item) => item.category === categoryFilter);
  }, [routines, dailyLogs, activeRecipient?.id, selectedDate, categoryFilter]);

  const recipientRoutines = useMemo(
    () =>
      routines
        .filter((r) => r.recipient_id === activeRecipient?.id)
        .sort((a, b) => (a.scheduled_time || '').localeCompare(b.scheduled_time || '')),
    [routines, activeRecipient?.id]
  );

  const historyLogs = useMemo(
    () =>
      filterHistoryLogs({
        logs: dailyLogs,
        recipientId: activeRecipient?.id,
        category: historyCategory,
        fromDate,
        toDate,
      }),
    [dailyLogs, activeRecipient?.id, historyCategory, fromDate, toDate]
  );

  const medicalSummary = useMemo(
    () =>
      buildMedicalSummary({
        recipient: activeRecipient,
        routines,
        logs: dailyLogs,
        fromDate,
        toDate,
      }),
    [activeRecipient, routines, dailyLogs, fromDate, toDate]
  );

  const dayStats = useMemo(() => {
    const allToday = buildDayEntries({
      routines,
      logs: dailyLogs,
      recipientId: activeRecipient?.id,
      date: selectedDate,
    });
    return {
      total: allToday.length,
      done: allToday.filter((i) => i.status === 'done').length,
      missed: allToday.filter((i) => i.status === 'missed').length,
      pending: allToday.filter((i) => i.status === 'pending').length,
    };
  }, [routines, dailyLogs, activeRecipient?.id, selectedDate]);

  function openCheckModal(entry, initialStatus) {
    setError('');
    setFeedback('');
    setCheckTarget(entry);
    setCheckForm({
      status: initialStatus,
      completed_by_name: entry.completed_by_name || entry.assigned_to_name || user?.name || '',
      notes: entry.notes || '',
    });
  }

  async function submitCheck(event) {
    event.preventDefault();
    if (!checkTarget) return;
    setBusy(true);
    setError('');
    try {
      await recordDailyEntry({
        entry: checkTarget,
        status: checkForm.status,
        completed_by_name: checkForm.completed_by_name,
        notes: checkForm.notes,
      });
      setCheckTarget(null);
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
        completed_by_name: '',
        notes: entry.notes || '',
      });
      setFeedback('Attività riportata su "Da fare".');
    } catch (err) {
      setError(err.message || 'Operazione non riuscita.');
    } finally {
      setBusy(false);
    }
  }

  async function submitRoutine(event) {
    event.preventDefault();
    if (!activeRecipient) return;
    setBusy(true);
    setError('');
    try {
      await addRoutine({
        ...routineForm,
        recipient_id: activeRecipient.id,
      });
      setRoutineModalOpen(false);
      setRoutineForm({
        ...EMPTY_ROUTINE,
        responsible_name: user?.name || '',
        assigned_to_name: user?.name || '',
      });
      setFeedback('Task quotidiana aggiunta al piano di tutti i giorni.');
    } catch (err) {
      setError(err.message || 'Impossibile salvare la task quotidiana.');
    } finally {
      setBusy(false);
    }
  }

  async function submitAdHoc(event) {
    event.preventDefault();
    if (!activeRecipient) return;
    setBusy(true);
    setError('');
    try {
      await addAdHocLog({
        recipient_id: activeRecipient.id,
        log_date: selectedDate,
        category: adHocForm.category,
        title: adHocForm.title,
        scheduled_time: adHocForm.scheduled_time,
        responsible_name: user?.name || adHocForm.completed_by_name,
        assigned_to_name: adHocForm.completed_by_name,
        status: 'done',
        completed_by_name: adHocForm.completed_by_name,
        notes: adHocForm.notes,
      });
      setAdHocModalOpen(false);
      setAdHocForm({
        ...EMPTY_ADHOC,
        completed_by_name: user?.name || '',
      });
      setFeedback('Voce registrata nello storico del giorno.');
    } catch (err) {
      setError(err.message || 'Impossibile registrare la voce.');
    } finally {
      setBusy(false);
    }
  }

  function handleExportPdf() {
    const html = buildPrintableReportHtml(medicalSummary);
    printHtmlReport(html);
    setFeedback('Finestra di stampa aperta: scegli "Salva come PDF" per consegnare il riepilogo al medico.');
  }

  function handleExportCsv() {
    const slug = (activeRecipient?.nickname || 'assistito').toLowerCase().replace(/[^a-z0-9]+/gi, '-');
    const csv = exportMedicalCsv(medicalSummary);
    downloadTextFile(`carmela-storico-${slug}-${fromDate}_${toDate}.csv`, csv, 'text/csv;charset=utf-8;');
    setFeedback('File CSV scaricato.');
  }

  function handleExportJson() {
    const slug = (activeRecipient?.nickname || 'assistito').toLowerCase().replace(/[^a-z0-9]+/gi, '-');
    const json = exportMedicalJson(medicalSummary);
    downloadTextFile(`carmela-storico-${slug}-${fromDate}_${toDate}.json`, json, 'application/json;charset=utf-8;');
    setFeedback('File JSON scaricato.');
  }

  return (
    <div className="screen-enter">
      <PageHeader
        eyebrow="GESTIONE QUOTIDIANA"
        title="Registro quotidiano"
        description="Task ricorrenti di ogni giorno, chi ne è responsabile, chi le svolge e storico esportabile solo per il medico."
        action={
          <div className="register-header-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={!activeRecipient}
              onClick={() => {
                setError('');
                setAdHocModalOpen(true);
              }}
            >
              <Utensils size={16} /> Registra pasto / nota
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!activeRecipient}
              onClick={() => {
                setError('');
                setRoutineModalOpen(true);
              }}
            >
              <Plus size={17} /> Task quotidiana
            </button>
          </div>
        }
      />

      {!recipients.length ? (
        <div className="panel">
          <EmptyState
            icon={ClipboardCheck}
            title="Aggiungi prima un assistito"
            description="Per organizzare le task di ogni giorno, i farmaci e i pasti crea prima il profilo della persona che assisti."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('recipients')}>
                Vai agli assistiti <ArrowRight size={16} />
              </button>
            }
          />
        </div>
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

          <section className="panel register-toolbar" aria-label="Selezione assistito e vista">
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

            <div className="segmented" role="tablist" aria-label="Sezioni del registro">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'today'}
                className={tab === 'today' ? 'selected' : ''}
                onClick={() => setTab('today')}
              >
                Registro del giorno <span>{dayStats.pending}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'routines'}
                className={tab === 'routines' ? 'selected' : ''}
                onClick={() => setTab('routines')}
              >
                Piano tutti i giorni <span>{recipientRoutines.filter((r) => r.is_active !== false).length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'calendar'}
                className={tab === 'calendar' ? 'selected' : ''}
                onClick={() => setTab('calendar')}
              >
                Calendario <span>{calendarEvents.filter((ev) => ev.recipient_id === activeRecipient?.id).length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'history'}
                className={tab === 'history' ? 'selected' : ''}
                onClick={() => setTab('history')}
              >
                Storico ed Export <span>{historyLogs.length}</span>
              </button>
            </div>
          </section>

          {tab === 'today' && (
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
                  <span className="status-chip status-done">Svolte: {dayStats.done}</span>
                  <span className="status-chip status-missed">Non svolte: {dayStats.missed}</span>
                  <span className="status-chip status-pending">Da fare: {dayStats.pending}</span>
                </div>
              </div>

              <div className="category-filter-row" role="group" aria-label="Filtra per tipo di attività">
                <button
                  type="button"
                  className={`filter-chip ${categoryFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setCategoryFilter('all')}
                >
                  Tutte
                </button>
                {REGISTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`filter-chip ${categoryFilter === cat.id ? 'active' : ''}`}
                    onClick={() => setCategoryFilter(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {dayEntries.length ? (
                <div className="register-list">
                  {dayEntries.map((entry) => (
                    <article key={entry.key} className={`register-row status-${entry.status}`}>
                      <div className="register-time-col">
                        <span className="register-time">
                          <Clock3 size={15} /> {entry.scheduled_time || '--:--'}
                        </span>
                        <span className="category-tag">
                          <CategoryIcon category={entry.category} /> {categoryLabel(entry.category)}
                        </span>
                      </div>

                      <div className="register-main-col">
                        <div className="register-title-line">
                          <strong>{entry.title}</strong>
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
                          {entry.status !== 'pending' && entry.completed_by_name && (
                            <span className="completed-by-badge">
                              <UserCheck size={14} />{' '}
                              {entry.status === 'done' ? 'Svolta da' : 'Segnalata da'}{' '}
                              <strong>{entry.completed_by_name}</strong>
                              {entry.completed_at ? ` alle ${formatTimeFromIso(entry.completed_at)}` : ''}
                            </span>
                          )}
                        </div>
                        {entry.notes && (
                          <div className="register-note-box">
                            <strong>Nota:</strong> {entry.notes}
                          </div>
                        )}
                      </div>

                      <div className="register-actions-col">
                        <button
                          type="button"
                          className={`btn btn-sm ${entry.status === 'done' ? 'btn-primary' : 'btn-subtle'}`}
                          onClick={() => openCheckModal(entry, 'done')}
                        >
                          <Check size={16} /> Svolta
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${entry.status === 'missed' ? 'btn-danger' : 'btn-outline'}`}
                          onClick={() => openCheckModal(entry, 'missed')}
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
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardCheck}
                  title="Nessuna attività prevista"
                  description="Aggiungi una task quotidiana ricorrente (es. medicina alle 08:00 o pasto) oppure registra una nota per oggi."
                  action={
                    <button type="button" className="btn btn-primary" onClick={() => setRoutineModalOpen(true)}>
                      Aggiungi task quotidiana <Plus size={16} />
                    </button>
                  }
                />
              )}
            </section>
          )}

          {tab === 'routines' && (
            <section className="panel task-panel register-panel">
              <div className="task-panel-top">
                <div>
                  <span className="eyebrow">PIANIFICAZIONE GIORNALIERA</span>
                  <h2>Task da fare tutti i giorni per {activeRecipient?.nickname}</h2>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setRoutineModalOpen(true)}>
                  <Plus size={16} /> Nuova task ricorrente
                </button>
              </div>

              {recipientRoutines.length ? (
                <div className="register-list">
                  {recipientRoutines.map((routine) => (
                    <article
                      key={routine.id}
                      className={`register-row ${routine.is_active === false ? 'routine-paused' : ''}`}
                    >
                      <div className="register-time-col">
                        <span className="register-time">
                          <Clock3 size={15} /> {routine.scheduled_time}
                        </span>
                        <span className="category-tag">
                          <CategoryIcon category={routine.category} /> {categoryLabel(routine.category)}
                        </span>
                      </div>
                      <div className="register-main-col">
                        <div className="register-title-line">
                          <strong>{routine.title}</strong>
                          <span className={`status-chip ${routine.is_active === false ? 'status-pending' : 'status-done'}`}>
                            {routine.is_active === false ? 'In pausa' : 'Attiva ogni giorno'}
                          </span>
                        </div>
                        {routine.dosage_or_details && <p className="register-details">{routine.dosage_or_details}</p>}
                        <div className="register-people-meta">
                          <span>
                            <strong>Responsabile:</strong> {routine.responsible_name}
                          </span>
                          <span>
                            <strong>Assegnata a:</strong> {routine.assigned_to_name}
                          </span>
                        </div>
                      </div>
                      <div className="register-actions-col">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => toggleRoutineActive(routine)}
                        >
                          {routine.is_active === false ? 'Riattiva' : 'Metti in pausa'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Pill}
                  title="Nessuna task quotidiana impostata"
                  description="Imposta una sola volta farmaci, pasti e attività di ogni giorno con orario, responsabile e assegnatario."
                  action={
                    <button type="button" className="btn btn-primary" onClick={() => setRoutineModalOpen(true)}>
                      Crea prima task quotidiana <Plus size={16} />
                    </button>
                  }
                />
              )}
            </section>
          )}

          {tab === 'calendar' && <CalendarSection activeRecipient={activeRecipient} />}

          {tab === 'history' && (
            <div className="history-stack">
              <section className="panel export-doctor-card" aria-label="Esportazione dati per il medico">
                <div className="export-doctor-copy">
                  <span className="eyebrow">SOLO ESPORTAZIONE · PRIVACY GARANTITA</span>
                  <h2>Esporta i dati per il medico</h2>
                  <p>
                    Carmela non condivide mai direttamente questi dati con medici o esterni: puoi soltanto esportarli e
                    consegnarli tu durante la visita.
                  </p>
                  <div className="export-summary-pills">
                    <span>Farmaci svolti: <strong>{medicalSummary.adherence.done}/{medicalSummary.adherence.total}</strong></span>
                    <span>Non svolti: <strong>{medicalSummary.adherence.missed}</strong></span>
                    <span>Pasti registrati: <strong>{medicalSummary.nutritionLogs.length}</strong></span>
                  </div>
                </div>
                <div className="export-doctor-actions">
                  <button type="button" className="btn btn-primary" onClick={handleExportPdf}>
                    <Printer size={17} /> Stampa / Salva PDF
                  </button>
                  <button type="button" className="btn btn-outline" onClick={handleExportCsv}>
                    <FileSpreadsheet size={17} /> Esporta CSV (Excel)
                  </button>
                  <button type="button" className="btn btn-subtle" onClick={handleExportJson}>
                    <Download size={17} /> Esporta JSON
                  </button>
                </div>
              </section>

              <section className="panel task-panel register-panel">
                <div className="history-filters">
                  <label>
                    Dal
                    <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                  </label>
                  <label>
                    Al
                    <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                  </label>
                  <label>
                    Categoria
                    <select value={historyCategory} onChange={(e) => setHistoryCategory(e.target.value)}>
                      <option value="all">Tutte le categorie</option>
                      {REGISTER_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="history-quick-ranges">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setFromDate(shiftIsoDate(today, -7));
                        setToDate(today);
                      }}
                    >
                      Ultimi 7 giorni
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setFromDate(shiftIsoDate(today, -30));
                        setToDate(today);
                      }}
                    >
                      Ultimi 30 giorni
                    </button>
                  </div>
                </div>

                {historyLogs.length ? (
                  <div className="history-table-wrap">
                    <table className="history-table">
                      <thead>
                        <tr>
                          <th>Data</th>
                          <th>Ora</th>
                          <th>Tipo</th>
                          <th>Attività / Farmaco / Pasto</th>
                          <th>Esito</th>
                          <th>Svolta da</th>
                          <th>Responsabile / Assegnata</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyLogs.map((log) => (
                          <tr key={log.id}>
                            <td>{formatItalianDate(log.log_date)}</td>
                            <td>{log.scheduled_time || '—'}</td>
                            <td>{categoryLabel(log.category)}</td>
                            <td>
                              <strong>{log.title}</strong>
                              {log.notes && <div className="table-note">{log.notes}</div>}
                            </td>
                            <td>
                              <span className={`status-chip status-${log.status}`}>{LOG_STATUSES[log.status]}</span>
                            </td>
                            <td>
                              {log.completed_by_name || '—'}
                              {log.completed_at ? ` (${formatTimeFromIso(log.completed_at)})` : ''}
                            </td>
                            <td>
                              <div>Resp: {log.responsible_name || '—'}</div>
                              {log.assigned_to_name && <small>Ass: {log.assigned_to_name}</small>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    icon={FileText}
                    title="Nessun dato nello storico selezionato"
                    description="Prova ad ampliare l'intervallo di date o registra le attività nella scheda Registro del giorno."
                  />
                )}
              </section>
            </div>
          )}

          <div className="privacy-line">
            <LockKeyhole size={17} />
            <span>
              In modalità demo i dati restano solo nella sessione corrente del browser. L’esportazione per il medico
              avviene in locale sul tuo dispositivo.
            </span>
          </div>
        </>
      )}

      <datalist id="circle-people-list">
        {circlePeople.map((person) => (
          <option key={person} value={person} />
        ))}
      </datalist>

      {routineModalOpen && (
        <Modal
          title="Nuova task quotidiana"
          subtitle={`Verrà proposta ogni giorno per ${activeRecipient?.nickname || 'l’assistito'}.`}
          onClose={() => setRoutineModalOpen(false)}
        >
          <form className="simple-form" onSubmit={submitRoutine}>
            <label>
              Categoria
              <select
                value={routineForm.category}
                onChange={(e) => setRoutineForm({ ...routineForm, category: e.target.value })}
              >
                {REGISTER_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cosa fare ogni giorno?
              <input
                required
                maxLength={140}
                value={routineForm.title}
                onChange={(e) => setRoutineForm({ ...routineForm, title: e.target.value })}
                placeholder="Es. Medicina X — 1 compressa / Pranzo"
              />
            </label>
            <label>
              Dose o indicazioni <small>(facoltativo)</small>
              <input
                maxLength={240}
                value={routineForm.dosage_or_details}
                onChange={(e) => setRoutineForm({ ...routineForm, dosage_or_details: e.target.value })}
                placeholder="Es. Dopo colazione con acqua / Dieta leggera"
              />
            </label>
            <label>
              Orario previsto
              <input
                type="time"
                required
                value={routineForm.scheduled_time}
                onChange={(e) => setRoutineForm({ ...routineForm, scheduled_time: e.target.value })}
              />
            </label>
            <label>
              Responsabile (chi supervisiona)
              <input
                required
                list="circle-people-list"
                maxLength={80}
                value={routineForm.responsible_name}
                onChange={(e) => setRoutineForm({ ...routineForm, responsible_name: e.target.value })}
                placeholder="Es. Maria (Caregiver)"
              />
            </label>
            <label>
              Assegnata a (chi deve eseguirla)
              <input
                required
                list="circle-people-list"
                maxLength={80}
                value={routineForm.assigned_to_name}
                onChange={(e) => setRoutineForm({ ...routineForm, assigned_to_name: e.target.value })}
                placeholder="Es. Marco (Figlio)"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setRoutineModalOpen(false)}>
                Annulla
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Salvataggio…' : 'Salva task quotidiana'} <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}

      {adHocModalOpen && (
        <Modal
          title="Registra pasto o nota del giorno"
          subtitle={`Voce singola per ${formatItalianDate(selectedDate)} (${activeRecipient?.nickname}).`}
          onClose={() => setAdHocModalOpen(false)}
        >
          <form className="simple-form" onSubmit={submitAdHoc}>
            <label>
              Categoria
              <select
                value={adHocForm.category}
                onChange={(e) => setAdHocForm({ ...adHocForm, category: e.target.value })}
              >
                {REGISTER_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cosa è stato fatto o mangiato?
              <input
                required
                maxLength={140}
                value={adHocForm.title}
                onChange={(e) => setAdHocForm({ ...adHocForm, title: e.target.value })}
                placeholder="Es. Merenda / Cena / Controllo pressione"
              />
            </label>
            <label>
              Orario
              <input
                type="time"
                value={adHocForm.scheduled_time}
                onChange={(e) => setAdHocForm({ ...adHocForm, scheduled_time: e.target.value })}
              />
            </label>
            <label>
              Registrata / svolta da
              <input
                required
                list="circle-people-list"
                maxLength={80}
                value={adHocForm.completed_by_name}
                onChange={(e) => setAdHocForm({ ...adHocForm, completed_by_name: e.target.value })}
                placeholder="Nome di chi ha seguito il pasto o attività"
              />
            </label>
            <label>
              Dettagli (es. alimenti, quantità, osservazioni)
              <textarea
                rows={3}
                maxLength={500}
                value={adHocForm.notes}
                onChange={(e) => setAdHocForm({ ...adHocForm, notes: e.target.value })}
                placeholder="Es. Minestrina, pesce al vapore, 2 bicchieri d'acqua"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setAdHocModalOpen(false)}>
                Annulla
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Salvataggio…' : 'Salva nello storico'} <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}

      {checkTarget && (
        <Modal
          title={checkForm.status === 'done' ? 'Conferma attività svolta' : 'Segnala attività non svolta'}
          subtitle={`${checkTarget.title} · ${formatItalianDate(checkTarget.log_date)} (${checkTarget.scheduled_time || 'orario libero'})`}
          onClose={() => setCheckTarget(null)}
        >
          <form className="simple-form" onSubmit={submitCheck}>
            <div className="segmented modal-status-switch" role="group" aria-label="Esito attività">
              <button
                type="button"
                className={checkForm.status === 'done' ? 'selected' : ''}
                onClick={() => setCheckForm({ ...checkForm, status: 'done' })}
              >
                <Check size={15} /> Svolta
              </button>
              <button
                type="button"
                className={checkForm.status === 'missed' ? 'selected' : ''}
                onClick={() => setCheckForm({ ...checkForm, status: 'missed' })}
              >
                <X size={15} /> Non svolta
              </button>
            </div>

            <label>
              {checkForm.status === 'done' ? 'Chi l’ha svolta effettivamente?' : 'Chi ha registrato che non è stata svolta?'}
              <input
                required
                list="circle-people-list"
                maxLength={80}
                value={checkForm.completed_by_name}
                onChange={(e) => setCheckForm({ ...checkForm, completed_by_name: e.target.value })}
                placeholder="Seleziona o scrivi il nome"
              />
            </label>

            <label>
              {checkTarget.category === 'alimentazione'
                ? 'Cosa ha mangiato e bevuto?'
                : checkForm.status === 'missed'
                  ? 'Motivo / osservazioni per il medico'
                  : 'Note (dose, reazioni, dettagli)'}
              <textarea
                rows={3}
                maxLength={500}
                value={checkForm.notes}
                onChange={(e) => setCheckForm({ ...checkForm, notes: e.target.value })}
                placeholder={
                  checkTarget.category === 'alimentazione'
                    ? 'Es. Pasta in bianco, zucchine lesse, 2 bicchieri d’acqua'
                    : checkForm.status === 'missed'
                      ? 'Es. Rifiuto del farmaco / nausea'
                      : 'Es. Assunta regolarmente'
                }
              />
            </label>

            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setCheckTarget(null)}>
                Annulla
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Salvataggio…' : 'Conferma nel registro'} <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
