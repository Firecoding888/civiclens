import 'server-only';

import { cookies } from 'next/headers';

import { getPorts } from '@/core/adapters';
import {
  PublicSessionUserSchema,
  type PublicSessionUser,
} from '@/core/domain/auth';
import { getCognitoServerSession } from '@/lib/auth/cognito-server';
import {
  LOCAL_SESSION_COOKIE,
  verifyLocalSessionToken,
} from '@/lib/auth/local-session';
import { parseAppEnv } from '@/lib/env';

async function resolveHideNamePublicly(userId: string): Promise<boolean> {
  try {
    const result = await getPorts().auth.getUserProfile(userId);
    if (result.ok && result.data) {
      return result.data.hideNamePublicly;
    }
  } catch {
    // Profile lookup failures must not break basic session reads; default false (D-05).
  }
  return false;
}

/**
 * Resolves the authenticated server session according to AUTH_MODE
 * and enriches it with the user's `hideNamePublicly` preference.
 */
export async function getServerSession(): Promise<PublicSessionUser | null> {
  const env = parseAppEnv();

  if (env.AUTH_MODE === 'local') {
    const cookieStore = await cookies();
    const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
    const payload = verifyLocalSessionToken(token);
    if (!payload) {
      return null;
    }

    const hideNamePublicly = await resolveHideNamePublicly(payload.userId);
    return PublicSessionUserSchema.parse({
      userId: payload.userId,
      displayName: payload.displayName,
      role: payload.role,
      groups: payload.groups,
      hideNamePublicly,
      mode: 'local',
      isDemoPersona: payload.isDemoPersona,
    });
  }

  const cognitoSession = await getCognitoServerSession();
  if (!cognitoSession) {
    return null;
  }

  const hideNamePublicly = await resolveHideNamePublicly(cognitoSession.userId);
  return PublicSessionUserSchema.parse({
    userId: cognitoSession.userId,
    displayName: cognitoSession.displayName,
    role: cognitoSession.role,
    groups: cognitoSession.groups,
    hideNamePublicly,
    mode: 'cognito',
    isDemoPersona: false,
  });
}

export async function getServerSessionSummary(): Promise<{
  user: PublicSessionUser | null;
  authMode: 'local' | 'cognito';
}> {
  const env = parseAppEnv();
  const user = await getServerSession();
  return {
    user,
    authMode: env.AUTH_MODE,
  };
}
