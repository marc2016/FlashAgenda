import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import app from '../src/app';
import { getActiveAdminPassword } from '../src/routes/admin';

const mocks = vi.hoisted(() => ({
  agendaFind: vi.fn(),
  agendaFindById: vi.fn(),
  agendaFindByIdAndDelete: vi.fn(),
  settingFindOne: vi.fn(),
  settingFindOneAndUpdate: vi.fn()
}));

vi.mock('../src/models/Agenda', () => ({
  default: {
    find: mocks.agendaFind,
    findById: mocks.agendaFindById,
    findByIdAndDelete: mocks.agendaFindByIdAndDelete
  }
}));

vi.mock('../src/models/AdminSetting', () => ({
  default: {
    findOne: mocks.settingFindOne,
    findOneAndUpdate: mocks.settingFindOneAndUpdate
  }
}));

const SECRET = 'flashagenda_admin_secret_key_2026';
const tokenFor = (password: string) => crypto.createHmac('sha256', SECRET).update(password).digest('hex');
const AGENDA_ID = '507f1f77bcf86cd799439011';

describe('Admin routes (extended)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_JWT_SECRET;
    mocks.settingFindOne.mockResolvedValue(null);
    mocks.settingFindOneAndUpdate.mockResolvedValue({ key: 'admin_password', value: 'neu-1234' });
  });

  describe('getActiveAdminPassword', () => {
    it('falls back to the built-in default without setting or env', async () => {
      expect(await getActiveAdminPassword()).toBe('admin123');
    });

    it('uses ADMIN_PASSWORD from the environment', async () => {
      process.env.ADMIN_PASSWORD = 'env-geheim';
      expect(await getActiveAdminPassword()).toBe('env-geheim');
    });

    it('prefers the password stored in the database', async () => {
      process.env.ADMIN_PASSWORD = 'env-geheim';
      mocks.settingFindOne.mockResolvedValue({ key: 'admin_password', value: 'db-geheim' });
      expect(await getActiveAdminPassword()).toBe('db-geheim');
    });

    it('falls back to env/default when the database lookup fails', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mocks.settingFindOne.mockRejectedValue(new Error('db down'));
      expect(await getActiveAdminPassword()).toBe('admin123');
      spy.mockRestore();
    });
  });

  describe('POST /api/admin/login', () => {
    it('requires a password', async () => {
      const res = await request(app).post('/api/admin/login').send({});
      expect(res.status).toBe(400);
    });

    it('returns a token derived from the active password', async () => {
      mocks.settingFindOne.mockResolvedValue({ value: 'db-geheim' });
      const res = await request(app).post('/api/admin/login').send({ password: 'db-geheim' });
      expect(res.status).toBe(200);
      expect(res.body.token).toBe(tokenFor('db-geheim'));
    });

    it('rejects the default password once a database password is set', async () => {
      mocks.settingFindOne.mockResolvedValue({ value: 'db-geheim' });
      const res = await request(app).post('/api/admin/login').send({ password: 'admin123' });
      expect(res.status).toBe(401);
    });

    it('honours ADMIN_JWT_SECRET when signing the token', async () => {
      process.env.ADMIN_JWT_SECRET = 'anderes-secret';
      const res = await request(app).post('/api/admin/login').send({ password: 'admin123' });
      expect(res.body.token).toBe(crypto.createHmac('sha256', 'anderes-secret').update('admin123').digest('hex'));
    });
  });

  describe('requireAdminAuth', () => {
    it('rejects a non-Bearer authorization header', async () => {
      const res = await request(app).get('/api/admin/agendas').set('Authorization', 'Basic abc');
      expect(res.status).toBe(401);
    });

    it('rejects a wrong token with 403', async () => {
      const res = await request(app).get('/api/admin/agendas').set('Authorization', 'Bearer falsch');
      expect(res.status).toBe(403);
    });

    it('invalidates old tokens after the password changed', async () => {
      mocks.settingFindOne.mockResolvedValue({ value: 'neues-pw' });
      const res = await request(app).get('/api/admin/agendas').set('Authorization', `Bearer ${tokenFor('admin123')}`);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/admin/change-password', () => {
    const auth = () => ({ Authorization: `Bearer ${tokenFor('admin123')}` });

    it('requires authentication', async () => {
      const res = await request(app).post('/api/admin/change-password').send({ oldPassword: 'admin123', newPassword: 'neu-1234' });
      expect(res.status).toBe(401);
      expect(mocks.settingFindOneAndUpdate).not.toHaveBeenCalled();
    });

    it('rejects a new password shorter than 4 characters (after trimming)', async () => {
      const res = await request(app).post('/api/admin/change-password').set(auth()).send({ oldPassword: 'admin123', newPassword: '  ab  ' });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('mindestens 4 Zeichen');
    });

    it('rejects a missing new password', async () => {
      const res = await request(app).post('/api/admin/change-password').set(auth()).send({ oldPassword: 'admin123' });
      expect(res.status).toBe(400);
    });

    it('rejects a wrong current password', async () => {
      const res = await request(app).post('/api/admin/change-password').set(auth()).send({ oldPassword: 'falsch', newPassword: 'neu-1234' });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('aktuelle Admin-Passwort ist falsch');
      expect(mocks.settingFindOneAndUpdate).not.toHaveBeenCalled();
    });

    it('stores the trimmed password and returns a matching token', async () => {
      const res = await request(app).post('/api/admin/change-password').set(auth()).send({ oldPassword: 'admin123', newPassword: '  neu-1234 ' });
      expect(res.status).toBe(200);
      expect(mocks.settingFindOneAndUpdate).toHaveBeenCalledWith(
        { key: 'admin_password' },
        { value: 'neu-1234' },
        { upsert: true, new: true }
      );
      expect(res.body.token).toBe(tokenFor('neu-1234'));
    });

    it('returns 500 when saving fails', async () => {
      mocks.settingFindOneAndUpdate.mockRejectedValue(new Error('write failed'));
      const res = await request(app).post('/api/admin/change-password').set(auth()).send({ oldPassword: 'admin123', newPassword: 'neu-1234' });
      expect(res.status).toBe(500);
    });
  });

  describe('agenda management', () => {
    const auth = () => ({ Authorization: `Bearer ${tokenFor('admin123')}` });

    it('GET /agendas sorts by newest first', async () => {
      const sort = vi.fn().mockResolvedValue([{ title: 'A' }]);
      mocks.agendaFind.mockReturnValue({ sort });
      const res = await request(app).get('/api/admin/agendas').set(auth());
      expect(res.status).toBe(200);
      expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    });

    it('GET /agendas returns 500 on database errors', async () => {
      mocks.agendaFind.mockReturnValue({ sort: vi.fn().mockRejectedValue(new Error('boom')) });
      const res = await request(app).get('/api/admin/agendas').set(auth());
      expect(res.status).toBe(500);
    });

    it('PUT /agendas/:id/archive archives an active agenda and logs it', async () => {
      const agenda: any = { isArchived: false, auditLogs: [], save: vi.fn().mockResolvedValue(true) };
      mocks.agendaFindById.mockResolvedValue(agenda);
      const res = await request(app).put(`/api/admin/agendas/${AGENDA_ID}/archive`).set(auth());
      expect(res.status).toBe(200);
      expect(agenda.isArchived).toBe(true);
      expect(agenda.auditLogs[0]).toMatchObject({ action: 'AGENDA_ARCHIVED', user: 'Admin' });
      expect(agenda.save).toHaveBeenCalled();
    });

    it('PUT /agendas/:id/archive reactivates an archived agenda', async () => {
      const agenda: any = { isArchived: true, auditLogs: [], save: vi.fn().mockResolvedValue(true) };
      mocks.agendaFindById.mockResolvedValue(agenda);
      const res = await request(app).put(`/api/admin/agendas/${AGENDA_ID}/archive`).set(auth());
      expect(res.status).toBe(200);
      expect(agenda.isArchived).toBe(false);
      expect(agenda.auditLogs[0].action).toBe('AGENDA_UNARCHIVED');
    });

    it('PUT /agendas/:id/archive returns 404 for unknown agendas', async () => {
      mocks.agendaFindById.mockResolvedValue(null);
      const res = await request(app).put(`/api/admin/agendas/${AGENDA_ID}/archive`).set(auth());
      expect(res.status).toBe(404);
    });

    it('PUT /agendas/:id/archive returns 500 when saving fails', async () => {
      mocks.agendaFindById.mockResolvedValue({ isArchived: false, auditLogs: [], save: vi.fn().mockRejectedValue(new Error('x')) });
      const res = await request(app).put(`/api/admin/agendas/${AGENDA_ID}/archive`).set(auth());
      expect(res.status).toBe(500);
    });

    it('PUT /agendas/:id/archive requires authentication', async () => {
      const res = await request(app).put(`/api/admin/agendas/${AGENDA_ID}/archive`);
      expect(res.status).toBe(401);
      expect(mocks.agendaFindById).not.toHaveBeenCalled();
    });

    it('DELETE /agendas/:id deletes the agenda', async () => {
      mocks.agendaFindByIdAndDelete.mockResolvedValue({ _id: AGENDA_ID });
      const res = await request(app).delete(`/api/admin/agendas/${AGENDA_ID}`).set(auth());
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(AGENDA_ID);
      expect(mocks.agendaFindByIdAndDelete).toHaveBeenCalledWith(AGENDA_ID);
    });

    it('DELETE /agendas/:id returns 404 for unknown agendas', async () => {
      mocks.agendaFindByIdAndDelete.mockResolvedValue(null);
      const res = await request(app).delete(`/api/admin/agendas/${AGENDA_ID}`).set(auth());
      expect(res.status).toBe(404);
    });

    it('DELETE /agendas/:id returns 500 on database errors', async () => {
      mocks.agendaFindByIdAndDelete.mockRejectedValue(new Error('x'));
      const res = await request(app).delete(`/api/admin/agendas/${AGENDA_ID}`).set(auth());
      expect(res.status).toBe(500);
    });

    it('DELETE /agendas/:id requires authentication', async () => {
      const res = await request(app).delete(`/api/admin/agendas/${AGENDA_ID}`).set('Authorization', 'Bearer falsch');
      expect(res.status).toBe(403);
      expect(mocks.agendaFindByIdAndDelete).not.toHaveBeenCalled();
    });
  });
});
