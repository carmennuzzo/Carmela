import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthGrid, collectCalendarItems } from '../src/lib/calendar.js';

describe('calendario mensile (RF-15)', () => {
  it('costruisce una griglia che parte da lunedì e contiene tutti i giorni del mese', () => {
    // Novembre 2026 inizia di domenica (indice lunedì-based = 6) e ha 30 giorni
    const cells = buildMonthGrid(2026, 10);
    assert.equal(cells.length % 7, 0);
    assert.equal(cells[0].isoDate, '2026-10-26');
    const novDays = cells.filter((c) => c.inCurrentMonth);
    assert.equal(novDays.length, 30);
    assert.equal(novDays[0].isoDate, '2026-11-01');
    assert.equal(novDays[29].isoDate, '2026-11-30');
  });

  it('mostra visite, scadenze e task senza routine quotidiane quando i toggle sono spenti', () => {
    const map = collectCalendarItems({
      year: 2026,
      monthIndex: 10,
      recipientId: 'r1',
      calendarEvents: [
        { id: 'e1', recipient_id: 'r1', event_type: 'visita', title: 'Visita cardiologica', event_date: '2026-11-18', event_time: '10:30', done: false },
        { id: 'e2', recipient_id: 'r1', event_type: 'scadenza', title: 'Scadenza 104', event_date: '2026-11-25', event_time: '09:00', done: false },
      ],
      tasks: [
        { id: 't1', recipient_id: 'r1', title: 'Ritirare referti', due_at: '2026-11-18T15:00:00', done: false },
      ],
      routines: [
        { id: 'rt1', recipient_id: 'r1', category: 'terapia', title: 'Medicina X', scheduled_time: '08:00', is_active: true },
        { id: 'rt2', recipient_id: 'r1', category: 'alimentazione', title: 'Pranzo', scheduled_time: '12:30', is_active: true },
      ],
      includeTherapies: false,
      includeAllRoutines: false,
    });

    assert.equal(map.get('2026-11-18')?.length, 2);
    assert.equal(map.get('2026-11-19'), undefined);
  });

  it('include in automatico solo le terapie o tutte le routine quando richiesto', () => {
    const withTherapies = collectCalendarItems({
      year: 2026,
      monthIndex: 10,
      recipientId: 'r1',
      routines: [
        { id: 'rt1', recipient_id: 'r1', category: 'terapia', title: 'Medicina X', scheduled_time: '08:00', is_active: true },
        { id: 'rt2', recipient_id: 'r1', category: 'alimentazione', title: 'Pranzo', scheduled_time: '12:30', is_active: true },
      ],
      includeTherapies: true,
      includeAllRoutines: false,
    });
    assert.equal(withTherapies.get('2026-11-10')?.length, 1);
    assert.equal(withTherapies.get('2026-11-10')?.[0].event_type, 'terapia');

    const withAll = collectCalendarItems({
      year: 2026,
      monthIndex: 10,
      recipientId: 'r1',
      routines: [
        { id: 'rt1', recipient_id: 'r1', category: 'terapia', title: 'Medicina X', scheduled_time: '08:00', is_active: true },
        { id: 'rt2', recipient_id: 'r1', category: 'alimentazione', title: 'Pranzo', scheduled_time: '12:30', is_active: true },
      ],
      includeTherapies: true,
      includeAllRoutines: true,
    });
    assert.equal(withAll.get('2026-11-10')?.length, 2);
  });
});
