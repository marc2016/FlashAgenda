import Agenda from '../models/Agenda';

/**
 * The welcome is now a fixed step of every presentation, so the old "Begrüßung" standard item
 * would appear twice. Removes it from agendas whose meeting has not started yet (indices of a
 * running or finished meeting stay untouched) and only where nobody commented on it.
 * Returns the number of changed agendas.
 */
export async function removeLegacyWelcomeItems(model: any = Agenda): Promise<number> {
  const result = await model.updateMany(
    {
      isArchived: { $ne: true },
      liveMeetingActive: { $ne: true },
      liveMeetingStatus: { $nin: ['in_progress', 'completed'] },
      items: { $elemMatch: { systemKey: 'welcome' } }
    },
    {
      $pull: {
        items: {
          systemKey: 'welcome',
          $or: [{ comments: { $exists: false } }, { comments: { $size: 0 } }]
        }
      }
    }
  );
  return result?.modifiedCount ?? 0;
}
