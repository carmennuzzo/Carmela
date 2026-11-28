import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import Modal from './Modal.jsx';
import {
  CALENDAR_EVENT_TYPES,
  buildMonthGrid,
  collectCalendarItems,
  eventTypeLabel,
  monthTitle,
} from '../lib/calendar.js';
import { formatItalianDate, todayIsoDate } from '../lib/dailyRegister.js';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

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

  // Filters: default shows visits, deadlines and tasks cleanly without cluttering with daily routines.
  const [typeFilter, setTypeFilter] = useState('all');
  const [includeTherapies, setIncludeTherapies] = useState(false);
  const [includeAllRoutines, setIncludeAllRoutines] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    event_type: 'visita',
    title: '',
    event_date: today,
    event_time: '10:00',
    location: '',
    responsible_name: user?.name || '',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

  function openNewEventModal(dateOverride) {
    setError('');
    setForm({
      event_type: 'visita',
      title: '',
      event_date: dateOverride || selectedDay || today,
      event_time: '10:00',
      location: '',
      responsible_name: user?.name || '',
      notes: '',
    });
    setModalOpen(true);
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
      setModalOpen(false);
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

  return (
    <div className="calendar-section-wrap">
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

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!activeRecipient}
            onClick={() => openNewEventModal(selectedDay)}
          >
            <Plus size={16} /> Nuova visita / scadenza
          </button>
        </div>

        <div className="calendar-controls">
          <div className="category-filter-row" role="group" aria-label="Filtra eventi del calendario">
            <button
              type="button"
              className={`filter-chip ${typeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTypeFilter('all')}
            >
              Visite, scadenze e task
            </button>
            {CALENDAR_EVENT_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`filter-chip ${typeFilter === t.id ? 'active' : ''}`}
                onClick={() => setTypeFilter(t.id)}
              >
                {t.label}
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
              <span>Mostra terapie quotidiane</span>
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
              <span>Includi tutte le task del registro</span>
            </label>
          </div>
        </div>

        {error && <div className="form-error" role="alert">{error}</div>}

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
                onClick={() => openNewEventModal(selectedDay)}
              >
                <Plus size={15} /> Aggiungi
              </button>
            </div>

            {selectedDayItems.length ? (
              <div className="calendar-drawer-list">
                {selectedDayItems.map((item) => (
                  <article key={item.id} className={`calendar-drawer-item ${item.done ? 'is-done' : ''}`}>
                    <div className="calendar-drawer-item-top">
                      <span className={`cal-badge cal-type-${item.event_type}`}>
                        {eventTypeLabel(item.event_type)}
                      </span>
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
                    {(item.source === 'calendar' || item.source === 'task') && (
                      <button
                        type="button"
                        className={`btn btn-sm ${item.done ? 'btn-primary' : 'btn-subtle'}`}
                        onClick={() => toggleItemDone(item)}
                      >
                        <Check size={14} /> {item.done ? 'Completato' : 'Segna completato'}
                      </button>
                    )}
                  </article>
                ))}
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

      {modalOpen && (
        <Modal
          title="Nuovo evento in calendario"
          subtitle={`Aggiungi una visita, scadenza o appuntamento per ${activeRecipient?.nickname || 'l’assistito'}.`}
          onClose={() => setModalOpen(false)}
        >
          <form className="simple-form" onSubmit={submitEvent}>
            <label>
              Tipo di evento
              <select
                value={form.event_type}
                onChange={(e) => setForm({ ...form, event_type: e.target.value })}
              >
                {CALENDAR_EVENT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Titolo
              <input
                required
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Es. Visita cardiologica / Scadenza pratica 104"
              />
            </label>
            <div className="two-col-fields">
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
              Responsabile
              <input
                list="cal-circle-people"
                maxLength={80}
                value={form.responsible_name}
                onChange={(e) => setForm({ ...form, responsible_name: e.target.value })}
                placeholder="Chi accompagna o segue l’appuntamento"
              />
            </label>
            <datalist id="cal-circle-people">
              {circlePeople.map((person) => (
                <option key={person} value={person} />
              ))}
            </datalist>
            <label>
              Note <small>(facoltativo)</small>
              <textarea
                rows={2}
                maxLength={400}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Es. Portare ultimi referti o stampa del registro"
              />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                Annulla
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Salvataggio…' : 'Salva in calendario'} <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
