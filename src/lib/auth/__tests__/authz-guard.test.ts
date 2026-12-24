// @vitest-environment node
import { describe, expect, it } from 'vitest';

import type { PublicSessionUser } from '@/core/domain/auth';
import {
  assertOwnerOrRole,
  AuthzError,
  requireRole,
  requireSession,
} from '@/lib/auth/authz-guard';

const residentUser: PublicSessionUser = {
  userId: 'user-resident-1',
  displayName: 'Aarav Mehta',
  role: 'residents',
  groups: ['residents'],
  hideNamePublicly: false,
  mode: 'local',
  isDemoPersona: true,
};

const moderatorUser: PublicSessionUser = {
  userId: 'user-moderator-1',
  displayName: 'Priya Sharma',
  role: 'moderators',
  groups: ['moderators'],
  hideNamePublicly: false,
  mode: 'local',
  isDemoPersona: true,
};

describe('src/lib/auth/authz-guard.ts', () => {
  it('throws 401 UNAUTHENTICATED when requireSession has no session', async () => {
    await expect(requireSession(async () => null)).rejects.toMatchObject({
      name: 'AuthzError',
      code: 'UNAUTHENTICATED',
      status: 401,
    });
    expect(
      await requireSession(async () => residentUser),
    ).toEqual(residentUser);
  });

  it('enforces group-based RBAC with 403 FORBIDDEN in requireRole', async () => {
    await expect(
      requireRole(['moderators'], async () => null),
    ).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });

    await expect(
      requireRole(['moderators'], async () => residentUser),
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    const allowed = await requireRole(['moderators'], async () => moderatorUser);
    expect(allowed).toEqual(moderatorUser);
  });

  it('allows owner or authorized role in assertOwnerOrRole and denies others', () => {
    expect(() =>
      assertOwnerOrRole('user-resident-1', ['moderators'], residentUser),
    ).not.toThrow();

    expect(() =>
      assertOwnerOrRole('user-resident-1', ['moderators'], moderatorUser),
    ).not.toThrow();

    try {
      assertOwnerOrRole('user-other', ['moderators'], residentUser);
      expect.unreachable('Should have thrown AuthzError');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthzError);
      expect((error as AuthzError).status).toBe(403);
      expect((error as AuthzError).code).toBe('FORBIDDEN');
    }
  });
});
