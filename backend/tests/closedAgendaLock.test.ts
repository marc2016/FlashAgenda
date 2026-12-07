import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { findClosedItemChange } from '../src/routes/agenda';

// A closed agenda is frozen: no new, changed or deleted items, and moving the date does not
// reopen it. What happens in the meeting itself (done, pinned, likes, votes, comments) still works.

const store = vi.hoisted(() => ({ agendas: [] as any[] }));

vi.mock('../src/models/Agenda', () => {
  const MockAgenda: any = function () {};
  MockAgenda.findById = vi.fn((id: string) => Promise.resolve(store.agendas.find((a) => a._id === id) || null));
  return { default: MockAgenda };
});
vi.mock('../src/services/socketService', () => ({ broadcastAgendaEvent: vi.fn() }));

const ID = '507f1f77bcf86cd799439011';
const HOUR = 60 * 60 * 1000;
const CREATOR = { userId: 'creator-id', userName: 'Clara' };
const GUEST = { userId: 'user-2', userName: 'Max' };

const poll = () => ({
  question: 'Wohin?',
  allowMultiple: false,
  options: [
    { id: 'a', text: 'Pizza', votes: [] as string[] },
    { id: 'b', text: 'Burger', votes: [] as string[] },
  ],
});

function makeAgenda(overrides: any = {}) {
  const agenda: any = {
    _id: ID,
    title: 'Teamrunde',
    createdBy: 'creator-id',
    isArchived: false,
    // Two hours ahead with the default 12h deadline: closed by the deadline
    date: new Date(Date.now() + 2 * HOUR).toISOString(),
    closeBeforeHours: 12,
    items: [
      {
        _id: 'item-1', title: 'Budget', description: 'Zahlen', createdBy: 'creator-id', author: 'Clara',
        completed: false, pinned: false, upvotes: [], imageUrls: [], comments: [], poll: poll(),
        location: { name: 'Büro', lat: 52.5, lng: 13.4, _id: 'loc-1' },
      },
      {
        _id: 'item-2', title: 'Urlaub', createdBy: 'user-2', author: 'Max', completed: false, pinned: false,
        transferredTo: { toUserId: 'creator-id', toUserName: 'Clara', fromUserId: 'user-2', fromUserName: 'Max', status: 'pending', transferredAt: new Date() },
      },
    ],
    attendees: [
      { id: 'creator-id', name: 'Clara' },
      { id: 'user-2', name: 'Max' },
    ],
    auditLogs: [],
    markModified: vi.fn(),
    ...overrides,
  };
  agenda.save = vi.fn(() => Promise.resolve(agenda));
  return agenda;
}

/** A copy of the stored items, the way the browser sends them back (dates as strings). */
const sentItems = (agenda: any) => JSON.parse(JSON.stringify(agenda.items));

let agenda: any;
beforeEach(() => {
  vi.clearAllMocks();
  agenda = makeAgenda();
  store.agendas = [agenda];
});

const put = (body: any) => request(app).put(`/api/agendas/${ID}`).send(body);

describe('Closed agenda: date changes', () => {
  it('a participant cannot move the date of a closed agenda', async () => {
    const later = new Date(Date.now() + 10 * 24 * HOUR).toISOString();
    const res = await put({ date: later, ...GUEST });
    expect(res.status).toBe(403);
    expect(res.body.message).toContain('Nur der Ersteller');
    expect(agenda.save).not.toHaveBeenCalled();
  });

  it('the loophole is closed: after a refused date change items still cannot be added', async () => {
    const later = new Date(Date.now() + 10 * 24 * HOUR).toISOString();
    await put({ date: later, ...GUEST });
    const add = await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'Nachzügler', ...GUEST });
    expect(add.status).toBe(403);
  });

  it('the creator can move the date, but the agenda stays closed', async () => {
    const later = new Date(Date.now() + 10 * 24 * HOUR).toISOString();
    const res = await put({ date: later, ...CREATOR });
    expect(res.status).toBe(200);
    expect(agenda.date).toBe(later);
    expect(agenda.isManuallyClosed).toBe(true);
    expect(agenda.auditLogs.at(-1).details).toContain('Agenda bleibt geschlossen');

    const add = await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'Nachzügler', ...GUEST });
    expect(add.status).toBe(403);
  });

  it('the creator can reschedule and reopen explicitly in one step', async () => {
    const later = new Date(Date.now() + 10 * 24 * HOUR).toISOString();
    const res = await put({ date: later, isManuallyClosed: false, ...CREATOR });
    expect(res.status).toBe(200);
    expect(agenda.isManuallyClosed).toBe(false);
    const add = await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'Wieder offen', ...GUEST });
    expect(add.status).toBe(201);
  });

  it('a shorter deadline set by the creator does not reopen a closed agenda either', async () => {
    const res = await put({ closeBeforeHours: 0, ...CREATOR });
    expect(res.status).toBe(200);
    expect(agenda.isManuallyClosed).toBe(true);
  });

  it('a manually closed agenda stays closed when the creator moves the date', async () => {
    agenda.isManuallyClosed = true;
    agenda.date = new Date(Date.now() + 5 * 24 * HOUR).toISOString();
    const res = await put({ date: new Date(Date.now() + 9 * 24 * HOUR).toISOString(), ...CREATOR });
    expect(res.status).toBe(200);
    expect(agenda.isManuallyClosed).toBe(true);
  });

  it('an open agenda can still be rescheduled by anyone', async () => {
    agenda.date = new Date(Date.now() + 5 * 24 * HOUR).toISOString();
    const later = new Date(Date.now() + 9 * 24 * HOUR).toISOString();
    const res = await put({ date: later, ...GUEST });
    expect(res.status).toBe(200);
    expect(agenda.date).toBe(later);
    expect(agenda.isManuallyClosed).toBeUndefined();
  });

  it('other details (title) stay editable when closed', async () => {
    const res = await put({ title: 'Neuer Titel', ...GUEST });
    expect(res.status).toBe(200);
    expect(agenda.title).toBe('Neuer Titel');
  });
});

describe('Closed agenda: items via PUT /:id', () => {
  it.each([
    ['title', (i: any) => { i.title = 'Anders'; }],
    ['description', (i: any) => { i.description = 'Neu'; }],
    ['image', (i: any) => { i.imageUrl = 'https://example.com/a.png'; }],
    ['image list', (i: any) => { i.imageUrls = ['https://example.com/b.png']; }],
    ['location', (i: any) => { i.location = { name: 'Kneipe', lat: 1, lng: 2 }; }],
    ['poll question', (i: any) => { i.poll.question = 'Was anderes?'; }],
    ['poll options', (i: any) => { i.poll.options.push({ id: 'c', text: 'Döner', votes: [] }); }],
    ['removed poll', (i: any) => { delete i.poll; }],
  ])('rejects a changed %s', async (_label, change) => {
    const items = sentItems(agenda);
    change(items[0]);
    const res = await put({ items, ...CREATOR });
    expect(res.status).toBe(403);
    expect(res.body.message).toContain('geschlossen');
    expect(agenda.save).not.toHaveBeenCalled();
  });

  it('rejects new items and deleted items, even from the creator', async () => {
    const added = [...sentItems(agenda), { title: 'Neu' }];
    expect((await put({ items: added, ...CREATOR })).status).toBe(403);
    const removed = sentItems(agenda).slice(1);
    const res = await put({ items: removed, ...CREATOR });
    expect(res.status).toBe(403);
    expect(res.body.message).toContain('gelöscht');
  });

  it('rejects an item with an unknown id', async () => {
    const items = sentItems(agenda);
    items[1]._id = 'fremd';
    expect((await put({ items, ...GUEST })).status).toBe(403);
  });

  it('keeps meeting actions possible: done, pinned, likes, votes, comments, durations', async () => {
    const items = sentItems(agenda);
    items[0].completed = true;
    items[0].pinned = true;
    items[0].upvotes = ['user-2'];
    items[0].poll.options[0].votes = ['user-2'];
    items[0].comments = [{ id: 'c1', author: 'Max', text: 'Notiz' }];
    items[0].durationSeconds = 120;
    const res = await put({ items, liveMeetingActive: true, liveMeetingStatus: 'in_progress', ...GUEST });
    expect(res.status).toBe(200);
    expect(agenda.items[0].completed).toBe(true);
    expect(agenda.items[0].poll.options[0].votes).toEqual(['user-2']);
  });

  it('allows answering an open transfer, not starting or withdrawing others', async () => {
    const accepted = sentItems(agenda);
    accepted[1].transferredTo.status = 'accepted';
    expect((await put({ items: accepted, ...CREATOR })).status).toBe(200);

    agenda = makeAgenda();
    store.agendas = [agenda];
    const declined = sentItems(agenda);
    delete declined[1].transferredTo;
    expect((await put({ items: declined, ...CREATOR })).status).toBe(200);

    agenda = makeAgenda();
    store.agendas = [agenda];
    const started = sentItems(agenda);
    started[0].transferredTo = { toUserId: 'user-2', toUserName: 'Max', status: 'pending' };
    expect((await put({ items: started, ...CREATOR })).status).toBe(403);

    agenda = makeAgenda();
    store.agendas = [agenda];
    const redirected = sentItems(agenda);
    redirected[1].transferredTo = { toUserId: 'user-3', toUserName: 'Tom', status: 'accepted' };
    expect((await put({ items: redirected, ...GUEST })).status).toBe(403);
  });

  it('does not let standard items be toggled while closed', async () => {
    const res = await put({ includeStandardItems: true, ...CREATOR });
    expect(res.status).toBe(403);
  });

  it('lifts the lock when the creator reopens in the same request', async () => {
    agenda.isManuallyClosed = true;
    agenda.date = new Date(Date.now() + 5 * 24 * HOUR).toISOString();
    const items = [...sentItems(agenda), { title: 'Neu' }];
    const res = await put({ isManuallyClosed: false, items, ...CREATOR });
    expect(res.status).toBe(200);
  });

  it('leaves open agendas fully editable', async () => {
    agenda.date = new Date(Date.now() + 5 * 24 * HOUR).toISOString();
    const items = sentItems(agenda);
    items[0].title = 'Anders';
    expect((await put({ items, ...CREATOR })).status).toBe(200);
    expect(agenda.items[0].title).toBe('Anders');
  });
});

describe('Closed agenda: item routes', () => {
  const putItem = (itemId: string, body: any) => request(app).put(`/api/agendas/${ID}/items/${itemId}`).send(body);

  it('PUT /:id/items/:itemId rejects content changes', async () => {
    const res = await putItem('item-1', { title: 'Anders', ...CREATOR });
    expect(res.status).toBe(403);
    expect(agenda.items[0].title).toBe('Budget');
    expect((await putItem('item-1', { description: 'x' })).status).toBe(403);
    expect((await putItem('item-1', { poll: { question: 'Neu', options: [{ id: 'z', text: 'Z' }] } })).status).toBe(403);
  });

  it('PUT /:id/items/:itemId still records meeting actions', async () => {
    const res = await putItem('item-1', { completed: true, pinned: true, upvotes: ['user-2'], durationSeconds: 30, ...GUEST });
    expect(res.status).toBe(200);
    expect(agenda.items[0].completed).toBe(true);
    const votes = poll();
    votes.options[1].votes = ['user-2'];
    expect((await putItem('item-1', { poll: votes, ...GUEST })).status).toBe(200);
  });

  it('DELETE /:id/items/:itemId is refused, even for the creator', async () => {
    const res = await request(app).delete(`/api/agendas/${ID}/items/item-1`).send(CREATOR);
    expect(res.status).toBe(403);
    expect(agenda.items).toHaveLength(2);
  });

  it('item routes work normally on an open agenda', async () => {
    agenda.date = new Date(Date.now() + 5 * 24 * HOUR).toISOString();
    expect((await putItem('item-1', { title: 'Anders', ...CREATOR })).status).toBe(200);
  });
});

describe('findClosedItemChange', () => {
  it('ignores representation differences of unchanged items', () => {
    const stored = [{ _id: { toString: () => 'x' }, title: 'A', imageUrls: [], location: { name: 'Ort', lat: 1, lng: 2, _id: 'l' }, poll: { options: [] } }];
    const sent = [{ _id: 'x', title: 'A', description: '', location: { name: 'Ort', lat: 1, lng: 2 } }];
    expect(findClosedItemChange(stored, sent)).toBeNull();
  });
});
