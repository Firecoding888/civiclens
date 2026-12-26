import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getActiveAdapterModes } from '@/core/adapters';
import { runAwsLiveProbesFromEnv } from '@/lib/aws/health-probe';
import { resolveServerSecret } from '@/lib/aws/ssm-secrets';
import { computeAdapterModes, parseAppEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

function verifyHealthToken(provided: string, expected: string): boolean {
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest();
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest();
  return provided.length > 0 && expected.length > 0 && timingSafeEqual(providedDigest, expectedDigest);
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);

  if (url.searchParams.get('probe') !== 'live') {
    const modes = getActiveAdapterModes();
    return NextResponse.json(
      {
        status: 'ok',
        dataSource: modes.dataSource,
        aiMode: modes.aiMode,
        storageMode: modes.storageMode,
        authMode: modes.authMode,
        isDemoMode: modes.isDemoMode,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  const env = parseAppEnv();
  let expectedToken: string | undefined;
  try {
    expectedToken = await resolveServerSecret({
      directValue: env.HEALTH_PROBE_TOKEN,
      paramName: env.HEALTH_PROBE_PARAM_NAME,
      region: env.AWS_REGION,
    });
  } catch {
    return NextResponse.json(
      { status: 'error', errorCode: 'ProbeTokenUnavailable' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  if (!expectedToken) {
    return NextResponse.json(
      { status: 'error', errorCode: 'ProbeTokenUnconfigured' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const providedToken = request.headers.get('x-health-token') ?? '';
  if (!verifyHealthToken(providedToken, expectedToken)) {
    return NextResponse.json(
      { status: 'error', errorCode: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const modes = computeAdapterModes(env);
  const report = await runAwsLiveProbesFromEnv();

  return NextResponse.json(
    {
      status: report.ok ? 'ok' : 'degraded',
      dataSource: modes.dataSource,
      aiMode: modes.aiMode,
      storageMode: modes.storageMode,
      authMode: modes.authMode,
      isDemoMode: modes.isDemoMode,
      probe: report,
    },
    { status: report.ok ? 200 : 503, headers: NO_STORE_HEADERS },
  );
}
