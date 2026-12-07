import { describe, it, expect, vi } from 'vitest';
import { removeLegacyWelcomeItems } from '../src/migrations/removeWelcomeItems';

vi.mock('../src/models/Agenda', () => ({ default: { updateMany: vi.fn() } }));

describe('removeLegacyWelcomeItems', () => {
  it('pulls welcome items without comments from agendas whose meeting has not started', async () => {
    const updateMany = vi.fn().mockResolvedValue({ modifiedCount: 4 });
    const changed = await removeLegacyWelcomeItems({ updateMany });

    expect(changed).toBe(4);
    const [filter, update] = updateMany.mock.calls[0];
    expect(filter).toEqual({
      isArchived: { $ne: true },
      liveMeetingActive: { $ne: true },
      liveMeetingStatus: { $nin: ['in_progress', 'completed'] },
      items: { $elemMatch: { systemKey: 'welcome' } }
    });
    expect(update.$pull.items.systemKey).toBe('welcome');
    expect(update.$pull.items.$or).toEqual([{ comments: { $exists: false } }, { comments: { $size: 0 } }]);
  });

  it('reports zero when the driver returns nothing', async () => {
    expect(await removeLegacyWelcomeItems({ updateMany: vi.fn().mockResolvedValue(undefined) })).toBe(0);
  });
});
