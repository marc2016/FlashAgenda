import { v4 as uuidv4 } from 'uuid';

export interface QueueAction {
  id: string;
  agendaId: string;
  type: 'UPDATE_ITEMS' | 'UPDATE_AGENDA';
  payload: any;
  timestamp: number;
  retries?: number;
}

const QUEUE_STORAGE_KEY = 'flashagenda_offline_queue';
const CACHE_PREFIX = 'flashagenda_cache_';
const MAX_RETRIES = 5;

type SyncListener = (isOnline: boolean, pendingCount: number) => void;
const listeners: Set<SyncListener> = new Set();

export const getOfflineQueue = (): QueueAction[] => {
  try {
    const data = localStorage.getItem(QUEUE_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (err) {
    console.error('Error reading offline queue:', err);
    return [];
  }
};

export const saveOfflineQueue = (queue: QueueAction[]) => {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    notifyListeners();
  } catch (err) {
    console.error('Error saving offline queue:', err);
  }
};

export const clearOfflineQueue = () => {
  saveOfflineQueue([]);
};

export const enqueueAction = (
  agendaId: string,
  type: 'UPDATE_ITEMS' | 'UPDATE_AGENDA',
  payload: any
): QueueAction => {
  const queue = getOfflineQueue();
  
  // If there is already a pending update of the same type for this agenda, merge payload
  const existingIdx = queue.findIndex(
    (a) => a.agendaId === agendaId && a.type === type
  );
  
  let finalPayload = payload;
  if (existingIdx !== -1) {
    const existingPayload = queue[existingIdx].payload;
    if (
      existingPayload &&
      typeof existingPayload === 'object' &&
      payload &&
      typeof payload === 'object' &&
      !Array.isArray(existingPayload) &&
      !Array.isArray(payload)
    ) {
      finalPayload = { ...existingPayload, ...payload };
    }
  }

  const newAction: QueueAction = {
    id: uuidv4(),
    agendaId,
    type,
    payload: finalPayload,
    timestamp: Date.now(),
    retries: 0,
  };

  if (existingIdx !== -1) {
    queue[existingIdx] = newAction;
  } else {
    queue.push(newAction);
  }

  saveOfflineQueue(queue);
  return newAction;
};

export const getCachedAgenda = (agendaId: string) => {
  try {
    const cached = localStorage.getItem(CACHE_PREFIX + agendaId);
    return cached ? JSON.parse(cached) : null;
  } catch (err) {
    console.error('Error reading cached agenda:', err);
    return null;
  }
};

export const setCachedAgenda = (agendaId: string, data: any) => {
  try {
    localStorage.setItem(CACHE_PREFIX + agendaId, JSON.stringify(data));
  } catch (err) {
    console.error('Error saving cached agenda:', err);
  }
};

type SyncedListener = (agendaId: string, updatedData: any) => void;
const syncedListeners: Set<SyncedListener> = new Set();

/** Called with the server's answer whenever queued changes of an agenda were saved. */
export const subscribeSyncedAgenda = (listener: SyncedListener) => {
  syncedListeners.add(listener);
  return () => {
    syncedListeners.delete(listener);
  };
};

/** Whether changes made offline for this agenda still wait to be sent: local state is newer than the server's. */
export const hasPendingActions = (agendaId: string): boolean =>
  getOfflineQueue().some((a) => a.agendaId === agendaId);

/** One PUT body with all queued changes of an agenda, later changes winning. */
export const combinePayloads = (actions: QueueAction[]): Record<string, any> => {
  const body: Record<string, any> = {};
  for (const action of [...actions].sort((a, b) => a.timestamp - b.timestamp)) {
    if (action.type === 'UPDATE_ITEMS' && Array.isArray(action.payload)) {
      body.items = action.payload;
    } else if (action.payload && typeof action.payload === 'object') {
      Object.assign(body, action.payload);
    }
  }
  return body;
};

const sendUpdate = (agendaId: string, body: any) =>
  fetch(`/api/agendas/${agendaId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

let syncRunning: Promise<void> | null = null;

/**
 * Sends what was changed offline. All queued changes of an agenda go out as a single update, so
 * other devices (and a running presentation) jump straight to the final state instead of
 * replaying every step. Only one run at a time: the online event, the interval and the agenda
 * page may all trigger it.
 */
export const processOfflineQueue = async (onSuccess?: (agendaId: string, updatedData: any) => void): Promise<void> => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (syncRunning) return syncRunning;
  if (getOfflineQueue().length === 0) return;

  syncRunning = (async () => {
    const queue = getOfflineQueue();
    const handled = new Set<string>();
    const retry = new Map<string, QueueAction>();

    const succeeded = (agendaId: string, updatedAgenda: any) => {
      setCachedAgenda(agendaId, updatedAgenda);
      onSuccess?.(agendaId, updatedAgenda);
      syncedListeners.forEach((listener) => listener(agendaId, updatedAgenda));
    };

    const failed = (action: QueueAction, reason: string) => {
      const retries = (action.retries || 0) + 1;
      if (retries < MAX_RETRIES) {
        retry.set(action.id, { ...action, retries });
      } else {
        console.warn(`Dropping offline action after ${MAX_RETRIES} attempts (${reason}):`, action);
      }
    };

    const agendaIds = [...new Set(queue.map((a) => a.agendaId))];
    for (const agendaId of agendaIds) {
      const actions = queue.filter((a) => a.agendaId === agendaId);
      actions.forEach((a) => handled.add(a.id));
      try {
        const response = await sendUpdate(agendaId, combinePayloads(actions));
        if (response.ok) {
          succeeded(agendaId, await response.json());
          continue;
        }
        if (response.status >= 400 && response.status < 500) {
          if (actions.length === 1) {
            // 4xx (e.g. 403 Forbidden, 404 Not Found) will never succeed — drop it
            console.warn(`Dropping unresolvable 4xx offline action (${response.status}):`, actions[0]);
            continue;
          }
          // One rejected change must not take the others with it: send them one by one
          for (const action of actions) {
            try {
              const single = await sendUpdate(agendaId, combinePayloads([action]));
              if (single.ok) succeeded(agendaId, await single.json());
              else if (single.status >= 400 && single.status < 500) console.warn(`Dropping unresolvable 4xx offline action (${single.status}):`, action);
              else failed(action, `HTTP ${single.status}`);
            } catch (err) {
              console.error('Sync action failed:', action, err);
              failed(action, 'network error');
            }
          }
          continue;
        }
        actions.forEach((a) => failed(a, `HTTP ${response.status}`));
      } catch (err) {
        console.error('Sync action failed:', actions, err);
        actions.forEach((a) => failed(a, 'network error'));
      }
    }

    // Keep what was queued while this run was busy
    const latest = getOfflineQueue().filter((a) => !handled.has(a.id));
    saveOfflineQueue([...retry.values(), ...latest]);
  })();

  try {
    await syncRunning;
  } finally {
    syncRunning = null;
  }
};

export const notifyOfflineState = (isOnline: boolean) => {
  const pendingCount = getOfflineQueue().length;
  listeners.forEach((listener) => listener(isOnline, pendingCount));
};

const notifyListeners = () => {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  notifyOfflineState(isOnline);
};

export const subscribeOfflineSync = (listener: SyncListener) => {
  listeners.add(listener);
  // Immediate notification
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  listener(isOnline, getOfflineQueue().length);
  return () => {
    listeners.delete(listener);
  };
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    notifyOfflineState(true);
    processOfflineQueue();
  });
  window.addEventListener('offline', () => {
    notifyOfflineState(false);
  });
  setInterval(() => {
    const isOnline = navigator.onLine;
    notifyOfflineState(isOnline);
    if (isOnline && getOfflineQueue().length > 0) {
      processOfflineQueue();
    }
  }, 3000);
}
