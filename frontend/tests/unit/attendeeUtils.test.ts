import { describe, it, expect } from 'vitest';
import { calculateAttendeeItemCounts, formatTimer } from '../../src/utils/attendeeUtils';
import { toComicCaps } from '../../src/utils/textUtils';

describe('calculateAttendeeItemCounts', () => {
  const attendees = [
    { id: 'U-1', name: 'Erika' },
    { _id: 'mongo-2', name: 'Max ' },
    { name: 'Lea' },
  ];

  it('returns an empty map for missing input', () => {
    expect(calculateAttendeeItemCounts().size).toBe(0);
    expect(calculateAttendeeItemCounts([null, undefined], attendees).size).toBe(0);
  });

  it('attributes items by id or name, case-insensitively', () => {
    const counts = calculateAttendeeItemCounts([
      { createdBy: 'u-1' },
      { createdBy: 'MONGO-2' },
      { author: 'lea' },
      { createdBy: 'erika' },
    ], attendees);
    expect(counts.get('U-1')).toBe(2);
    expect(counts.get('mongo-2')).toBe(1);
    expect(counts.get('Lea')).toBe(1);
  });

  it('counts an item at most once per attendee', () => {
    const counts = calculateAttendeeItemCounts([{ createdBy: 'U-1', author: 'Erika' }], attendees);
    expect(counts.get('U-1')).toBe(1);
  });

  it('ignores system items', () => {
    const counts = calculateAttendeeItemCounts([{ author: 'System', createdBy: 'U-1' }, { createdBy: ' system ' }], attendees);
    expect(counts.size).toBe(0);
  });

  it('counts accepted transfers only for the recipient', () => {
    const counts = calculateAttendeeItemCounts([
      { createdBy: 'U-1', transferredTo: { toUserId: 'MONGO-2', status: 'accepted' } },
      { createdBy: 'U-1', transferredTo: { toUserName: ' lea ', status: 'accepted' } },
      { createdBy: 'U-1', transferredTo: { toUserId: 'mongo-2', status: 'pending' } },
    ], attendees);
    expect(counts.get('mongo-2')).toBe(1);
    expect(counts.get('Lea')).toBe(1);
    expect(counts.get('U-1')).toBe(1);
  });
});

describe('formatTimer', () => {
  it('formats minutes and seconds', () => {
    expect(formatTimer(0)).toBe('00:00');
    expect(formatTimer(65)).toBe('01:05');
    expect(formatTimer(3599)).toBe('59:59');
  });

  it('adds hours when needed', () => {
    expect(formatTimer(3600)).toBe('1:00:00');
    expect(formatTimer(3 * 3600 + 7 * 60 + 9)).toBe('3:07:09');
  });
});

describe('toComicCaps', () => {
  it('replaces ß with SS and handles missing input', () => {
    expect(toComicCaps('Straße')).toBe('StraSSe');
    expect(toComicCaps()).toBe('');
  });
});
