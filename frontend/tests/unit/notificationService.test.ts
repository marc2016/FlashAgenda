import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getNotificationPermissionState,
  requestNotificationPermission,
  sendBrowserNotification,
  notifyNewItem,
} from '../../src/services/notificationService';

class FakeNotification {
  static permission: NotificationPermission = 'default';
  static requestPermission = vi.fn();
  static instances: { title: string; options?: NotificationOptions }[] = [];
  constructor(title: string, options?: NotificationOptions) {
    FakeNotification.instances.push({ title, options });
  }
}

beforeEach(() => {
  FakeNotification.permission = 'default';
  FakeNotification.instances = [];
  FakeNotification.requestPermission = vi.fn();
  vi.stubGlobal('Notification', FakeNotification);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => vi.unstubAllGlobals());

describe('notificationService', () => {
  it('reports "unsupported" without the Notification API', async () => {
    vi.unstubAllGlobals(); // jsdom itself has no Notification API
    expect('Notification' in window).toBe(false);
    expect(getNotificationPermissionState()).toBe('unsupported');
    expect(await requestNotificationPermission()).toBe('unsupported');
    expect(() => sendBrowserNotification('x')).not.toThrow();
  });

  it('reads the current permission', () => {
    FakeNotification.permission = 'granted';
    expect(getNotificationPermissionState()).toBe('granted');
  });

  it('requests permission and falls back to the current state on errors', async () => {
    FakeNotification.requestPermission.mockResolvedValue('denied');
    expect(await requestNotificationPermission()).toBe('denied');
    FakeNotification.requestPermission.mockRejectedValue(new Error('blocked'));
    FakeNotification.permission = 'default';
    expect(await requestNotificationPermission()).toBe('default');
  });

  it('only shows notifications when granted, with default icons', () => {
    sendBrowserNotification('Nicht erlaubt');
    expect(FakeNotification.instances).toHaveLength(0);
    FakeNotification.permission = 'granted';
    sendBrowserNotification('Hallo', { body: 'Text', icon: '/eigenes.png' });
    expect(FakeNotification.instances[0]).toEqual({
      title: 'Hallo',
      options: { icon: '/eigenes.png', badge: '/pwa-192x192.png', body: 'Text' },
    });
  });

  it('formats new item notifications with and without author', () => {
    FakeNotification.permission = 'granted';
    notifyNewItem('Budget', 'Erika');
    notifyNewItem('Urlaub');
    expect(FakeNotification.instances.map(i => i.options?.body)).toEqual(['"Budget" von Erika', '"Urlaub" wurde hinzugefügt.']);
    expect(FakeNotification.instances[0].options?.tag).toMatch(/^new-item-\d+$/);
  });

  it('swallows errors from the Notification constructor', () => {
    vi.stubGlobal('Notification', class { static permission = 'granted'; constructor() { throw new Error('no'); } });
    expect(() => sendBrowserNotification('x')).not.toThrow();
    expect(console.error).toHaveBeenCalled();
  });
});
