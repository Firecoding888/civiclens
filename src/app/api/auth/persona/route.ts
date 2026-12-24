import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getPorts } from '@/core/adapters';
import {
  DemoPersonaKeySchema,
  getDemoPersonaByKey,
  PublicSessionUserSchema,
  sanitizeNextPath,
} from '@/core/domain/auth';
import {
  buildSessionCookieOptions,
  LOCAL_SESSION_COOKIE,
  signLocalSessionToken,
} from '@/lib/auth/local-session';
import { parseAppEnv } from '@/lib/env';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

const PersonaRequestSchema = z
  .object({
    persona: DemoPersonaKeySchema,
    next: z.string().optional(),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const env = parseAppEnv();

  if (env.AUTH_MODE !== 'local') {
    return NextResponse.json(
      { error: 'Local demo persona sign-in is disabled.' },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  if (env.NODE_ENV === 'production' && !env.ALLOW_DEMO_FALLBACK) {
    return NextResponse.json(
      { error: 'Demo persona sign-in is disabled in production.' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = PersonaRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid persona request.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const persona = getDemoPersonaByKey(parsed.data.persona);
  if (!persona) {
    return NextResponse.json(
      { error: 'Unknown demo persona.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const token = signLocalSessionToken({
    userId: persona.userId,
    displayName: persona.displayName,
    role: persona.role,
    groups: [...persona.groups],
    isDemoPersona: true,
  });

  let hideNamePublicly = false;
  try {
    const profileResult = await getPorts().auth.getUserProfile(persona.userId);
    if (profileResult.ok && profileResult.data) {
      hideNamePublicly = profileResult.data.hideNamePublicly;
    }
  } catch {
    hideNamePublicly = false;
  }

  const user = PublicSessionUserSchema.parse({
    userId: persona.userId,
    displayName: persona.displayName,
    role: persona.role,
    groups: [...persona.groups],
    hideNamePublicly,
    mode: 'local',
    isDemoPersona: true,
  });

  const redirectTo = sanitizeNextPath(parsed.data.next, persona.defaultRedirect);

  const response = NextResponse.json(
    { user, redirectTo },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  response.cookies.set(
    LOCAL_SESSION_COOKIE,
    token,
    buildSessionCookieOptions(request),
  );
  return response;
}
