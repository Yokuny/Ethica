import { effectivePermissions, type Practice } from '@fielddesk/contracts';
import { AccessKey, Passkey, PushSubscription, Session, Tenant, tenantScoped, User } from '@fielddesk/db';
import { withDbTiming } from '../../metrics/db.metric.js';
import type {
  DeviceKind,
  MemberLabel,
  MemberPractice,
  Permissions,
  TenantUser,
  TenantView,
  UserAvatarImage,
  UserDirectoryEntry,
  UserForSignin,
  UserNameSummary,
  UserSummary,
  UserView,
} from './auth.schema.js';
import { avatarPath } from './user.avatar.js';

const avatarOf = (user: { _id: { toString(): string }; avatarUpdatedAt?: Date }) =>
  user.avatarUpdatedAt ? { avatar: avatarPath(user._id.toString(), user.avatarUpdatedAt) } : {};

export const findUserByEmail = async (email: string): Promise<UserForSignin | null> =>
  withDbTiming('auth.findUserByEmail', async () => {
    const user = await User.findOne({ email }).select('Tenant active').lean();
    return user ? { id: user._id.toString(), tenant: user.Tenant?.toString(), active: user.active } : null;
  });

// AD-220: who a passkey ticket or a passkey points to.
export const findUserById = async (userId: string): Promise<UserForSignin | null> =>
  withDbTiming('auth.findUserById', async () => {
    const user = await User.findById(userId).select('Tenant active').lean();
    return user ? { id: user._id.toString(), tenant: user.Tenant?.toString(), active: user.active } : null;
  });

export const findUserView = async (userId: string): Promise<UserView | null> =>
  withDbTiming('auth.findUserView', async () => {
    const user = await User.findById(userId).lean();
    return user
      ? { id: user._id.toString(), name: user.name, email: user.email, practice: user.practice, ...avatarOf(user) }
      : null;
  });

export const findTenantView = async (tenantId: string): Promise<TenantView | null> =>
  withDbTiming('auth.findTenantView', async () => {
    const tenant = await Tenant.findById(tenantId).lean();
    if (!tenant) return null;
    const automationUntil = tenant.automationUntil?.toISOString();
    const prospectingUntil = tenant.prospectingUntil?.toISOString();
    return {
      id: tenant._id.toString(),
      name: tenant.name,
      status: tenant.status,
      ...(automationUntil ? { automationUntil } : {}),
      ...(prospectingUntil ? { prospectingUntil } : {}),
    };
  });

// MOD-07: ONE `$in` query per batch — without ids there is no query at all. An id
// without a matching User (or from another tenant, AD-010) is simply left
// out of the returned array.
export const findUserNamesByIds = async (tenantId: string, ids: string[]): Promise<UserNameSummary[]> => {
  if (ids.length === 0) return [];

  return withDbTiming('auth.findUserNamesByIds', async () => {
    const users = await User.find(tenantScoped({ Tenant: tenantId, _id: { $in: ids } }))
      .select('name')
      .lean();
    return users.map((user) => ({ id: user._id.toString(), name: user.name }));
  });
};

// Full tenant directory (no id filter) — used by the "assignee" filter of the
// conversation queue (inbox), which needs to offer EVERY
// operator of the tenant as an option, not only those already in a page of
// results. Sorted by name to stay stable and readable in a <Select>.
export const listUsers = async (tenantId: string, options: { activeOnly?: boolean } = {}): Promise<UserSummary[]> =>
  withDbTiming('auth.listUsers', async () => {
    const users = await User.find(tenantScoped({ Tenant: tenantId, ...(options.activeOnly ? { active: true } : {}) }))
      .select('name avatarUpdatedAt')
      .sort({ name: 1 })
      .lean();
    return users.map((user) => ({ id: user._id.toString(), name: user.name, ...avatarOf(user) }));
  });

export const listMemberPractices = async (tenantId: string): Promise<MemberPractice[]> =>
  withDbTiming('auth.listMemberPractices', async () => {
    const users = await User.find(tenantScoped({ Tenant: tenantId }))
      .select('name active practice professionalRegistration')
      .lean();
    return users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      active: user.active,
      practice: user.practice,
      ...(user.professionalRegistration ? { professionalRegistration: user.professionalRegistration } : {}),
    }));
  });

// REG-07 (AD-071): directory for the users screen (admin) — same tenant scope and
// order as listUsers, with e-mail, role and state. Explicit `select`: the password
// never leaves the database through here.
export const listUserDirectory = async (tenantId: string): Promise<UserDirectoryEntry[]> =>
  withDbTiming('auth.listUserDirectory', async () => {
    const users = await User.find(tenantScoped({ Tenant: tenantId }))
      .select('name email role permissions active practice createdAt avatarUpdatedAt')
      .sort({ name: 1 })
      .lean();
    return users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: effectivePermissions(user.role, user.permissions),
      active: user.active,
      practice: user.practice,
      createdAt: user.createdAt.toISOString(),
      ...avatarOf(user),
    }));
  });

export const findUserRole = async (tenantId: string, userId: string): Promise<TenantUser['role'] | null> =>
  withDbTiming('auth.findUserRole', async () => {
    const user = await User.findOne(tenantScoped({ Tenant: tenantId, _id: userId }))
      .select('role')
      .lean();
    return user?.role ?? null;
  });

// MEM-01: name, profile and matrix of a member; null when it is not a member of the tenant.
export const updateMember = async (
  tenantId: string,
  userId: string,
  data: { name: string; role: 'manager' | 'operator'; permissions: Permissions },
): Promise<MemberLabel | null> =>
  withDbTiming('auth.updateMember', async () => {
    const user = await User.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: userId }),
      { $set: { name: data.name, role: [data.role], permissions: data.permissions } },
      { new: true },
    )
      .select('name email')
      .lean();
    return user ? { id: user._id.toString(), name: user.name, email: user.email } : null;
  });

// MEM-02: deactivating also ends the sessions, the device passkeys (acesso-aparelho) and the push
// subscriptions of the person; reactivated, they register the device again through the e-mail key.
export const setActive = async (tenantId: string, userId: string, active: boolean): Promise<MemberLabel | null> =>
  withDbTiming('auth.setActive', async () => {
    const user = await User.findOneAndUpdate(
      tenantScoped({ Tenant: tenantId, _id: userId }),
      { $set: { active } },
      { new: true },
    )
      .select('name email')
      .lean();
    if (!user) return null;
    if (!active) {
      await Promise.all([
        Session.deleteMany({ user: userId }),
        Passkey.deleteMany({ user: userId }),
        PushSubscription.deleteMany({ User: userId }),
      ]);
    }
    return { id: user._id.toString(), name: user.name, email: user.email };
  });

// MEM-04 (AD-333): the person leaves for good, with everything that only grants their access.
export const deleteUser = async (tenantId: string, userId: string): Promise<MemberLabel | null> =>
  withDbTiming('auth.deleteUser', async () => {
    const user = await User.findOneAndDelete(tenantScoped({ Tenant: tenantId, _id: userId }))
      .select('name email')
      .lean();
    if (!user) return null;
    await Promise.all([
      Session.deleteMany({ user: userId }),
      Passkey.deleteMany({ user: userId }),
      PushSubscription.deleteMany({ User: userId }),
      AccessKey.deleteMany({ email: user.email }),
    ]);
    return { id: user._id.toString(), name: user.name, email: user.email };
  });

// ACC-06: the photo itself, only from someone in the same tenant (AD-010).
export const findUserAvatar = async (tenantId: string, userId: string): Promise<UserAvatarImage | null> =>
  withDbTiming('auth.findUserAvatar', async () => {
    const user = await User.findOne(tenantScoped({ Tenant: tenantId, _id: userId }))
      .select('+avatar')
      .lean();
    const match = user?.avatar?.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    return match ? { contentType: match[1] as string, data: Buffer.from(match[2] as string, 'base64') } : null;
  });

// MOD-04/MOD-05 (T21): other modules (card) confirm a
// User's existence only through here, never with `User.exists` directly — same tenant scope as
// findUserView, without fetching the whole document.
// ENR-07: only an ACTIVE User of the tenant can get new work (assignee
// of a Process/task); whoever was deactivated stays visible but is not eligible.
export const userIsActive = async (tenantId: string, id: string): Promise<boolean> =>
  withDbTiming('auth.userIsActive', async () =>
    Boolean(await User.exists(tenantScoped({ Tenant: tenantId, _id: id, active: true }))),
  );

export const userExists = async (tenantId: string, id: string): Promise<boolean> =>
  withDbTiming('auth.userExists', async () => Boolean(await User.exists(tenantScoped({ Tenant: tenantId, _id: id }))));

// Session writes are always AWAITED by the caller (service) — the cookie can never
// reach the client before the record exists in the database (Risk 5).
export const createSession = async (data: {
  user: string;
  tenant?: string;
  passkey: string;
  tokenHash: string;
  deviceInfo: string;
  expiresAt: Date;
}): Promise<void> =>
  withDbTiming('auth.createSession', async () => {
    await Session.create({
      user: data.user,
      Tenant: data.tenant,
      passkey: data.passkey,
      tokenHash: data.tokenHash,
      deviceInfo: data.deviceInfo,
      expiresAt: data.expiresAt,
    });
  });

export const deleteSessionByTokenHash = async (tokenHash: string): Promise<void> =>
  withDbTiming('auth.deleteSession', async () => {
    await Session.deleteOne({ tokenHash });
  });

// ACE-02: one live key per e-mail — asking again replaces the previous one and resets the attempts.
export const replaceAccessKey = async (data: {
  email: string;
  tokenHash: string;
  codeHash: string;
  expiresAt: Date;
}): Promise<void> =>
  withDbTiming('auth.replaceAccessKey', async () => {
    await AccessKey.findOneAndUpdate(
      { email: data.email },
      { $set: { ...data, attempts: 0 } },
      { upsert: true, setDefaultsOnInsert: true },
    );
  });

// The link is single use: reading and deleting in the same operation.
export const consumeAccessKeyByToken = async (tokenHash: string): Promise<string | null> =>
  withDbTiming('auth.consumeAccessKeyByToken', async () => {
    const key = await AccessKey.findOneAndDelete({ tokenHash, expiresAt: { $gt: new Date() } }).lean();
    return key?.email ?? null;
  });

// The attempt is counted in the same query that reads the key: parallel tries cannot pass the limit.
export const spendCodeAttempt = async (
  email: string,
  maxAttempts: number,
): Promise<{ id: string; codeHash: string } | null> =>
  withDbTiming('auth.spendCodeAttempt', async () => {
    const key = await AccessKey.findOneAndUpdate(
      { email, expiresAt: { $gt: new Date() }, attempts: { $lt: maxAttempts } },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    ).lean();
    return key ? { id: key._id.toString(), codeHash: key.codeHash } : null;
  });

// false = someone else already used this key (two tabs with the same code).
export const deleteAccessKey = async (id: string): Promise<boolean> =>
  withDbTiming('auth.deleteAccessKey', async () => (await AccessKey.deleteOne({ _id: id })).deletedCount === 1);

export const tenantDocumentExists = async (document: string): Promise<boolean> =>
  withDbTiming('auth.tenantDocumentExists', async () => Boolean(await Tenant.exists({ document })));

// ACE-04: the office is born active (nobody else to accept it) with the person as admin.
export const createOfficeWithAdmin = async (data: {
  email: string;
  name: string;
  officeName: string;
  document: string;
  practice: Practice;
}): Promise<{ id: string; tenant: string }> =>
  withDbTiming('auth.createOfficeWithAdmin', async () => {
    // AD-230: no access until the first payment confirmed by Asaas.
    const tenant = await Tenant.create({
      name: data.officeName,
      document: data.document,
      status: 'active',
      accessUntil: new Date(),
    });
    const user = await User.create({
      name: data.name,
      email: data.email,
      Tenant: tenant._id,
      role: ['admin'],
      practice: data.practice,
    });
    return { id: user.id, tenant: tenant.id };
  });

// APA-05 (AD-220): one passkey per kind — the previous one of the same kind (or the same credential
// created again) goes away together with the sessions it opened.
export const replacePasskey = async (data: {
  user: string;
  kind: DeviceKind;
  credentialId: string;
  publicKey: Buffer;
  counter: number;
  transports?: string[];
  backedUp: boolean;
  label: string;
}): Promise<string> =>
  withDbTiming('auth.replacePasskey', async () => {
    const previous = await Passkey.find({
      $or: [{ user: data.user, kind: data.kind }, { credentialId: data.credentialId }],
    })
      .select('_id')
      .lean();
    const ids = previous.map((passkey) => passkey._id);
    await Session.deleteMany({ passkey: { $in: ids } });
    await Passkey.deleteMany({ _id: { $in: ids } });
    const passkey = await Passkey.create(data);
    return passkey.id;
  });

export const findPasskey = async (credentialId: string) =>
  withDbTiming('auth.findPasskey', async () => {
    // Not lean: a lean read brings the key as a BSON Binary, which turns into an empty Uint8Array.
    const passkey = await Passkey.findOne({ credentialId });
    return passkey
      ? {
          id: passkey.id,
          user: passkey.user.toString(),
          credentialId: passkey.credentialId,
          publicKey: new Uint8Array(passkey.publicKey),
          counter: passkey.counter,
          transports: passkey.transports,
        }
      : null;
  });

export const touchPasskey = async (id: string, counter: number): Promise<void> =>
  withDbTiming('auth.touchPasskey', async () => {
    await Passkey.updateOne({ _id: id }, { $set: { counter, lastUsedAt: new Date() } });
  });

// Session lookup of every authenticated request (FND-05), used by buildAuthDeps.
export const findSessionByHash = async (tokenHash: string) => {
  const session = await Session.findOne({ tokenHash }).lean();
  return session ? { user: session.user.toString(), deviceInfo: session.deviceInfo } : null;
};

export const revokeAllSessions = async (userId: string): Promise<void> => {
  await Session.deleteMany({ user: userId });
};

export const findSessionUser = async (userId: string) => {
  const user = await User.findById(userId).lean();
  return user
    ? {
        id: user._id.toString(),
        tenant: user.Tenant?.toString(),
        role: user.role,
        permissions: user.permissions,
        isPlatformAdmin: user.isPlatformAdmin,
        active: user.active,
      }
    : null;
};

export const findSessionTenant = async (tenantId: string) => {
  const tenant = await Tenant.findById(tenantId).lean();
  return tenant
    ? { id: tenant._id.toString(), name: tenant.name, status: tenant.status, accessUntil: tenant.accessUntil }
    : null;
};
