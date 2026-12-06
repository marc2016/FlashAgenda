import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act } from 'react';
import { renderHook } from './renderHook';

const socketMock = vi.hoisted(() => {
  const handlers: Record<string, (data?: any) => void> = {};
  const socket = {
    connected: false,
    on: vi.fn((event: string, cb: (data?: any) => void) => { handlers[event] = cb; }),
    emit: vi.fn(),
    disconnect: vi.fn(),
  };
  return { handlers, socket, io: vi.fn(() => socket) };
});
vi.mock('socket.io-client', () => ({ io: socketMock.io }));

import { useCollapsedSection } from '../../src/hooks/useCollapsedSection';
import { usePwaInstall } from '../../src/hooks/usePwaInstall';
import { useAgendaSocket } from '../../src/hooks/useAgendaSocket';

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  socketMock.socket.connected = false;
  for (const k of Object.keys(socketMock.handlers)) delete socketMock.handlers[k];
});

describe('useCollapsedSection', () => {
  it('starts expanded and persists toggles per section', () => {
    const { result } = renderHook(() => useCollapsedSection('items'));
    expect(result.current[0]).toBe(false);
    act(() => result.current[1]());
    expect(result.current[0]).toBe(true);
    expect(JSON.parse(localStorage.getItem('flashagenda_collapsed_sections')!)).toEqual({ items: true });

    const other = renderHook(() => useCollapsedSection('details'));
    act(() => other.result.current[1]());
    expect(JSON.parse(localStorage.getItem('flashagenda_collapsed_sections')!)).toEqual({ items: true, details: true });
  });

  it('reads the stored state', () => {
    localStorage.setItem('flashagenda_collapsed_sections', JSON.stringify({ attendees: true }));
    expect(renderHook(() => useCollapsedSection('attendees')).result.current[0]).toBe(true);
    expect(renderHook(() => useCollapsedSection('items')).result.current[0]).toBe(false);
  });

  it('treats corrupt or unexpected storage as expanded', () => {
    localStorage.setItem('flashagenda_collapsed_sections', '{');
    expect(renderHook(() => useCollapsedSection('items')).result.current[0]).toBe(false);
    localStorage.setItem('flashagenda_collapsed_sections', JSON.stringify([true]));
    expect(renderHook(() => useCollapsedSection('items')).result.current[0]).toBe(false);
  });

  it('keeps the in-memory state when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const { result } = renderHook(() => useCollapsedSection('items'));
    act(() => result.current[1]());
    expect(result.current[0]).toBe(true);
  });
});

describe('usePwaInstall', () => {
  const setUA = (ua: string) => Object.defineProperty(window.navigator, 'userAgent', { configurable: true, get: () => ua });
  const setStandalone = (matches: boolean) => {
    window.matchMedia = vi.fn().mockReturnValue({ matches }) as any;
  };

  beforeEach(() => {
    setStandalone(false);
    setUA('Mozilla/5.0 (Linux; Android 14)');
  });

  it('detects iOS Safari but not other iOS browsers', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari');
    expect(renderHook(() => usePwaInstall()).result.current.isIos).toBe(true);
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) CriOS/120');
    expect(renderHook(() => usePwaInstall()).result.current.isIos).toBe(false);
  });

  it('detects standalone mode', () => {
    setStandalone(true);
    expect(renderHook(() => usePwaInstall()).result.current.isStandalone).toBe(true);
  });

  it('becomes installable on beforeinstallprompt and runs the prompt', async () => {
    const { result, unmount } = renderHook(() => usePwaInstall());
    expect(result.current.isInstallable).toBe(false);
    expect(await result.current.triggerInstall()).toBe(false);

    const event: any = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = vi.fn();
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    act(() => { window.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
    expect(result.current.isInstallable).toBe(true);

    let accepted = false;
    await act(async () => { accepted = await result.current.triggerInstall(); });
    expect(event.prompt).toHaveBeenCalled();
    expect(accepted).toBe(true);
    expect(result.current.isInstallable).toBe(false);
    unmount();
  });

  it('reports a dismissed install prompt', async () => {
    const { result } = renderHook(() => usePwaInstall());
    const event: any = new Event('beforeinstallprompt');
    event.prompt = vi.fn();
    event.userChoice = Promise.resolve({ outcome: 'dismissed' });
    act(() => { window.dispatchEvent(event); });
    let accepted = true;
    await act(async () => { accepted = await result.current.triggerInstall(); });
    expect(accepted).toBe(false);
  });
});

describe('useAgendaSocket', () => {
  it('does not connect without agenda id', () => {
    renderHook(() => useAgendaSocket({}));
    expect(socketMock.io).not.toHaveBeenCalled();
  });

  it('joins the agenda room on connect and tracks presence', () => {
    const { result } = renderHook(() => useAgendaSocket({ agendaId: 'a1', currentUser: { id: 'u1', name: 'Erika' } }));
    expect(socketMock.io).toHaveBeenCalledWith(expect.objectContaining({ transports: ['polling', 'websocket'] }));

    act(() => socketMock.handlers.connect());
    expect(result.current.isConnected).toBe(true);
    expect(socketMock.socket.emit).toHaveBeenCalledWith('join_agenda', { agendaId: 'a1', user: 'u1', name: 'Erika' });

    act(() => socketMock.handlers.presence_updated({ agendaId: 'other', activeCount: 9, activeUsers: [] }));
    expect(result.current.activeCount).toBe(0);
    act(() => socketMock.handlers.presence_updated({ agendaId: 'a1', activeCount: 2, activeUsers: [{ user: 'u1', name: 'Erika' }] }));
    expect(result.current.activeCount).toBe(2);
    expect(result.current.activeUsers).toEqual([{ user: 'u1', name: 'Erika' }]);

    act(() => socketMock.handlers.disconnect());
    expect(result.current.isConnected).toBe(false);
  });

  it('uses fallbacks for anonymous users', () => {
    renderHook(() => useAgendaSocket({ agendaId: 'a1', currentUser: null }));
    act(() => socketMock.handlers.connect());
    expect(socketMock.socket.emit).toHaveBeenCalledWith('join_agenda', { agendaId: 'a1', user: 'Unbekannt', name: 'Unbekannt' });
  });

  it('forwards updates of its own agenda only', () => {
    const onAgendaUpdated = vi.fn();
    renderHook(() => useAgendaSocket({ agendaId: 'a1', onAgendaUpdated }));
    socketMock.handlers.agenda_updated({ agendaId: 'a2', agenda: { title: 'x' } });
    socketMock.handlers.agenda_updated({ agendaId: 'a1' });
    socketMock.handlers.agenda_updated({ agendaId: 'a1', agenda: { title: 'neu' } });
    expect(onAgendaUpdated).toHaveBeenCalledTimes(1);
    expect(onAgendaUpdated).toHaveBeenCalledWith({ title: 'neu' });
  });

  it('leaves the room and disconnects on unmount, ignoring late events', () => {
    const onAgendaUpdated = vi.fn();
    const { unmount, result } = renderHook(() => useAgendaSocket({ agendaId: 'a1', onAgendaUpdated }));
    socketMock.socket.connected = true;
    unmount();
    expect(socketMock.socket.emit).toHaveBeenCalledWith('leave_agenda', { agendaId: 'a1' });
    expect(socketMock.socket.disconnect).toHaveBeenCalled();
    socketMock.handlers.connect();
    socketMock.handlers.agenda_updated({ agendaId: 'a1', agenda: {} });
    expect(onAgendaUpdated).not.toHaveBeenCalled();
    expect(result.current.isConnected).toBe(false);
  });

  it('skips leave_agenda when never connected', () => {
    const { unmount } = renderHook(() => useAgendaSocket({ agendaId: 'a1' }));
    unmount();
    expect(socketMock.socket.emit).not.toHaveBeenCalledWith('leave_agenda', expect.anything());
    expect(socketMock.socket.disconnect).toHaveBeenCalled();
  });
});
