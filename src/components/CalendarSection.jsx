import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  ExternalLink,
  MapPin,
  Plus,
  Smartphone,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import {
  CALENDAR_EVENT_TYPES,
  buildMonthGrid,
  collectCalendarItems,
  eventTypeEmoji,
  eventTypeLabel,
  monthTitle,
} from '../lib/calendar.js';
import { buildGoogleCalendarUrl, buildIcsContent } from '../lib/calendarSync.js';
import { PRIORITY_LEVELS, formatItalianDate, priorityMeta, todayIsoDate } from '../lib/dailyRegister.js';
import IosEmoji from './ui/IosEmoji.jsx';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

function downloadIcsFile(filename, content) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CalendarSection({ activeRecipient }) {
  const { user } = useAuth();
  const {
    tasks,
    routines,
    calendarEvents,
    circlePeople,
    addCalendarEvent,
    toggleCalendarEventDone,
    toggleTask,
  } = useCareData();

  const today = todayIsoDate();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState(today);

  // Filters: default keeps calendar clean (visits, deadlines & one-off tasks) without cluttering with daily routines.
  const [typeFilter, setTypeFilter] = useState('all');
  const [includeTherapies, setIncludeTherapies] = useState(false);
  const [includeAllRoutines, setIncludeAllRoutines] = useState(false);

  // Inline creation card (never darkens background)
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState({
    event_type: 'visita',
    priority: 'normal',
    title: '',
    event_date: today,
    event_time: '10:00',
    location: '',
    responsible_name: user?.name || '',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const gridCells = useMemo(() => buildMonthGrid(year, monthIndex), [year, monthIndex]);

  const itemsByDate = useMemo(
    () =>
      collectCalendarItems({
        year,
        monthIndex,
        recipientId: activeRecipient?.id,
        calendarEvents,
        tasks,
        routines,
        typeFilter,
        includeTherapies,
        includeAllRoutines,
      }),
    [year, monthIndex, activeRecipient?.id, calendarEvents, tasks, routines, typeFilter, includeTherapies, includeAllRoutines]
  );

  const selectedDayItems = itemsByDate.get(selectedDay) || [];

  const recipientEvents = useMemo(
    () => (activeRecipient ? calendarEvents.filter((ev) => ev.recipient_id === activeRecipient.id) : []),
    [calendarEvents, activeRecipient]
  );

  const recipientTherapies = useMemo(
    () => (activeRecipient ? routines.filter((r) => r.recipient_id === activeRecipient.id && r.category === 'terapia' && r.is_active !== false) : []),
    [routines, activeRecipient]
  );

  const upcomingAppointments = useMemo(() => {
    if (!activeRecipient) return [];
    return recipientEvents
      .filter((ev) => !ev.done && ev.event_date >= today)
      .sort((a, b) => `${a.event_date} ${a.event_time}`.localeCompare(`${b.event_date} ${b.event_time}`))
      .slice(0, 6);
  }, [recipientEvents, activeRecipient, today]);

  function stepMonth(delta) {
    const next = new Date(year, monthIndex + delta, 1);
    setYear(next.getFullYear());
    setMonthIndex(next.getMonth());
  }

  function jumpToToday() {
    const t = new Date();
    setYear(t.getFullYear());
    setMonthIndex(t.getMonth());
    setSelectedDay(todayIsoDate(t));
  }

  function openNewEventComposer(dateOverride) {
    setError('');
    setFeedback('');
    setForm({
      event_type: 'visita',
      priority: 'normal',
      title: '',
      event_date: dateOverride || selectedDay || today,
      event_time: '10:00',
      location: '',
      responsible_name: user?.name || '',
      notes: '',
    });
    setComposerOpen(true);
  }

  async function submitEvent(event) {
    event.preventDefault();
    if (!activeRecipient) return;
    setBusy(true);
    setError('');
    try {
      const created = await addCalendarEvent({
        ...form,
        recipient_id: activeRecipient.id,
      });
      if (created?.event_date) {
        const [y, m] = created.event_date.split('-').map(Number);
        setYear(y);
        setMonthIndex(m - 1);
        setSelectedDay(created.event_date);
      }
      setComposerOpen(false);
      setFeedback('Appuntamento aggiunto al calendario!');
    } catch (err) {
      setError(err.message || 'Impossibile salvare l’evento.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleItemDone(item) {
    setError('');
    try {
      if (item.source === 'calendar') {
        await toggleCalendarEventDone(item.raw);
      } else if (item.source === 'task') {
        await toggleTask(item.raw);
      }
    } catch (err) {
      setError(err.message || 'Impossibile aggiornare lo stato.');
    }
  }

  function handleSyncPlatform(platform) {
    const slug = (activeRecipient?.nickname || 'assistito').toLowerCase().replace(/[^a-z0-9]+/gi, '-');
    const ics = buildIcsContent(recipientEvents, {
      calendarName: `Carmela — ${activeRecipient?.nickname || 'Assistito'}`,
      routines: includeTherapies ? recipientTherapies : [],
    });
    downloadIcsFile(`carmela-calendario-${slug}.ics`, ics);

    if (platform === 'apple') {
      setFeedback('📲 File .ics scaricato! Aprilo su iPhone, iPad o Mac per aggiungere tutti gli appuntamenti in Calendario Apple.');
    } else if (platform === 'android') {
      setFeedback('🤖 File .ics scaricato! Tocca il file dal telefono Android per importarlo in Google Calendar o Samsung Calendar.');
    } else {
      window.open('https://calendar.google.com/calendar/u/0/r/settings/export', '_blank', 'noopener,noreferrer');
      setFeedback('📅 File .ics scaricato e pagina Importa di Google Calendar aperta: seleziona il file per importare tutto.');
    }
  }

  function handleDownloadSingleIcs(item, dateStr) {
    const ics = buildIcsContent([
      {
        id: item.id,
        event_type: item.event_type,
        title: item.title,
        event_date: dateStr,
        event_time: item.time,
        location: item.location,
        responsible_name: item.responsible_name,
        notes: item.notes,
      },
    ]);
    downloadIcsFile(`carmela-evento-${dateStr}.ics`, ics);
    setFeedback('Evento .ics scaricato per Apple / Android.');
  }

  return (
    <div className="calendar-section-wrap">
      {feedback && <div className="form-success" role="status">{feedback}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}

      {/* RF-18: External Calendar Sync Banner (Google Calendar, Apple, Android) */}
      <section className="panel sync-calendar-banner" aria-label="Collega al calendario del telefono o Google">
        <div className="sync-banner-copy">
          <span className="eyebrow">RF-18 · SINCRONIZZAZIONE ESTERNA</span>
          <h2><IosEmoji symbol="📲" /> Collega il calendario al telefono o a Google</h2>
          <p>
            Esporta visite, scadenze{includeTherapies ? ' e terapie' : ''} con un clic su{' '}
            <strong>Google Calendar</strong>, <strong>Apple (iPhone/Mac)</strong> o <strong>Android</strong>.
          </p>
        </div>
        <div className="sync-banner-buttons">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSyncPlatform('google')}>
            <IosEmoji symbol="📅" /> Google Calendar <ExternalLink size={14} />
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleSyncPlatform('apple')}>
            <IosEmoji symbol="🍎" /> Apple (iPhone / Mac) <Download size={14} />
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleSyncPlatform('android')}>
            <IosEmoji symbol="🤖" /> Android <Smartphone size={14} />
          </button>
        </div>
      </section>

      {/* Inline bright composer — no dark modal */}
      {composerOpen && (
        <section className="panel inline-composer" aria-label="Nuova visita o scadenza">
          <div className="inline-composer-head">
            <div>
              <span className="eyebrow">AGGIUNGI IN CALENDARIO</span>
              <h2><IosEmoji symbol="📅" /> Nuovo appuntamento per {activeRecipient?.nickname}</h2>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setComposerOpen(false)}>
              <X size={16} /> Chiudi
            </button>
          </div>

          <form className="simple-form" onSubmit={submitEvent}>
            <div className="choice-block">
              <span className="choice-label">Che tipo di appuntamento è?</span>
              <div className="emoji-chip-grid">
                {CALENDAR_EVENT_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`emoji-choice-btn ${form.event_type === t.id ? 'active' : ''}`}
                    onClick={() => setForm({ ...form, event_type: t.id })}
                  >
                    <IosEmoji symbol={t.emoji} /> {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="choice-block">
              <span className="choice-label">Quanto è urgente?</span>
              <div className="emoji-chip-grid">
                {PRIORITY_LEVELS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`emoji-choice-btn priority-opt-${p.id} ${form.priority === p.id ? 'active' : ''}`}
                    onClick={() => setForm({ ...form, priority: p.id })}
                  >
                    <IosEmoji symbol={p.emoji} /> {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="three-col-fields">
              <label>
                Titolo visita o scadenza
                <input
                  autoFocus
                  required
                  maxLength={140}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Es. Visita cardiologica / Rinnovo 104"
                />
              </label>
              <label>
                Data
                <input
                  type="date"
                  required
                  value={form.event_date}
                  onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                />
              </label>
              <label>
                Orario
                <input
                  type="time"
                  value={form.event_time}
                  onChange={(e) => setForm({ ...form, event_time: e.target.value })}
                />
              </label>
            </div>

            <div className="three-col-fields">
              <label>
                Luogo <small>(facoltativo)</small>
                <input
                  maxLength={140}
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Es. Ospedale / Patronato"
                />
              </label>
              <label>
                Responsabile (chi accompagna)
                <input
                  list="cal-circle-people"
                  maxLength={80}
                  value={form.responsible_name}
                  onChange={(e) => setForm({ ...form, responsible_name: e.target.value })}
                />
              </label>
              <label>
                Note <small>(facoltativo)</small>
                <input
                  maxLength={400}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Es. Portare referti o stampa PDF"
                />
              </label>
            </div>

            <datalist id="cal-circle-people">
              {circlePeople.map((person) => (
                <option key={person} value={person} />
              ))}
            </datalist>

            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setComposerOpen(false)}>
                Annulla
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Salvataggio…' : 'Salva in calendario'} <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Easy-to-scan upcoming appointments strip with direct Add to Google Calendar */}
      <section className="panel upcoming-strip" aria-label="Prossimi appuntamenti">
        <div className="upcoming-strip-head">
          <div>
            <span className="eyebrow">A COLPO D’OCCHIO</span>
            <h2><IosEmoji symbol="📌" /> Prossimi appuntamenti importanti</h2>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!activeRecipient}
            onClick={() => openNewEventComposer(selectedDay)}
          >
            <Plus size={17} /> Aggiungi evento
          </button>
        </div>

        {upcomingAppointments.length ? (
          <div className="upcoming-cards-row">
            {upcomingAppointments.map((ev) => {
              const pInfo = priorityMeta(ev.priority);
              const googleUrl = buildGoogleCalendarUrl(ev);
              return (
                <article
                  key={ev.id}
                  className={`upcoming-card priority-row-${ev.priority || 'normal'}`}
                >
                  <button
                    type="button"
                    className="upcoming-card-body"
                    onClick={() => setSelectedDay(ev.event_date)}
                  >
                    <div className="upcoming-card-top">
                      <span>
                        <IosEmoji symbol={eventTypeEmoji(ev.event_type)} /> {eventTypeLabel(ev.event_type)}
                      </span>
                      {ev.priority && ev.priority !== 'normal' && (
                        <span className={`priority-badge priority-${ev.priority}`}>
                          <IosEmoji symbol={pInfo.emoji} /> {pInfo.label}
                        </span>
                      )}
                    </div>
                    <strong>{ev.title}</strong>
                    <small>
                      <IosEmoji symbol="📅" /> {formatItalianDate(ev.event_date)}
                      {ev.event_time ? <> · <IosEmoji symbol="🕒" /> {ev.event_time}</> : ''}
                    </small>
                  </button>
                  <div className="upcoming-card-sync">
                    <a
                      href={googleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-subtle btn-sm"
                    >
                      <IosEmoji symbol="📅" /> + Google
                    </a>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        handleDownloadSingleIcs(
                          { ...ev, time: ev.event_time },
                          ev.event_date
                        )
                      }
                    >
                      <IosEmoji symbol="📲" /> .ics
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="quiet">Nessuna visita o scadenza imminente. Premi «Aggiungi evento» per aggiungerla.</p>
        )}
      </section>

      <section className="panel task-panel register-panel">
        <div className="calendar-topbar">
          <div className="calendar-month-nav">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="Mese precedente"
              onClick={() => stepMonth(-1)}
            >
              <ChevronLeft size={16} />
            </button>
            <h2 className="calendar-month-title">{monthTitle(year, monthIndex)}</h2>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="Mese successivo"
              onClick={() => stepMonth(1)}
            >
              <ChevronRight size={16} />
            </button>
            <button type="button" className="btn btn-subtle btn-sm" onClick={jumpToToday}>
              Oggi
            </button>
          </div>

          <div className="calendar-legend" aria-label="Legenda colori">
            <span className="cal-badge cal-type-visita"><IosEmoji symbol="🩺" /> Visite</span>
            <span className="cal-badge cal-type-scadenza"><IosEmoji symbol="⏰" /> Scadenze</span>
            <span className="cal-badge cal-type-task"><IosEmoji symbol="📌" /> Impegni</span>
            {includeTherapies && <span className="cal-badge cal-type-terapia"><IosEmoji symbol="💊" /> Terapie</span>}
          </div>
        </div>

        <div className="calendar-controls">
          <div className="category-filter-row" role="group" aria-label="Filtra eventi del calendario">
            <button
              type="button"
              className={`filter-chip ${typeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTypeFilter('all')}
            >
              Tutti gli appuntamenti
            </button>
            {CALENDAR_EVENT_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`filter-chip ${typeFilter === t.id ? 'active' : ''}`}
                onClick={() => setTypeFilter(t.id)}
              >
                <IosEmoji symbol={t.emoji} /> {t.label}
              </button>
            ))}
          </div>

          <div className="calendar-toggles">
            <label className="calendar-toggle-label">
              <input
                type="checkbox"
                checked={includeTherapies}
                onChange={(e) => {
                  setIncludeTherapies(e.target.checked);
                  if (!e.target.checked) setIncludeAllRoutines(false);
                }}
              />
              <span><IosEmoji symbol="💊" /> Mostra terapie quotidiane</span>
            </label>
            <label className="calendar-toggle-label">
              <input
                type="checkbox"
                checked={includeAllRoutines}
                onChange={(e) => {
                  setIncludeAllRoutines(e.target.checked);
                  if (e.target.checked) setIncludeTherapies(true);
                }}
              />
              <span><IosEmoji symbol="🔁" /> Includi tutte le task del registro</span>
            </label>
          </div>
        </div>

        <div className="calendar-layout">
          <div>
            <div className="calendar-weekdays" aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <div key={day} className="calendar-weekday">
                  {day}
                </div>
              ))}
            </div>
            <div className="calendar-grid" role="grid" aria-label={`Calendario di ${monthTitle(year, monthIndex)}`}>
              {gridCells.map((cell) => {
                const items = itemsByDate.get(cell.isoDate) || [];
                const isSelected = cell.isoDate === selectedDay;
                const isToday = cell.isoDate === today;
                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    onClick={() => setSelectedDay(cell.isoDate)}
                    className={`calendar-cell ${cell.inCurrentMonth ? '' : 'is-outside'} ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                    aria-pressed={isSelected}
                  >
                    <span className="calendar-day-num">{cell.dayNumber}</span>
                    {items.length > 0 && (
                      <div className="calendar-cell-events">
                        {items.slice(0, 2).map((item) => (
                          <span key={item.id} className={`cal-pill cal-type-${item.event_type} ${item.done ? 'is-done' : ''}`}>
                            <IosEmoji symbol={item.priority === 'urgent' ? '🚨' : eventTypeEmoji(item.event_type)} />{' '}
                            {item.time ? `${item.time} ` : ''}
                            {item.title}
                          </span>
                        ))}
                        {items.length > 2 && <span className="cal-more">+{items.length - 2} altre</span>}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="calendar-day-drawer" aria-label="Dettaglio del giorno selezionato">
            <div className="calendar-drawer-head">
              <div>
                <span className="eyebrow">GIORNO SELEZIONATO</span>
                <h3>{formatItalianDate(selectedDay)}</h3>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => openNewEventComposer(selectedDay)}
              >
                <Plus size={15} /> Aggiungi
              </button>
            </div>

            {selectedDayItems.length ? (
              <div className="calendar-drawer-list">
                {selectedDayItems.map((item) => {
                  const pInfo = item.priority && item.priority !== 'normal' ? priorityMeta(item.priority) : null;
                  const googleUrl = buildGoogleCalendarUrl({
                    event_type: item.event_type,
                    title: item.title,
                    event_date: selectedDay,
                    event_time: item.time,
                    location: item.location,
                    responsible_name: item.responsible_name,
                    notes: item.notes,
                  });
                  return (
                    <article key={item.id} className={`calendar-drawer-item ${item.done ? 'is-done' : ''}`}>
                      <div className="calendar-drawer-item-top">
                        <span className={`cal-badge cal-type-${item.event_type}`}>
                          <IosEmoji symbol={eventTypeEmoji(item.event_type)} /> {eventTypeLabel(item.event_type)}
                        </span>
                        {pInfo && (
                          <span className={`priority-badge priority-${item.priority}`}>
                            <IosEmoji symbol={pInfo.emoji} /> {pInfo.label}
                          </span>
                        )}
                        {item.time && (
                          <span className="calendar-drawer-time">
                            <Clock3 size={13} /> {item.time}
                          </span>
                        )}
                      </div>
                      <strong>{item.title}</strong>
                      {item.location && (
                        <div className="calendar-drawer-meta">
                          <MapPin size={13} /> {item.location}
                        </div>
                      )}
                      {item.responsible_name && (
                        <div className="calendar-drawer-meta">
                          Responsabile: {item.responsible_name}
                        </div>
                      )}
                      {item.notes && <p className="calendar-drawer-note">{item.notes}</p>}
                      <div className="calendar-drawer-actions">
                        {(item.source === 'calendar' || item.source === 'task') && (
                          <button
                            type="button"
                            className={`btn btn-sm ${item.done ? 'btn-primary' : 'btn-subtle'}`}
                            onClick={() => toggleItemDone(item)}
                          >
                            <Check size={14} /> {item.done ? 'Completato' : 'Completato?'}
                          </button>
                        )}
                        <a
                          href={googleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          <IosEmoji symbol="📅" /> Google
                        </a>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleDownloadSingleIcs(item, selectedDay)}
                        >
                          <IosEmoji symbol="📲" /> .ics
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="quiet-area">
                <CalendarDays size={18} />
                <span>Nessuna visita o scadenza in questa data.</span>
              </div>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
