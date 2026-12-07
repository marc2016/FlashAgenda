import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { getTotpCode } from '../src/services/totpService';
import { resetVerifyFailures } from '../src/routes/agenda';

// Stateful in-memory stand-in for the Agenda model. Queries are thenable and chainable
// (sort/limit/select), like Mongoose queries, so every route can await them either way.
const db = vi.hoisted(() => {
  const state: {
    agendas: any[];
    findResult: ((filter: any) => any[]) | null;
    failNext: string | null;
    saveError: any;
  } = { agendas: [], findResult: null, failNext: null, saveError: null };

  const makeQuery = (producer: () => any) => {
    const q: any = {
      sort: () => q,
      limit: () => q,
      select: () => q,
      then: (resolve: any, reject: any) => {
        try {
          return Promise.resolve(producer()).then(resolve, reject);
        } catch (err) {
          return Promise.reject(err).then(resolve, reject);
        }
      }
    };
    return q;
  };

  const maybeFail = (op: string) => {
    if (state.failNext === op) {
      state.failNext = null;
      throw new Error(`${op} failed`);
    }
  };

  return { state, makeQuery, maybeFail };
});

vi.mock('../src/models/Agenda', () => {
  const MockAgenda: any = function (data: any) {
    const doc = {
      _id: '507f1f77bcf86cd7994390aa',
      items: [],
      attendees: [],
      auditLogs: [],
      ...data,
      markModified: vi.fn(),
      save: vi.fn(function (this: any) {
        if (db.state.saveError) return Promise.reject(db.state.saveError);
        return Promise.resolve(this);
      })
    };
    return doc;
  };
  MockAgenda.findById = vi.fn((id: string) =>
    db.makeQuery(() => {
      db.maybeFail('findById');
      return db.state.agendas.find((a) => a._id === id) || null;
    })
  );
  MockAgenda.findOne = vi.fn((filter: any) =>
    db.makeQuery(() => {
      db.maybeFail('findOne');
      const code = filter?.['attendees.securityCode'];
      return db.state.agendas.find((a) => (a.attendees || []).some((att: any) => att.securityCode === code)) || null;
    })
  );
  MockAgenda.find = vi.fn((filter: any) =>
    db.makeQuery(() => {
      db.maybeFail('find');
      return db.state.findResult ? db.state.findResult(filter) : [...db.state.agendas];
    })
  );
  return { default: MockAgenda };
});

const broadcast = vi.hoisted(() => vi.fn());
vi.mock('../src/services/socketService', () => ({ broadcastAgendaEvent: broadcast }));

const ID = '507f1f77bcf86cd799439011';
const OTHER_ID = '507f1f77bcf86cd799439012';
const GUID = '550e8400-e29b-41d4-a716-446655440000';

function makeAgenda(overrides: any = {}) {
  const agenda: any = {
    _id: ID,
    title: 'Teamrunde',
    createdBy: 'creator-id',
    isArchived: false,
    date: undefined,
    items: [
      { _id: 'item-1', title: 'Budget', createdBy: 'creator-id', author: 'Clara', completed: false, pinned: false },
      { _id: 'item-2', title: 'Urlaub', createdBy: 'user-2', author: 'Max', completed: false, pinned: false }
    ],
    attendees: [
      { id: 'creator-id', name: 'Clara', isRegistered: true, securityCode: '1111', secretGuid: GUID, cardColor: '#111' },
      { id: 'user-2', name: 'Max', isRegistered: false }
    ],
    auditLogs: [],
    markModified: vi.fn(),
    ...overrides
  };
  agenda.save = vi.fn(() => {
    if (db.state.saveError) {
      const err = db.state.saveError;
      db.state.saveError = null;
      return Promise.reject(err);
    }
    return Promise.resolve(agenda);
  });
  return agenda;
}

let agenda: any;
const silence = () => vi.spyOn(console, 'error').mockImplementation(() => {});

beforeEach(() => {
  vi.clearAllMocks();
  resetVerifyFailures();
  db.state.findResult = null;
  db.state.failNext = null;
  db.state.saveError = null;
  agenda = makeAgenda();
  db.state.agendas = [agenda];
});

describe('GET /api/agendas/user-agendas', () => {
  it('returns an empty list without any identifier', async () => {
    const res = await request(app).get('/api/agendas/user-agendas');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns slim summaries without secrets for a user id', async () => {
    const res = await request(app).get('/api/agendas/user-agendas').query({ user: 'creator-id' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Teamrunde');
    expect(JSON.stringify(res.body)).not.toContain('1111');
    expect(JSON.stringify(res.body)).not.toContain(GUID);
  });

  it('builds an ObjectId condition for ObjectId-like ids and escapes names', async () => {
    const Agenda = (await import('../src/models/Agenda')).default as any;
    await request(app).get('/api/agendas/user-agendas').query({ user: OTHER_ID, name: 'a.b*' });
    const filter = Agenda.find.mock.calls[0][0];
    expect(filter.$or).toHaveLength(5);
    const nameRegex = filter.$or.find((c: any) => c['attendees.name'])['attendees.name'].$regex as RegExp;
    expect(nameRegex.test('A.B*')).toBe(true);
    expect(nameRegex.test('axbb')).toBe(false);
  });

  it('adds agendas matched by a live TOTP code from the x-user-code header', async () => {
    const totpAgenda = makeAgenda({ _id: OTHER_ID, title: 'TOTP-Agenda' });
    db.state.findResult = (filter) => (filter.$or ? [] : [totpAgenda]);
    const res = await request(app).get('/api/agendas/user-agendas').set('x-user-code', getTotpCode(GUID).code);
    expect(res.status).toBe(200);
    expect(res.body.map((a: any) => a.title)).toEqual(['TOTP-Agenda']);
  });

  it('does not list an agenda twice when code and TOTP both match', async () => {
    db.state.findResult = () => [agenda];
    const res = await request(app).get('/api/agendas/user-agendas').query({ code: getTotpCode(GUID).code });
    expect(res.body).toHaveLength(1);
  });

  it('ignores TOTP agendas whose secret does not match', async () => {
    const totpAgenda = makeAgenda({ _id: OTHER_ID });
    db.state.findResult = (filter) => (filter.$or ? [] : [totpAgenda]);
    const res = await request(app).get('/api/agendas/user-agendas').query({ code: '000000' });
    expect(res.body).toEqual([]);
  });

  it('returns 500 on database errors', async () => {
    const spy = silence();
    db.state.failNext = 'find';
    const res = await request(app).get('/api/agendas/user-agendas').query({ user: 'x' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('POST /api/agendas/login-by-code', () => {
  it('requires a code', async () => {
    const res = await request(app).post('/api/agendas/login-by-code').send({});
    expect(res.status).toBe(400);
  });

  it('logs in by static security code', async () => {
    const res = await request(app).post('/api/agendas/login-by-code').send({ code: ' 1111 ' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: 'creator-id', name: 'Clara', securityCode: '1111', isRegistered: true });
  });

  it('logs in by live TOTP code', async () => {
    agenda.attendees[0].securityCode = '9999';
    const res = await request(app).post('/api/agendas/login-by-code').send({ code: getTotpCode(GUID, 300).code });
    expect(res.status).toBe(200);
    expect(res.body.user.secretGuid).toBe(GUID);
  });

  it('falls back to scanning recent agendas', async () => {
    const legacy = makeAgenda({ _id: OTHER_ID, attendees: [{ _id: 'mongo-77', name: 'Lea', securityCode: '4242' }] });
    let call = 0;
    db.state.findResult = () => (call++ === 0 ? [] : [legacy]);
    const Agenda = (await import('../src/models/Agenda')).default as any;
    Agenda.findOne.mockReturnValueOnce(db.makeQuery(() => null));
    const res = await request(app).post('/api/agendas/login-by-code').send({ code: '4242' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: 'mongo-77', _id: 'mongo-77', name: 'Lea', email: '' });
  });

  it('returns 404 for unknown codes', async () => {
    const res = await request(app).post('/api/agendas/login-by-code').send({ code: '0000' });
    expect(res.status).toBe(404);
  });

  it('returns 500 on database errors', async () => {
    const spy = silence();
    db.state.failNext = 'findOne';
    const res = await request(app).post('/api/agendas/login-by-code').send({ code: '1234' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('GET /api/agendas/user-stats', () => {
  it('returns zeros without identifier', async () => {
    const res = await request(app).get('/api/agendas/user-stats');
    expect(res.body).toEqual({ agendasCount: 0, totalItemsContributed: 0 });
  });

  it('counts agendas and items by id', async () => {
    const res = await request(app).get('/api/agendas/user-stats').query({ user: 'user-2' });
    expect(res.body).toEqual({ agendasCount: 1, totalItemsContributed: 1 });
  });

  it('counts items by author name case-insensitively', async () => {
    const res = await request(app).get('/api/agendas/user-stats').query({ name: 'clara', user: OTHER_ID });
    expect(res.body.totalItemsContributed).toBe(1);
  });

  it('returns 500 on database errors', async () => {
    const spy = silence();
    db.state.failNext = 'find';
    const res = await request(app).get('/api/agendas/user-stats').query({ user: 'x' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('GET /api/agendas/user-achievements', () => {
  it('evaluates an empty profile without identifier', async () => {
    const res = await request(app).get('/api/agendas/user-achievements');
    expect(res.status).toBe(200);
    expect(res.body).toBeTypeOf('object');
  });

  it('evaluates achievements for a known person (by id and by name)', async () => {
    const byId = await request(app).get('/api/agendas/user-achievements').query({ user: 'creator-id' });
    const byName = await request(app).get('/api/agendas/user-achievements').query({ name: 'max', hasAvatar: 'true' });
    expect(byId.status).toBe(200);
    expect(byName.status).toBe(200);
  });

  it('returns 500 on database errors', async () => {
    const spy = silence();
    db.state.failNext = 'find';
    const res = await request(app).get('/api/agendas/user-achievements').query({ user: OTHER_ID });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('PUT /api/agendas/user-profile', () => {
  it('requires userId or oldName', async () => {
    const res = await request(app).put('/api/agendas/user-profile').send({ name: 'X' });
    expect(res.status).toBe(400);
  });

  it('updates the profile by id across agendas', async () => {
    const res = await request(app).put('/api/agendas/user-profile').send({
      userId: 'user-2', email: 'max@x.de', avatarUrl: 'a.png', cardColor: '#222', pinnedAchievements: ['a']
    });
    expect(res.status).toBe(200);
    expect(agenda.attendees[1]).toMatchObject({ email: 'max@x.de', avatarUrl: 'a.png', cardColor: '#222', pinnedAchievements: ['a'] });
    expect(agenda.save).toHaveBeenCalled();
  });

  it('renames by old name and rewrites item authors', async () => {
    const res = await request(app).put('/api/agendas/user-profile').send({ oldName: ' max ', name: 'Maximilian' });
    expect(res.status).toBe(200);
    expect(agenda.attendees[1].name).toBe('Maximilian');
    expect(agenda.items[1].author).toBe('Maximilian');
    expect(agenda.items[0].author).toBe('Clara');
  });

  it('matches ObjectId-like ids against the Mongo _id', async () => {
    agenda.attendees.push({ _id: { toString: () => OTHER_ID }, name: 'Ohne Id' });
    await request(app).put('/api/agendas/user-profile').send({ userId: OTHER_ID, email: 'o@x.de' });
    expect(agenda.attendees[2].email).toBe('o@x.de');
  });

  it('does not save agendas without a matching person', async () => {
    await request(app).put('/api/agendas/user-profile').send({ userId: 'nobody', name: 'X' });
    expect(agenda.save).not.toHaveBeenCalled();
  });

  it('returns 500 on database errors', async () => {
    const spy = silence();
    db.state.failNext = 'find';
    const res = await request(app).put('/api/agendas/user-profile').send({ userId: 'x' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('GET /api/agendas/:id and sub-resources', () => {
  it('rejects invalid ids', async () => {
    expect((await request(app).get('/api/agendas/kaputt')).status).toBe(400);
    expect((await request(app).get('/api/agendas/kaputt/audits')).status).toBe(400);
    expect((await request(app).get('/api/agendas/kaputt/achievements')).status).toBe(400);
  });

  it('returns 404 for unknown agendas', async () => {
    expect((await request(app).get(`/api/agendas/${OTHER_ID}`)).status).toBe(404);
    expect((await request(app).get(`/api/agendas/${OTHER_ID}/audits`)).status).toBe(404);
    expect((await request(app).get(`/api/agendas/${OTHER_ID}/achievements`)).status).toBe(404);
  });

  it('fills missing secrets of registered people and still answers when saving fails', async () => {
    const spy = silence();
    agenda.attendees[0] = { id: 'creator-id', name: 'Clara', isRegistered: true };
    db.state.saveError = new Error('save failed');
    const res = await request(app).get(`/api/agendas/${ID}`);
    expect(res.status).toBe(200);
    expect(agenda.attendees[0].securityCode).toMatch(/^\d{4}$/);
    expect(agenda.attendees[0].secretGuid).toBeTruthy();
    spy.mockRestore();
  });

  it('returns 500 when loading fails', async () => {
    const spy = silence();
    db.state.failNext = 'findById';
    expect((await request(app).get(`/api/agendas/${ID}`)).status).toBe(500);
    db.state.failNext = 'findById';
    expect((await request(app).get(`/api/agendas/${ID}/audits`)).status).toBe(500);
    db.state.failNext = 'findById';
    expect((await request(app).get(`/api/agendas/${ID}/achievements`)).status).toBe(500);
    spy.mockRestore();
  });

  it('returns audit logs newest first', async () => {
    agenda.auditLogs = [
      { action: 'alt', timestamp: '2026-01-01T00:00:00Z' },
      { action: 'neu', timestamp: '2026-06-01T00:00:00Z' }
    ];
    const res = await request(app).get(`/api/agendas/${ID}/audits`);
    expect(res.body.map((l: any) => l.action)).toEqual(['neu', 'alt']);
  });

  it('returns an empty audit list when none exist', async () => {
    agenda.auditLogs = undefined;
    const res = await request(app).get(`/api/agendas/${ID}/audits`);
    expect(res.body).toEqual([]);
  });

  it('evaluates agenda achievements', async () => {
    const res = await request(app).get(`/api/agendas/${ID}/achievements`).query({ user: 'creator-id', name: 'Clara' });
    expect(res.status).toBe(200);
  });
});

describe('POST /api/agendas', () => {
  it('creates an agenda with defaults and a creation audit entry', async () => {
    const res = await request(app).post('/api/agendas').send({});
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Neue Agenda');
    expect(res.body.auditLogs[0]).toMatchObject({ action: 'Agenda erstellt', user: 'Ersteller' });
    expect(res.body.includeStandardItems).toBe(false);
  });

  it('adds standard items when requested', async () => {
    const res = await request(app).post('/api/agendas').send({ title: 'Mit Standard', userName: 'Clara', includeStandardItems: true });
    expect(res.status).toBe(201);
    expect(res.body.items.some((i: any) => i.systemKey === 'next_meeting')).toBe(true);
  });

  it('returns 500 when saving fails', async () => {
    const spy = silence();
    db.state.saveError = new Error('nope');
    const res = await request(app).post('/api/agendas').send({ title: 'X' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('PUT /api/agendas/:id/archive', () => {
  it('rejects invalid ids and non-boolean values', async () => {
    expect((await request(app).put('/api/agendas/kaputt/archive').send({ archived: true })).status).toBe(400);
    expect((await request(app).put(`/api/agendas/${ID}/archive`).send({ archived: 'ja' })).status).toBe(400);
  });

  it('returns 404 for unknown agendas', async () => {
    const res = await request(app).put(`/api/agendas/${OTHER_ID}/archive`).send({ archived: true, userId: 'creator-id' });
    expect(res.status).toBe(404);
  });

  it('returns 500 when saving fails', async () => {
    const spy = silence();
    db.state.saveError = new Error('x');
    const res = await request(app).put(`/api/agendas/${ID}/archive`).send({ archived: true, userId: 'creator-id' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('PUT /api/agendas/:id', () => {
  const put = (body: any, id = ID) => request(app).put(`/api/agendas/${id}`).send(body);

  it('rejects invalid ids, unknown and archived agendas', async () => {
    expect((await put({}, 'kaputt')).status).toBe(400);
    expect((await put({}, OTHER_ID)).status).toBe(404);
    agenda.isArchived = true;
    expect((await put({ title: 'x' })).status).toBe(403);
  });

  it('only lets the creator change closing settings', async () => {
    const denied = await put({ isManuallyClosed: true, userId: 'user-2' });
    expect(denied.status).toBe(403);
    const ok = await put({ isManuallyClosed: true, userId: 'creator-id', userName: 'Clara' });
    expect(ok.status).toBe(200);
    expect(agenda.auditLogs.at(-1).details).toContain('manuell geschlossen');
  });

  it('logs reopening and standard item toggling', async () => {
    agenda.isManuallyClosed = true;
    const res = await put({ isManuallyClosed: false, includeStandardItems: true, userId: 'creator-id' });
    expect(res.status).toBe(200);
    expect(agenda.auditLogs.at(-1).details).toContain('manuell wieder geöffnet');
    expect(agenda.auditLogs.at(-1).details).toContain('Standardpunkte aktiviert');
    expect(agenda.items.some((i: any) => i.systemKey === 'next_meeting')).toBe(true);
  });

  it('sets createdBy on legacy agendas without creator', async () => {
    agenda.createdBy = undefined;
    await put({ createdBy: 'neu-id' });
    expect(agenda.createdBy).toBe('neu-id');
  });

  it('logs title, date and location changes and broadcasts the update', async () => {
    const res = await put({ title: 'Neu', date: '2030-01-01', location: { name: 'Büro' }, userName: 'Clara' });
    expect(res.status).toBe(200);
    const details = agenda.auditLogs.at(-1).details;
    expect(details).toContain('Titel von "Teamrunde" zu "Neu" geändert');
    expect(details).toContain('Datum geändert');
    expect(details).toContain('Ort zu "Büro" geändert');
    expect(broadcast).toHaveBeenCalledWith(ID, 'agenda_updated', expect.anything());
  });

  it('blocks new items once the agenda is closed', async () => {
    agenda.isManuallyClosed = true;
    const res = await put({ items: [...agenda.items, { title: 'Neu' }] });
    expect(res.status).toBe(403);
  });

  it('logs added items', async () => {
    const res = await put({ items: [...agenda.items, { title: 'Neu', author: 'Max' }], userId: 'creator-id' });
    expect(res.status).toBe(200);
    expect(agenda.auditLogs.at(-1)).toMatchObject({ action: 'Agendapunkt erstellt', user: 'Max' });
  });

  it('lets item owners delete their own items', async () => {
    const res = await put({ items: [agenda.items[0]], userId: 'user-2', userName: 'Max' });
    expect(res.status).toBe(200);
    expect(agenda.auditLogs.at(-1).action).toBe('Agendapunkt gelöscht');
  });

  it('forbids deleting items of others', async () => {
    const res = await put({ items: [agenda.items[1]], userId: 'user-2', userName: 'Max' });
    expect(res.status).toBe(403);
  });

  it('lets the accepted recipient delete a transferred item, but not the original author', async () => {
    agenda.items[1].transferredTo = { toUserId: 'user-3', toUserName: 'Lea', status: 'accepted' };
    expect((await put({ items: [agenda.items[0]], userId: 'user-2', userName: 'Max' })).status).toBe(403);
    expect((await put({ items: [agenda.items[0]], userName: 'lea' })).status).toBe(200);
  });

  it('skips the ownership check for items without owner', async () => {
    agenda.items[1] = { _id: 'item-2', title: 'Herrenlos' };
    expect((await put({ items: [agenda.items[0]], userId: 'user-2' })).status).toBe(200);
  });

  it('logs every kind of item change', async () => {
    const changed = [
      {
        ...agenda.items[0],
        title: 'Budget 2027',
        description: 'Neu',
        imageUrl: 'https://x/img.png',
        location: { name: 'Raum 1' },
        completed: true,
        pinned: true,
        upvotes: ['u1'],
        poll: { question: '?' }
      },
      { ...agenda.items[1] },
      { title: 'ohne id' }
    ];
    // Same length: the third (new, id-less) item replaces nothing, so drop one old item.
    const res = await put({ items: [changed[0], changed[1]], userName: 'Clara' });
    expect(res.status).toBe(200);
    const actions = agenda.auditLogs.map((l: any) => l.action);
    expect(actions).toEqual(expect.arrayContaining([
      'Agendapunkt bearbeitet', 'Agendapunkt Status', 'Agendapunkt Anpinnen', 'Agendapunkt Gelikt', 'Abstimmung'
    ]));
    expect(agenda.auditLogs.filter((l: any) => l.action === 'Agendapunkt bearbeitet')).toHaveLength(4);
  });

  it('logs attendance changes', async () => {
    await put({ attendees: [{ id: 'creator-id', name: 'Clara', attendanceStatus: 'present' }, { id: 'user-2', name: 'Max', attendanceStatus: 'absent' }] });
    const details = agenda.auditLogs.filter((l: any) => l.action === 'Anwesenheit geändert').map((l: any) => l.details);
    expect(details).toEqual(['Teilnehmer "Clara" als anwesend markiert.', 'Teilnehmer "Max" als abwesend markiert.']);
  });

  it('keeps stored secrets when a client sends an attendee list', async () => {
    await put({ attendees: [{ id: 'creator-id', name: 'Clara', securityCode: '0000', secretGuid: 'evil' }] });
    expect(agenda.attendees[0]).toMatchObject({ securityCode: '1111', secretGuid: GUID, isRegistered: true });
  });

  it('blocks standard item changes during a live meeting', async () => {
    agenda.liveMeetingActive = true;
    const res = await put({ includeStandardItems: true, userId: 'creator-id' });
    expect(res.status).toBe(400);
  });

  it('allows ending a live meeting together with sort changes', async () => {
    agenda.liveMeetingActive = true;
    agenda.sortMode = 'date';
    const res = await put({ liveMeetingActive: false, sortMode: 'votes' });
    expect(res.status).toBe(200);
    expect(agenda.sortMode).toBe('votes');
  });

  it('retries once on a VersionError with a freshly loaded agenda', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const err: any = new Error('version');
    err.name = 'VersionError';
    db.state.saveError = err;
    const res = await put({ title: 'Nach Retry', attendees: [{ id: 'creator-id', name: 'Clara' }], items: agenda.items, includeStandardItems: false, auditLogs: [], userId: 'creator-id' });
    expect(res.status).toBe(200);
    expect(agenda.save).toHaveBeenCalledTimes(2);
    expect(agenda.title).toBe('Nach Retry');
    expect(agenda.attendees[0].securityCode).toBe('1111');
    spy.mockRestore();
  });

  it('returns 500 for other save errors', async () => {
    const spy = silence();
    db.state.saveError = new Error('disk full');
    const res = await put({ title: 'x' });
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});

describe('attendee routes', () => {
  it('POST /attendees: 404 for unknown agendas and 403 for archived ones', async () => {
    expect((await request(app).post(`/api/agendas/${OTHER_ID}/attendees`).send({ name: 'X' })).status).toBe(404);
    agenda.isArchived = true;
    expect((await request(app).post(`/api/agendas/${ID}/attendees`).send({ name: 'X' })).status).toBe(403);
  });

  it('POST /attendees: rejoining updates lastSeen and avatar but never secrets', async () => {
    const res = await request(app).post(`/api/agendas/${ID}/attendees`).send({ name: ' clara ', avatarUrl: 'neu.png', securityCode: '0000' });
    expect(res.status).toBe(200);
    expect(agenda.attendees).toHaveLength(2);
    expect(agenda.attendees[0]).toMatchObject({ avatarUrl: 'neu.png', securityCode: '1111' });
    expect(agenda.auditLogs.at(-1).action).toBe('Person wieder beigetreten');
  });

  it('POST /attendees: a self-registering device keeps its own valid secrets', async () => {
    const res = await request(app).post(`/api/agendas/${ID}/attendees`).send({
      name: 'Lea', id: 'lea-id', isRegistered: true, securityCode: '4321', secretGuid: 'lea-guid', email: 'l@x.de', cardColor: '#333', avatarUrl: 'l.png'
    });
    expect(res.status).toBe(201);
    expect(agenda.attendees[2]).toMatchObject({ id: 'lea-id', isRegistered: true, securityCode: '4321', secretGuid: 'lea-guid', email: 'l@x.de', cardColor: '#333', avatarUrl: 'l.png' });
  });

  it('POST /attendees: an invalid own code is replaced by a generated one', async () => {
    await request(app).post(`/api/agendas/${ID}/attendees`).send({ name: 'Lea', isRegistered: true, securityCode: '12' });
    expect(agenda.attendees[2].securityCode).toMatch(/^\d{4}$/);
    expect(agenda.attendees[2].securityCode).not.toBe('12');
    expect(agenda.attendees[2].secretGuid).toBeTruthy();
  });

  it('POST /attendees: people added for others start unregistered, unnamed ones as "Unbekannt"', async () => {
    await request(app).post(`/api/agendas/${ID}/attendees`).send({ securityCode: '1234' });
    expect(agenda.attendees[2]).toMatchObject({ name: 'Unbekannt', isRegistered: false });
    expect(agenda.attendees[2].securityCode).toBeUndefined();
  });

  it('POST /attendees: returns 500 when saving fails', async () => {
    const spy = silence();
    db.state.saveError = new Error('x');
    expect((await request(app).post(`/api/agendas/${ID}/attendees`).send({ name: 'Neu' })).status).toBe(500);
    spy.mockRestore();
  });

  it('verify: 404 for invalid/unknown agenda and unknown person', async () => {
    expect((await request(app).post('/api/agendas/kaputt/attendees/x/verify').send({ code: '1' })).status).toBe(404);
    expect((await request(app).post(`/api/agendas/${ID}/attendees/nobody/verify`).send({ code: '1' })).status).toBe(404);
  });

  it('verify: returns the own secrets for a valid code', async () => {
    const res = await request(app).post(`/api/agendas/${ID}/attendees/creator-id/verify`).send({ code: '1111' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ securityCode: '1111', secretGuid: GUID, cardColor: '#111' });
  });

  it('verify: locks the person after too many failures', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post(`/api/agendas/${ID}/attendees/creator-id/verify`).send({ code: '0000' })).status).toBe(401);
    }
    const res = await request(app).post(`/api/agendas/${ID}/attendees/creator-id/verify`).send({ code: '1111' });
    expect(res.status).toBe(429);
  });

  it('verify: returns 500 when saving fails', async () => {
    const spy = silence();
    db.state.saveError = new Error('x');
    expect((await request(app).post(`/api/agendas/${ID}/attendees/creator-id/verify`).send({ code: '1111' })).status).toBe(500);
    spy.mockRestore();
  });

  it('claim: 404/403/409 guards', async () => {
    expect((await request(app).post('/api/agendas/kaputt/attendees/user-2/claim')).status).toBe(404);
    expect((await request(app).post(`/api/agendas/${ID}/attendees/nobody/claim`)).status).toBe(404);
    expect((await request(app).post(`/api/agendas/${ID}/attendees/creator-id/claim`)).status).toBe(409);
    agenda.isArchived = true;
    expect((await request(app).post(`/api/agendas/${ID}/attendees/user-2/claim`)).status).toBe(403);
  });

  it('claim: registers the person with own or generated secrets', async () => {
    const res = await request(app).post(`/api/agendas/${ID}/attendees/user-2/claim`).send({ securityCode: '5678', secretGuid: 'own-guid' });
    expect(res.status).toBe(200);
    expect(agenda.attendees[1]).toMatchObject({ isRegistered: true, securityCode: '5678', secretGuid: 'own-guid' });
    expect(agenda.auditLogs.at(-1).action).toBe('Person übernommen');
    expect(broadcast).toHaveBeenCalled();
  });

  it('claim: generates secrets when none are given', async () => {
    await request(app).post(`/api/agendas/${ID}/attendees/user-2/claim`).send({ securityCode: 'abcd' });
    expect(agenda.attendees[1].securityCode).toMatch(/^\d{4}$/);
    expect(agenda.attendees[1].secretGuid).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('claim: returns 500 when saving fails', async () => {
    const spy = silence();
    db.state.saveError = new Error('x');
    expect((await request(app).post(`/api/agendas/${ID}/attendees/user-2/claim`)).status).toBe(500);
    spy.mockRestore();
  });

  it('ping: updates lastSeen by id or name', async () => {
    const byId = await request(app).put(`/api/agendas/${ID}/attendees/user-2/ping`);
    expect(byId.status).toBe(200);
    expect(agenda.attendees[1].lastSeen).toBeInstanceOf(Date);
    const byName = await request(app).put(`/api/agendas/${ID}/attendees/Clara/ping`);
    expect(byName.status).toBe(200);
  });

  it('ping: 404 for unknown agenda or person, 500 on errors', async () => {
    const spy = silence();
    expect((await request(app).put(`/api/agendas/${OTHER_ID}/attendees/user-2/ping`)).status).toBe(404);
    expect((await request(app).put(`/api/agendas/${ID}/attendees/nobody/ping`)).status).toBe(404);
    db.state.saveError = new Error('x');
    expect((await request(app).put(`/api/agendas/${ID}/attendees/user-2/ping`)).status).toBe(500);
    spy.mockRestore();
  });

  it('DELETE attendee: 404 unknown agenda, 403 archived, 500 on errors, removal by name', async () => {
    const spy = silence();
    expect((await request(app).delete(`/api/agendas/${OTHER_ID}/attendees/user-2`)).status).toBe(404);
    db.state.saveError = new Error('x');
    expect((await request(app).delete(`/api/agendas/${ID}/attendees/user-2`)).status).toBe(500);
    agenda = makeAgenda();
    db.state.agendas = [agenda];
    const res = await request(app).delete(`/api/agendas/${ID}/attendees/${encodeURIComponent(' MAX ')}`);
    expect(res.status).toBe(200);
    expect(agenda.attendees.map((a: any) => a.name)).toEqual(['Clara']);
    expect(agenda.auditLogs.at(-1).user).toBe('System');
    agenda.isArchived = true;
    expect((await request(app).delete(`/api/agendas/${ID}/attendees/creator-id`)).status).toBe(403);
    spy.mockRestore();
  });
});

describe('item routes', () => {
  it('POST /items: guards for unknown, archived and closed agendas and unsafe images', async () => {
    expect((await request(app).post(`/api/agendas/${OTHER_ID}/items`).send({ title: 'x' })).status).toBe(404);
    expect((await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'x', imageUrl: 'javascript:alert(1)' })).status).toBe(400);
    agenda.date = '2000-01-01T10:00:00Z';
    expect((await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'x' })).status).toBe(403);
    agenda.date = undefined;
    agenda.isArchived = true;
    expect((await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'x' })).status).toBe(403);
  });

  it('POST /items: adds an item with defaults', async () => {
    const res = await request(app).post(`/api/agendas/${ID}/items`).send({});
    expect(res.status).toBe(201);
    expect(agenda.items.at(-1)).toMatchObject({ title: 'Neuer Punkt', author: 'Benutzer', completed: false, pinned: false });
    expect(agenda.auditLogs.at(-1).action).toBe('Agendapunkt erstellt');
  });

  it('POST /items: returns 500 when saving fails', async () => {
    db.state.saveError = new Error('x');
    expect((await request(app).post(`/api/agendas/${ID}/items`).send({ title: 'x' })).status).toBe(500);
  });

  it('PUT /items/:itemId: guards', async () => {
    expect((await request(app).put(`/api/agendas/${OTHER_ID}/items/item-1`).send({})).status).toBe(404);
    expect((await request(app).put(`/api/agendas/${ID}/items/nope`).send({})).status).toBe(404);
    expect((await request(app).put(`/api/agendas/${ID}/items/item-1`).send({ imageUrl: 'vbscript:x' })).status).toBe(400);
    agenda.isArchived = true;
    expect((await request(app).put(`/api/agendas/${ID}/items/item-1`).send({})).status).toBe(403);
  });

  it('PUT /items/:itemId: applies and logs all field changes', async () => {
    const res = await request(app).put(`/api/agendas/${ID}/items/item-1`).send({
      title: 'Budget neu', description: 'Text', imageUrl: 'https://x/y.png', location: { name: 'R1' },
      completed: true, pinned: true, upvotes: ['a'], poll: { q: 1 }, createdBy: 'c2', author: 'Clara B', durationSeconds: 90, userName: 'Clara'
    });
    expect(res.status).toBe(200);
    expect(agenda.items[0]).toMatchObject({
      title: 'Budget neu', description: 'Text', imageUrl: 'https://x/y.png', completed: true, pinned: true,
      upvotes: ['a'], createdBy: 'c2', author: 'Clara B', durationSeconds: 90
    });
    const actions = agenda.auditLogs.map((l: any) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['Agendapunkt bearbeitet', 'Agendapunkt Status', 'Agendapunkt Anpinnen', 'Agendapunkt Gelikt', 'Abstimmung']));
  });

  it('PUT /items/:itemId: logs the whole transfer lifecycle', async () => {
    const put = (transferredTo: any) => request(app).put(`/api/agendas/${ID}/items/item-1`).send({ transferredTo, userName: 'Clara' });
    await put({ toUserId: 'user-2', toUserName: 'Max', status: 'pending' });
    await put({ toUserId: 'user-2', toUserName: 'Max', status: 'pending' }); // unchanged → no new entry
    await put({ toUserId: 'user-2', toUserName: 'Max', status: 'accepted' });
    await put({ toUserId: 'user-2', toUserName: 'Max', status: 'rejected' });
    await put(null);
    expect(agenda.auditLogs.map((l: any) => l.action)).toEqual([
      'Agendapunkt übertragen', 'Übertragung angenommen', 'Übertragung abgelehnt', 'Übertragung abgebrochen'
    ]);
    expect(agenda.items[0].transferredTo).toBeUndefined();
  });

  it('PUT /items/:itemId: returns 500 when saving fails', async () => {
    db.state.saveError = new Error('x');
    expect((await request(app).put(`/api/agendas/${ID}/items/item-1`).send({ title: 'x' })).status).toBe(500);
  });

  it('DELETE /items/:itemId: guards and owner checks', async () => {
    expect((await request(app).delete(`/api/agendas/${OTHER_ID}/items/item-1`)).status).toBe(404);
    expect((await request(app).delete(`/api/agendas/${ID}/items/item-1`).query({ userId: 'user-2' })).status).toBe(403);
    const own = await request(app).delete(`/api/agendas/${ID}/items/item-2`).query({ userName: 'max' });
    expect(own.status).toBe(200);
    expect(agenda.items.map((i: any) => i._id)).toEqual(['item-1']);
    expect(agenda.auditLogs.at(-1)).toMatchObject({ action: 'Agendapunkt gelöscht', user: 'max' });
  });

  it('DELETE /items/:itemId: the creator may delete any item, unknown items are logged generically', async () => {
    expect((await request(app).delete(`/api/agendas/${ID}/items/item-2`).send({ userId: 'creator-id' })).status).toBe(200);
    const res = await request(app).delete(`/api/agendas/${ID}/items/gibts-nicht`);
    expect(res.status).toBe(200);
    expect(agenda.auditLogs.at(-1).details).toContain('Unbekannter Punkt');
  });

  it('DELETE /items/:itemId: transferred items belong to the accepted recipient', async () => {
    agenda.items[1].transferredTo = { toUserId: 'user-3', toUserName: 'Lea', status: 'accepted' };
    expect((await request(app).delete(`/api/agendas/${ID}/items/item-2`).query({ userId: 'user-2' })).status).toBe(403);
    expect((await request(app).delete(`/api/agendas/${ID}/items/item-2`).query({ userId: 'user-3' })).status).toBe(200);
  });

  it('DELETE /items/:itemId: 403 archived, 500 on save errors', async () => {
    db.state.saveError = new Error('x');
    expect((await request(app).delete(`/api/agendas/${ID}/items/item-1`).send({ userId: 'creator-id' })).status).toBe(500);
    agenda.isArchived = true;
    expect((await request(app).delete(`/api/agendas/${ID}/items/item-1`)).status).toBe(403);
  });
});
