import { describe, it, expect } from 'vitest';
import {
  canManageAgenda,
  isAgendaClosedForItems,
  getAgendaStatus,
  getItemProgress,
  sortAgendas,
  type AgendaSummary,
} from '../../src/utils/agendaOverview';

const NOW = new Date('2026-06-15T12:00:00Z').getTime();
const HOUR = 60 * 60 * 1000;
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

describe('canManageAgenda', () => {
  const agenda = { createdBy: 'creator-1', attendees: [{ id: 'first-1', _id: 'mongo-1', name: 'Erika' }, { id: 'x', name: 'Max' }] };

  it('denies without user or without any identifier', () => {
    expect(canManageAgenda(agenda, null)).toBe(false);
    expect(canManageAgenda(agenda, undefined)).toBe(false);
    expect(canManageAgenda(agenda, { name: '  ' })).toBe(false);
  });

  it('allows the creator by id or name (case-insensitive)', () => {
    expect(canManageAgenda(agenda, { id: 'creator-1' })).toBe(true);
    expect(canManageAgenda({ createdBy: 'Clara' }, { name: ' clara ' })).toBe(true);
  });

  it('allows the first attendee by id, Mongo _id or name', () => {
    expect(canManageAgenda(agenda, { id: 'first-1' })).toBe(true);
    expect(canManageAgenda(agenda, { _id: 'mongo-1' })).toBe(true);
    expect(canManageAgenda(agenda, { name: 'ERIKA' })).toBe(true);
  });

  it('denies other attendees', () => {
    expect(canManageAgenda(agenda, { id: 'x', name: 'Max' })).toBe(false);
    expect(canManageAgenda({}, { id: 'x' })).toBe(false);
  });
});

describe('isAgendaClosedForItems', () => {
  it('is open for missing agendas and agendas without date', () => {
    expect(isAgendaClosedForItems(null, NOW)).toBe(false);
    expect(isAgendaClosedForItems({}, NOW)).toBe(false);
  });

  it('is closed when manually closed', () => {
    expect(isAgendaClosedForItems({ isManuallyClosed: true }, NOW)).toBe(true);
  });

  it('closes 12 hours before the meeting by default', () => {
    expect(isAgendaClosedForItems({ date: iso(13 * HOUR) }, NOW)).toBe(false);
    expect(isAgendaClosedForItems({ date: iso(11 * HOUR) }, NOW)).toBe(true);
  });

  it('respects a custom closing offset, including 0', () => {
    expect(isAgendaClosedForItems({ date: iso(2 * HOUR), closeBeforeHours: 1 }, NOW)).toBe(false);
    expect(isAgendaClosedForItems({ date: iso(2 * HOUR), closeBeforeHours: 3 }, NOW)).toBe(true);
    expect(isAgendaClosedForItems({ date: iso(1), closeBeforeHours: 0 }, NOW)).toBe(false);
  });

  it('ignores invalid dates', () => {
    expect(isAgendaClosedForItems({ date: 'kein Datum' }, NOW)).toBe(false);
  });
});

describe('getAgendaStatus', () => {
  const base: AgendaSummary = { _id: '1' };

  it('is live while a meeting is in progress or active', () => {
    expect(getAgendaStatus({ ...base, liveMeetingStatus: 'in_progress' }, NOW)).toBe('live');
    expect(getAgendaStatus({ ...base, liveMeetingActive: true }, NOW)).toBe('live');
  });

  it('is completed for finished meetings, archived or past agendas', () => {
    expect(getAgendaStatus({ ...base, liveMeetingActive: true, liveMeetingStatus: 'completed' }, NOW)).toBe('completed');
    expect(getAgendaStatus({ ...base, isArchived: true }, NOW)).toBe('completed');
    expect(getAgendaStatus({ ...base, date: iso(-HOUR) }, NOW)).toBe('completed');
  });

  it('is upcoming otherwise', () => {
    expect(getAgendaStatus(base, NOW)).toBe('upcoming');
    expect(getAgendaStatus({ ...base, date: iso(HOUR) }, NOW)).toBe('upcoming');
  });
});

describe('getItemProgress', () => {
  it('prefers server-side counts', () => {
    expect(getItemProgress({ _id: '1', itemCount: 5, completedCount: 2 })).toEqual({ done: 2, total: 5 });
    expect(getItemProgress({ _id: '1', itemCount: 3 })).toEqual({ done: 0, total: 3 });
  });

  it('counts items otherwise', () => {
    expect(getItemProgress({ _id: '1', items: [{ completed: true }, {}, { completed: false }] })).toEqual({ done: 1, total: 3 });
    expect(getItemProgress({ _id: '1' })).toEqual({ done: 0, total: 0 });
  });
});

describe('sortAgendas', () => {
  it('orders live, then upcoming by date (undated last), then completed newest first', () => {
    const list: AgendaSummary[] = [
      { _id: 'done-old', date: iso(-48 * HOUR) },
      { _id: 'up-undated' },
      { _id: 'up-late', date: iso(48 * HOUR) },
      { _id: 'live', liveMeetingStatus: 'in_progress' },
      { _id: 'done-new', date: iso(-HOUR) },
      { _id: 'up-soon', date: iso(HOUR) },
      { _id: 'archived-updated', isArchived: true, updatedAt: iso(-30 * HOUR) },
      { _id: 'up-undated-2' },
    ];
    expect(sortAgendas(list, NOW).map(a => a._id)).toEqual([
      'live', 'up-soon', 'up-late', 'up-undated', 'up-undated-2', 'done-new', 'archived-updated', 'done-old',
    ]);
  });

  it('does not mutate the input', () => {
    const list: AgendaSummary[] = [{ _id: 'b', date: iso(-HOUR) }, { _id: 'a' }];
    sortAgendas(list, NOW);
    expect(list.map(a => a._id)).toEqual(['b', 'a']);
  });

  it('treats completed agendas without any date as oldest', () => {
    const list: AgendaSummary[] = [{ _id: 'none', isArchived: true }, { _id: 'dated', date: iso(-HOUR) }];
    expect(sortAgendas(list, NOW).map(a => a._id)).toEqual(['dated', 'none']);
  });
});
