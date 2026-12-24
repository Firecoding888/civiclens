// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  extractCognitoSessionFromTokens,
  getCognitoServerSession,
  getPublicCognitoConfig,
} from '@/lib/auth/cognito-server';

describe('src/lib/auth/cognito-server.ts', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    vi.unstubAllEnvs();
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('extracts valid cognito:groups and filters out unknown claims', () => {
    const session = extractCognitoSessionFromTokens({
      accessToken: {
        payload: {
          sub: 'cog-user-001',
          'cognito:groups': ['analysts', 'super_admin', 'moderators'],
        },
      },
      idToken: {
        payload: {
          name: 'Priya Sharma',
          email: 'priya@civiclens.in',
        },
      },
    });

    expect(session).toEqual({
      userId: 'cog-user-001',
      displayName: 'Priya Sharma',
      role: 'moderators',
      groups: ['analysts', 'moderators'],
    });
  });

  it('defaults missing or empty cognito:groups to lowest-privilege residents', () => {
    const missingGroups = extractCognitoSessionFromTokens({
      accessToken: { payload: { sub: 'cog-user-002' } },
      idToken: { payload: { preferred_username: 'new.resident' } },
    });
    expect(missingGroups).toEqual({
      userId: 'cog-user-002',
      displayName: 'new.resident',
      role: 'residents',
      groups: ['residents'],
    });

    const unknownOnly = extractCognitoSessionFromTokens({
      accessToken: {
        payload: { sub: 'cog-user-003', 'cognito:groups': ['admin'] },
      },
      idToken: { payload: {} },
    });
    expect(unknownOnly).toEqual({
      userId: 'cog-user-003',
      displayName: 'Resident',
      role: 'residents',
      groups: ['residents'],
    });
  });

  it('returns null when accessToken sub is missing', () => {
    expect(extractCognitoSessionFromTokens(null)).toBeNull();
    expect(extractCognitoSessionFromTokens({})).toBeNull();
    expect(
      extractCognitoSessionFromTokens({
        accessToken: { payload: { 'cognito:groups': ['moderators'] } },
      }),
    ).toBeNull();
  });

  it('loads only non-secret public Cognito config dynamically and handles missing outputs safely', () => {
    vi.stubEnv('NEXT_PUBLIC_COGNITO_USER_POOL_ID', '');
    vi.stubEnv('NEXT_PUBLIC_COGNITO_USER_POOL_CLIENT_ID', '');
    vi.stubEnv('NEXT_PUBLIC_COGNITO_REGION', '');

    const dir = mkdtempSync(path.join(os.tmpdir(), 'civiclens-cog-'));
    tempDirs.push(dir);
    const missingPath = path.join(dir, 'does-not-exist.json');

    expect(getPublicCognitoConfig(missingPath)).toBeNull();

    const outputsPath = path.join(dir, 'amplify_outputs.json');
    writeFileSync(
      outputsPath,
      JSON.stringify({
        auth: {
          user_pool_id: 'ap-south-1_TestPool123',
          user_pool_client_id: 'client1234567890',
          aws_region: 'ap-south-1',
          internal_secret_never_expose: 'should-not-appear',
        },
        custom: {
          auroraSecretArn: 'arn:aws:secretsmanager:ap-south-1:123:secret:x',
        },
      }),
      'utf8',
    );

    const cfg = getPublicCognitoConfig(outputsPath);
    expect(cfg).toEqual({
      userPoolId: 'ap-south-1_TestPool123',
      userPoolClientId: 'client1234567890',
      region: 'ap-south-1',
    });
    expect(Object.keys(cfg!).sort()).toEqual([
      'region',
      'userPoolClientId',
      'userPoolId',
    ]);
  });

  it('returns null cleanly when custom runner reports unauthenticated or throws', async () => {
    const emptyRunner = {
      runWithAmplifyServerContext: vi.fn().mockResolvedValue(null),
    };
    expect(await getCognitoServerSession(emptyRunner)).toBeNull();

    const throwingRunner = {
      runWithAmplifyServerContext: vi
        .fn()
        .mockRejectedValue(new Error('No valid session')),
    };
    expect(await getCognitoServerSession(throwingRunner)).toBeNull();
  });
});
