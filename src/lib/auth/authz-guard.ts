import 'server-only';

import type { PublicSessionUser, UserRole } from '@/core/domain/auth';
import { getServerSession } from '@/lib/auth/session';

export type AuthzErrorCode = 'UNAUTHENTICATED' | 'FORBIDDEN';

export class AuthzError extends Error {
  readonly code: AuthzErrorCode;
  readonly status: 401 | 403;

  constructor(code: AuthzErrorCode, status: 401 | 403, message?: string) {
    super(
      message ??
        (code === 'UNAUTHENTICATED'
          ? 'Authentication required.'
          : 'Insufficient permissions.'),
    );
    this.name = 'AuthzError';
    this.code = code;
    this.status = status;
  }
}

export async function requireSession(
  getSessionFn: () => Promise<PublicSessionUser | null> = getServerSession,
): Promise<PublicSessionUser> {
  const session = await getSessionFn();
  if (!session) {
    throw new AuthzError('UNAUTHENTICATED', 401);
  }
  return session;
}

export async function requireRole(
  allowedRoles: readonly UserRole[],
  getSessionFn: () => Promise<PublicSessionUser | null> = getServerSession,
): Promise<PublicSessionUser> {
  const session = await requireSession(getSessionFn);
  const hasAllowedRole = session.groups.some((group) =>
    allowedRoles.includes(group),
  );
  if (!hasAllowedRole) {
    throw new AuthzError('FORBIDDEN', 403);
  }
  return session;
}

export function assertOwnerOrRole(
  ownerUserId: string,
  allowedRoles: readonly UserRole[],
  session: PublicSessionUser,
): void {
  if (session.userId === ownerUserId) {
    return;
  }
  const hasAllowedRole = session.groups.some((group) =>
    allowedRoles.includes(group),
  );
  if (!hasAllowedRole) {
    throw new AuthzError('FORBIDDEN', 403);
  }
}
