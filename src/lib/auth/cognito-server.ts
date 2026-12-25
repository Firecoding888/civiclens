import 'server-only';

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createServerRunner } from '@aws-amplify/adapter-nextjs';
import { fetchAuthSession } from 'aws-amplify/auth/server';
import { cookies } from 'next/headers';

import { getPrimaryRole, UserRoleSchema, type UserRole } from '@/core/domain/auth';
import type { AuthPort } from '@/core/ports';

export interface PublicCognitoConfig {
  userPoolId: string;
  userPoolClientId: string;
  region: string;
}

export interface CognitoRawSession {
  userId: string;
  displayName: string;
  role: UserRole;
  groups: UserRole[];
}

export interface CognitoTokensLike {
  accessToken?: {
    payload?: Record<string, unknown>;
  };
  idToken?: {
    payload?: Record<string, unknown>;
  };
}

interface AmplifyOutputsAuthSection {
  user_pool_id?: unknown;
  user_pool_client_id?: unknown;
  aws_region?: unknown;
}

interface AmplifyOutputsShape {
  auth?: AmplifyOutputsAuthSection;
  [key: string]: unknown;
}

const DEFAULT_OUTPUTS_PATH = path.join(process.cwd(), 'amplify_outputs.json');

const cachedRunners = new Map<string, ReturnType<typeof createServerRunner>>();

/**
 * Loads amplify_outputs.json dynamically via node:fs so `next build` succeeds
 * cleanly even before `npx ampx sandbox` or Amplify Hosting generates the file.
 */
function loadAmplifyOutputs(customPath?: string): AmplifyOutputsShape | null {
  const outputsPath = customPath ?? DEFAULT_OUTPUTS_PATH;
  if (!existsSync(/*turbopackIgnore: true*/ outputsPath)) {
    return null;
  }

  try {
    const raw = readFileSync(/*turbopackIgnore: true*/ outputsPath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return parsed as AmplifyOutputsShape;
  } catch {
    console.warn('[auth/cognito] Failed to parse amplify_outputs.json');
    return null;
  }
}

/**
 * Extracts strictly non-secret public Cognito configuration for client-side Amplify Auth.
 */
export function getPublicCognitoConfig(
  customPath?: string,
): PublicCognitoConfig | null {
  const outputs = loadAmplifyOutputs(customPath);
  const authSection = outputs?.auth;

  const userPoolId =
    typeof authSection?.user_pool_id === 'string' &&
    authSection.user_pool_id.trim().length > 0
      ? authSection.user_pool_id.trim()
      : process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID?.trim();

  const userPoolClientId =
    typeof authSection?.user_pool_client_id === 'string' &&
    authSection.user_pool_client_id.trim().length > 0
      ? authSection.user_pool_client_id.trim()
      : process.env.NEXT_PUBLIC_COGNITO_USER_POOL_CLIENT_ID?.trim();

  const region =
    typeof authSection?.aws_region === 'string' &&
    authSection.aws_region.trim().length > 0
      ? authSection.aws_region.trim()
      : process.env.NEXT_PUBLIC_COGNITO_REGION?.trim();

  if (!userPoolId || !userPoolClientId || !region) {
    return null;
  }

  return {
    userPoolId,
    userPoolClientId,
    region,
  };
}

/**
 * Pure helper mapping Cognito JWT payloads into a least-privilege role session.
 * Missing or unrecognized cognito:groups claims default strictly to ['residents'].
 */
export function extractCognitoSessionFromTokens(
  tokens: CognitoTokensLike | undefined | null,
): CognitoRawSession | null {
  const accessPayload = tokens?.accessToken?.payload;
  const idPayload = tokens?.idToken?.payload;

  const sub =
    typeof accessPayload?.sub === 'string' ? accessPayload.sub.trim() : '';
  if (!sub) {
    return null;
  }

  const rawGroups = accessPayload?.['cognito:groups'];
  const parsedGroups = Array.isArray(rawGroups)
    ? rawGroups
        .map((group) => UserRoleSchema.safeParse(group))
        .filter((result) => result.success)
        .map((result) => result.data)
    : [];

  const groups: UserRole[] =
    parsedGroups.length > 0 ? Array.from(new Set(parsedGroups)) : ['residents'];

  const rawName =
    typeof idPayload?.name === 'string' && idPayload.name.trim().length > 0
      ? idPayload.name.trim()
      : typeof idPayload?.preferred_username === 'string' &&
          idPayload.preferred_username.trim().length > 0
        ? idPayload.preferred_username.trim()
        : 'Resident';

  return {
    userId: sub,
    displayName: rawName.slice(0, 120),
    role: getPrimaryRole(groups),
    groups,
  };
}

function getOrCreateServerRunner(
  customPath?: string,
): ReturnType<typeof createServerRunner> | null {
  const outputsPath = customPath ?? DEFAULT_OUTPUTS_PATH;
  const existing = cachedRunners.get(outputsPath);
  if (existing) {
    return existing;
  }

  const outputs = loadAmplifyOutputs(outputsPath);
  if (!outputs) {
    console.warn(
      '[auth/cognito] amplify_outputs.json not found; Cognito server session unavailable.',
    );
    return null;
  }

  const runner = createServerRunner({
    config: outputs as Parameters<typeof createServerRunner>[0]['config'],
  });
  cachedRunners.set(outputsPath, runner);
  return runner;
}

export async function getCognitoServerSession(
  customRunner?: Pick<
    ReturnType<typeof createServerRunner>,
    'runWithAmplifyServerContext'
  >,
): Promise<CognitoRawSession | null> {
  const runner = customRunner ?? getOrCreateServerRunner();
  if (!runner) {
    return null;
  }

  try {
    const tokens = await runner.runWithAmplifyServerContext({
      nextServerContext: { cookies },
      operation: async (contextSpec) => {
        const session = await fetchAuthSession(contextSpec);
        return session.tokens ?? null;
      },
    });
    return extractCognitoSessionFromTokens(tokens);
  } catch {
    return null;
  }
}

export function createCognitoAuthPort(
  profileOps: Pick<AuthPort, 'getUserProfile' | 'updateHideNamePublicly'>,
): AuthPort {
  return {
    async getCurrentSession() {
      const session = await getCognitoServerSession();
      if (!session) {
        return { ok: true, data: null };
      }
      return {
        ok: true,
        data: {
          userId: session.userId,
          displayName: session.displayName,
          groups: session.groups,
          mode: 'cognito',
        },
      };
    },
    getUserProfile: profileOps.getUserProfile,
    updateHideNamePublicly: profileOps.updateHideNamePublicly,
  };
}
