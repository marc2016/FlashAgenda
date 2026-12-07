import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';

// The module starts a 3 s sync interval on import; fake timers keep it under control.
let sync: typeof import('../../src/services/offlineSync');

const okResponse = (body: any) => ({ ok: true, status: 200, json: async () => body });
const errResponse = (status: number) => ({ ok: false, status, json: async () => ({}) });

beforeAll(async () => {
  vi.useFakeTimers();
  sync = await import('../../src/services/offlineSync');
});

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
});

describe('queue storage', () => {
  it('starts empty and survives corrupt storage', () => {
    expect(sync.getOfflineQueue()).toEqual([]);
    localStorage.setItem('flashagenda_offline_queue', '{kaputt');
    expect(sync.getOfflineQueue()).toEqual([]);
  });

  it('enqueues actions per agenda and type', () => {
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    sync.enqueueAction('a1', 'UPDATE_ITEMS', [{ title: 'Punkt' }]);
    sync.enqueueAction('a2', 'UPDATE_AGENDA', { title: 'Y' });
    const queue = sync.getOfflineQueue();
    expect(queue).toHaveLength(3);
    expect(queue[0]).toMatchObject({ agendaId: 'a1', type: 'UPDATE_AGENDA', retries: 0 });
    expect(queue[0].id).toBeTruthy();
  });

  it('merges object payloads of the same agenda and type', () => {
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X', date: '1' });
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'Z' });
    const queue = sync.getOfflineQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].payload).toEqual({ title: 'Z', date: '1' });
  });

  it('replaces array payloads instead of merging them', () => {
    sync.enqueueAction('a1', 'UPDATE_ITEMS', [{ title: 'alt' }]);
    sync.enqueueAction('a1', 'UPDATE_ITEMS', [{ title: 'neu' }]);
    expect(sync.getOfflineQueue()[0].payload).toEqual([{ title: 'neu' }]);
  });

  it('clears the queue', () => {
    sync.enqueueAction('a1', 'UPDATE_AGENDA', {});
    sync.clearOfflineQueue();
    expect(sync.getOfflineQueue()).toEqual([]);
  });

  it('logs and survives storage write errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(() => sync.saveOfflineQueue([])).not.toThrow();
    expect(() => sync.setCachedAgenda('a1', {})).not.toThrow();
    expect(console.error).toHaveBeenCalled();
  });
});

describe('agenda cache', () => {
  it('stores and reads cached agendas', () => {
    expect(sync.getCachedAgenda('a1')).toBeNull();
    sync.setCachedAgenda('a1', { title: 'Gecacht' });
    expect(sync.getCachedAgenda('a1')).toEqual({ title: 'Gecacht' });
  });

  it('returns null for corrupt cache entries', () => {
    localStorage.setItem('flashagenda_cache_a1', '{');
    expect(sync.getCachedAgenda('a1')).toBeNull();
  });
});

describe('processOfflineQueue', () => {
  it('does nothing while offline or with an empty queue', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await sync.processOfflineQueue();
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    sync.enqueueAction('a1', 'UPDATE_AGENDA', {});
    await sync.processOfflineQueue();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('sends queued actions, wraps item arrays and caches the result', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse({ _id: 'a1', title: 'Server' }));
    vi.stubGlobal('fetch', fetchMock);
    const onSuccess = vi.fn();
    sync.enqueueAction('a1', 'UPDATE_ITEMS', [{ title: 'P' }]);
    await sync.processOfflineQueue(onSuccess);
    expect(fetchMock).toHaveBeenCalledWith('/api/agendas/a1', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ items: [{ title: 'P' }] }),
    }));
    expect(onSuccess).toHaveBeenCalledWith('a1', { _id: 'a1', title: 'Server' });
    expect(sync.getCachedAgenda('a1')).toEqual({ _id: 'a1', title: 'Server' });
    expect(sync.getOfflineQueue()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('drops actions that fail with 4xx', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(errResponse(403)));
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    await sync.processOfflineQueue();
    expect(sync.getOfflineQueue()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('retries 5xx and network errors up to 5 times', async () => {
    const fetchMock = vi.fn().mockResolvedValue(errResponse(503));
    vi.stubGlobal('fetch', fetchMock);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    await sync.processOfflineQueue();
    expect(sync.getOfflineQueue()[0].retries).toBe(1);

    fetchMock.mockRejectedValue(new Error('offline'));
    for (let i = 2; i <= 4; i++) {
      await sync.processOfflineQueue();
      expect(sync.getOfflineQueue()[0].retries).toBe(i);
    }
    await sync.processOfflineQueue();
    expect(sync.getOfflineQueue()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('drops a 5xx action after the last retry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(errResponse(500)));
    sync.saveOfflineQueue([{ id: '1', agendaId: 'a1', type: 'UPDATE_AGENDA', payload: {}, timestamp: 0, retries: 4 }]);
    await sync.processOfflineQueue();
    expect(sync.getOfflineQueue()).toEqual([]);
    vi.unstubAllGlobals();
  });
});

describe('offline changes are sent as one update', () => {
  it('combines all queued changes of an agenda into one request, later changes winning', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse({ _id: 'a1', liveMeetingCurrentItemIndex: 4 }));
    vi.stubGlobal('fetch', fetchMock);
    sync.saveOfflineQueue([
      { id: '1', agendaId: 'a1', type: 'UPDATE_AGENDA', payload: { liveMeetingCurrentItemIndex: 2, userId: 'u' }, timestamp: 1, retries: 0 },
      { id: '2', agendaId: 'a1', type: 'UPDATE_ITEMS', payload: [{ _id: 'i1', completed: true }], timestamp: 2, retries: 0 },
      { id: '3', agendaId: 'a1', type: 'UPDATE_AGENDA', payload: { liveMeetingCurrentItemIndex: 4 }, timestamp: 3, retries: 0 },
      { id: '4', agendaId: 'a2', type: 'UPDATE_AGENDA', payload: { title: 'B' }, timestamp: 4, retries: 0 },
    ]);
    await sync.processOfflineQueue();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const first = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/agendas/a1');
    expect(first).toEqual({ liveMeetingCurrentItemIndex: 4, userId: 'u', items: [{ _id: 'i1', completed: true }] });
    expect(sync.getOfflineQueue()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('combinePayloads orders by time and unwraps item arrays', () => {
    expect(sync.combinePayloads([
      { id: 'b', agendaId: 'a', type: 'UPDATE_AGENDA', payload: { x: 2 }, timestamp: 2 },
      { id: 'a', agendaId: 'a', type: 'UPDATE_AGENDA', payload: { x: 1, y: 1 }, timestamp: 1 },
      { id: 'c', agendaId: 'a', type: 'UPDATE_ITEMS', payload: { items: [1], userId: 'u' }, timestamp: 3 },
    ])).toEqual({ x: 2, y: 1, items: [1], userId: 'u' });
  });

  it('runs only once at a time', async () => {
    let release: (v: any) => void = () => {};
    const fetchMock = vi.fn(() => new Promise((resolve) => { release = resolve; }));
    vi.stubGlobal('fetch', fetchMock);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    const runA = sync.processOfflineQueue();
    const runB = sync.processOfflineQueue();
    await Promise.resolve();
    release(okResponse({ _id: 'a1' }));
    await Promise.all([runA, runB]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('keeps changes queued while a run is busy', async () => {
    let release: (v: any) => void = () => {};
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { release = resolve; })));
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    const run = sync.processOfflineQueue();
    await Promise.resolve();
    sync.enqueueAction('a2', 'UPDATE_AGENDA', { title: 'später' });
    release(okResponse({ _id: 'a1' }));
    await run;
    expect(sync.getOfflineQueue().map((a) => a.agendaId)).toEqual(['a2']);
    vi.unstubAllGlobals();
  });

  it('sends changes one by one when the combined update is refused, keeping the valid ones', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(errResponse(403))
      .mockResolvedValueOnce(errResponse(403))
      .mockResolvedValueOnce(okResponse({ _id: 'a1', liveMeetingCurrentItemIndex: 3 }));
    vi.stubGlobal('fetch', fetchMock);
    const synced = vi.fn();
    const unsubscribe = sync.subscribeSyncedAgenda(synced);
    sync.saveOfflineQueue([
      { id: '1', agendaId: 'a1', type: 'UPDATE_ITEMS', payload: [{ title: 'neu' }], timestamp: 1, retries: 0 },
      { id: '2', agendaId: 'a1', type: 'UPDATE_AGENDA', payload: { liveMeetingCurrentItemIndex: 3 }, timestamp: 2, retries: 0 },
    ]);
    await sync.processOfflineQueue();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(synced).toHaveBeenCalledWith('a1', { _id: 'a1', liveMeetingCurrentItemIndex: 3 });
    expect(sync.getOfflineQueue()).toEqual([]);
    unsubscribe();
    vi.unstubAllGlobals();
  });

  it('hasPendingActions tells whether an agenda still waits for its offline changes', () => {
    expect(sync.hasPendingActions('a1')).toBe(false);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    expect(sync.hasPendingActions('a1')).toBe(true);
    expect(sync.hasPendingActions('a2')).toBe(false);
  });

  it('notifies synced-agenda listeners until unsubscribed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse({ _id: 'a1' })));
    const listener = vi.fn();
    const unsubscribe = sync.subscribeSyncedAgenda(listener);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'X' });
    await sync.processOfflineQueue();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    sync.enqueueAction('a1', 'UPDATE_AGENDA', { title: 'Y' });
    await sync.processOfflineQueue();
    expect(listener).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('listeners and browser events', () => {
  it('notifies subscribers immediately and on queue changes until unsubscribed', () => {
    const listener = vi.fn();
    const unsubscribe = sync.subscribeOfflineSync(listener);
    expect(listener).toHaveBeenLastCalledWith(true, 0);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', {});
    expect(listener).toHaveBeenLastCalledWith(true, 1);
    unsubscribe();
    listener.mockClear();
    sync.clearOfflineQueue();
    expect(listener).not.toHaveBeenCalled();
  });

  it('reports offline/online events and syncs when back online', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse({}));
    vi.stubGlobal('fetch', fetchMock);
    const listener = vi.fn();
    const unsubscribe = sync.subscribeOfflineSync(listener);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', {});

    window.dispatchEvent(new Event('offline'));
    expect(listener).toHaveBeenLastCalledWith(false, 1);

    window.dispatchEvent(new Event('online'));
    expect(listener).toHaveBeenCalledWith(true, 1);
    await vi.waitFor(() => expect(sync.getOfflineQueue()).toEqual([]));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    unsubscribe();
    vi.unstubAllGlobals();
  });

  it('retries pending actions on the periodic check', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse({}));
    vi.stubGlobal('fetch', fetchMock);
    sync.enqueueAction('a1', 'UPDATE_AGENDA', {});
    await vi.advanceTimersByTimeAsync(3000);
    expect(fetchMock).toHaveBeenCalled();
    expect(sync.getOfflineQueue()).toEqual([]);
    vi.unstubAllGlobals();
  });
});
