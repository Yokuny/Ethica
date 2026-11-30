import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../tests/helpers/db.helper.js';
import { User } from './user.model.js';

describe('User model', () => {
  useTestDb();

  it('rejects a duplicate e-mail, case-insensitively, via the unique index', async () => {
    await User.init();
    const tenant = new mongoose.Types.ObjectId();
    await User.create({
      practice: 'court_expert',
      name: 'Ana',
      email: 'Ana@Example.com',
      Tenant: tenant,
      role: ['admin'],
    });

    await expect(
      User.create({
        practice: 'court_expert',
        name: 'Ana 2',
        email: 'ana@example.com',
        Tenant: tenant,
        role: ['admin'],
      }),
    ).rejects.toThrow();
  });

  it('fails schema validation when Tenant is absent and isPlatformAdmin is not true', async () => {
    const user = new User({
      practice: 'court_expert',
      name: 'Sem Tenant',
      email: 'sem-tenant@example.com',
      role: ['admin'],
    });

    await expect(user.validate()).rejects.toThrow();
  });

  it('requires a practice from the list (AD-322)', async () => {
    const data = { name: 'Sem Atuação', email: 'sem-atuacao@example.com', Tenant: new mongoose.Types.ObjectId() };

    await expect(new User(data).validate()).rejects.toThrow();
    await expect(new User({ ...data, practice: 'judge' }).validate()).rejects.toThrow();
    await expect(new User({ ...data, practice: 'none' }).validate()).resolves.toBeUndefined();
  });

  it('allows Tenant to be absent when isPlatformAdmin is true (AD-016)', async () => {
    const user = new User({
      practice: 'court_expert',
      name: 'Admin da Plataforma',
      email: 'platform-admin@example.com',
      isPlatformAdmin: true,
      role: [],
    });

    await expect(user.validate()).resolves.toBeUndefined();
  });
});
