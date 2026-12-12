import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../tests/helpers/db.helper.js';
import { CalendarLink } from './calendar-link.model.js';

const link = (User: mongoose.Types.ObjectId, status: 'active' | 'disconnected' | 'unlinking', googleSub = 'sub-1') => ({
  Tenant: new mongoose.Types.ObjectId(),
  User,
  googleSub,
  googleEmail: 'pessoa@example.com',
  refreshToken: { ciphertext: 'c', iv: 'i', authTag: 'a' },
  status,
});

describe('CalendarLink model', () => {
  useTestDb();

  it('refuses a second live link of the same person', async () => {
    await CalendarLink.init();
    const user = new mongoose.Types.ObjectId();
    await CalendarLink.create(link(user, 'active'));

    await expect(CalendarLink.create(link(user, 'disconnected', 'sub-2'))).rejects.toMatchObject({ code: 11000 });
  });

  it('accepts an unlinking link next to the active one of the same person', async () => {
    await CalendarLink.init();
    const user = new mongoose.Types.ObjectId();
    await CalendarLink.create(link(user, 'unlinking'));
    await CalendarLink.create(link(user, 'active', 'sub-2'));

    expect(await CalendarLink.countDocuments({ User: user })).toBe(2);
  });

  it('reads `sent` as an empty object on a new link and sets one key at a time', async () => {
    const { _id } = await CalendarLink.create(link(new mongoose.Types.ObjectId(), 'active'));

    expect((await CalendarLink.findById(_id).lean())?.sent).toEqual({});

    const key = 'appointment6a1f0c3e9b2d4e5f60718293';
    await CalendarLink.updateOne({ _id }, { $set: { [`sent.${key}`]: { hash: 'h1', htmlLink: 'https://g/1' } } });
    expect((await CalendarLink.findById(_id).lean())?.sent).toEqual({ [key]: { hash: 'h1', htmlLink: 'https://g/1' } });

    await CalendarLink.updateOne({ _id }, { $unset: { [`sent.${key}`]: 1 } });
    expect((await CalendarLink.findById(_id).lean())?.sent).toEqual({});
  });
});
