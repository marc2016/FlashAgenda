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
