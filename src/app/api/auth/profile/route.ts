import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getPorts } from '@/core/adapters';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

const UpdateProfileSchema = z
  .object({
    hideNamePublicly: z.boolean(),
  })
  .strict();

export async function PATCH(request: Request): Promise<NextResponse> {
  let session;
  try {
    session = await requireSession();
  } catch (error) {
    if (error instanceof AuthzError) {
      return NextResponse.json(
        { error: error.code },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: 'UNAUTHENTICATED' },
      { status: 401, headers: NO_STORE_HEADERS },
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

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid profile update payload.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const result = await getPorts().auth.updateHideNamePublicly(
    session.userId,
    parsed.data.hideNamePublicly,
    {
      displayName: session.displayName,
      role: session.role,
    },
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: 'Unable to update privacy preference.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { ok: true, hideNamePublicly: result.data.hideNamePublicly },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
