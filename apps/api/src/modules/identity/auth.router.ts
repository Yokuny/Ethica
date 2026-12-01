import { Router } from 'express';
import { isAdmin, isMember } from '../../middlewares/authorization.middleware.js';
import {
  accessKeyRateLimit,
  accessVerifyRateLimit,
  passkeyRateLimit,
} from '../../middlewares/rate-limit.middleware.js';
import { tenantAssignmentCheck } from '../../middlewares/tenant-assign.middleware.js';
import { validBody, validParams, validParsedQuery } from '../../middlewares/validation.middleware.js';
import * as authController from './auth.controller.js';
import type { AuthRouterDeps } from './auth.schema.js';
import {
  accessKeyRequestSchema,
  accessKeyVerifySchema,
  listUsersQuerySchema,
  memberActiveSchema,
  passkeyRegisterOptionsSchema,
  passkeyResponseSchema,
  signupSchema,
  updateMemberSchema,
  userDirectoryQuerySchema,
  userIdParamSchema,
} from './auth.schema.js';

export const createAuthRouter = (deps: AuthRouterDeps): Router => {
  const router = Router();

  // ACE-01/03/04 (AD-155): access by e-mail key, no password.
  router.post(
    '/access-key',
    accessKeyRateLimit,
    validBody(accessKeyRequestSchema),
    authController.requestAccessKey(deps.mailProvider, deps.accessUrl),
  );
  router.post(
    '/access-key/verify',
    accessVerifyRateLimit,
    validBody(accessKeyVerifySchema),
    authController.verifyAccessKey,
  );
  router.post('/signup', accessVerifyRateLimit, validBody(signupSchema), authController.signup);
  // APA-02/03 (AD-220): every session is born from the passkey of the device.
  router.post(
    '/passkey/register/options',
    passkeyRateLimit,
    validBody(passkeyRegisterOptionsSchema),
    authController.passkeyRegistrationOptions,
  );
  router.post('/passkey/register', passkeyRateLimit, validBody(passkeyResponseSchema), authController.registerPasskey);
  router.post('/passkey/options', passkeyRateLimit, authController.passkeySigninOptions);
  router.post('/passkey', passkeyRateLimit, validBody(passkeyResponseSchema), authController.signinWithPasskey);
  // No validToken: signing out has to work (and clear the cookie) even with the
  // session already invalid.
  router.post('/signout', authController.signout);
  router.get('/session', deps.validToken, authController.session);
  router.get(
    '/users',
    deps.validToken,
    tenantAssignmentCheck,
    isMember,
    validParsedQuery(listUsersQuerySchema),
    authController.listUsers,
  );
  router.get(
    '/users/directory',
    deps.validToken,
    tenantAssignmentCheck,
    isAdmin,
    validParsedQuery(userDirectoryQuerySchema),
    authController.listUserDirectory,
  );
  // Member management, only the admin (AD-137, AD-148, AD-333).
  const admin = [deps.validToken, tenantAssignmentCheck, isAdmin, validParams(userIdParamSchema)];
  router.patch('/users/:id', ...admin, validBody(updateMemberSchema), authController.updateMember);
  router.patch('/users/:id/active', ...admin, validBody(memberActiveSchema), authController.setMemberActive);
  router.delete('/users/:id', ...admin, authController.deleteMember);
  // ACC-06: the photo shows up where the assignee shows up, so it follows the same role as /users.
  router.get(
    '/users/:id/avatar',
    deps.validToken,
    tenantAssignmentCheck,
    isMember,
    validParams(userIdParamSchema),
    authController.getUserAvatar,
  );

  return router;
};
