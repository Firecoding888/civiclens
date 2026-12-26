// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const AMPLIFY_YML_PATH = resolve(process.cwd(), 'amplify.yml');
const content = readFileSync(AMPLIFY_YML_PATH, 'utf8');
const activeLines = content
  .split(/\r?\n/)
  .filter((line) => !line.trimStart().startsWith('#'))
  .join('\n');

describe('amplify.yml build specification and secret hygiene', () => {
  it('pins Node 24 and runs npm install workaround without --force or --legacy-peer-deps', () => {
    expect(activeLines).toContain('version: 1');
    expect(activeLines).toContain('nvm install 24');
    expect(activeLines).toContain('nvm use 24');
    expect(activeLines).toContain(
      'npm install --no-audit --no-fund --prefer-offline --cache .npm',
    );
    expect(activeLines).not.toMatch(/\bnpm ci\b/);
    expect(activeLines).not.toContain('--force');
    expect(activeLines).not.toContain('--legacy-peer-deps');
  });

  it('removes stale .env.production before writing allowlisted keys and running build', () => {
    const rmIndex = activeLines.indexOf('rm -f .env.production');
    const printfIndex = activeLines.indexOf("printf '%s=%s\\n'");
    const buildIndex = activeLines.indexOf('npm run build');

    expect(rmIndex).toBeGreaterThan(-1);
    expect(printfIndex).toBeGreaterThan(rmIndex);
    expect(buildIndex).toBeGreaterThan(printfIndex);
  });

  it('includes every allowlisted non-secret runtime environment variable', () => {
    const requiredAllowlist = [
      'DATA_SOURCE',
      'AI_MODE',
      'STORAGE_MODE',
      'AUTH_MODE',
      'ALLOW_DEMO_FALLBACK',
      'AWS_REGION',
      'BEDROCK_REGION',
      'BEDROCK_VISION_MODEL_ID',
      'BEDROCK_EMBED_MODEL_ID',
      'AI_PIPELINE_FUNCTION_NAME',
      'BEDROCK_STRICT_TOOLS',
      'AURORA_DATABASE_NAME',
      'AURORA_MIN_ACU',
      'EVIDENCE_BUCKET_NAME',
      'ALLOWED_CORS_ORIGINS',
      'NEXT_PUBLIC_MAP_STYLE_URL',
      'NEXT_PUBLIC_COGNITO_USER_POOL_ID',
      'NEXT_PUBLIC_COGNITO_CLIENT_ID',
      'NEXT_PUBLIC_COGNITO_REGION',
    ];

    for (const key of requiredAllowlist) {
      expect(activeLines).toMatch(new RegExp(`\\b${key}\\b`));
    }
  });

  it('excludes forbidden dumps, sensitive identifiers, and NEXT_PUBLIC secrets', () => {
    expect(activeLines).not.toContain('env >> .env.production');
    expect(activeLines).not.toContain('printenv >>');
    expect(activeLines).not.toContain('SESSION_SECRET');
    expect(activeLines).not.toContain('HEALTH_PROBE_TOKEN');
    expect(activeLines).not.toContain('AURORA_SECRET_ARN');
    expect(activeLines).not.toContain('AURORA_CLUSTER_ARN');
    expect(activeLines).not.toContain('AWS_SECRET_ACCESS_KEY');
    expect(activeLines).not.toContain('AWS_SESSION_TOKEN');
    expect(activeLines).not.toContain('AWS_ACCESS_KEY_ID');
    expect(activeLines).not.toMatch(/NEXT_PUBLIC_[A-Z0-9_]*(SECRET|TOKEN|KEY)/);

    expect(content).not.toContain('env >> .env.production');
    expect(content).not.toContain('SESSION_SECRET');
    expect(content).not.toContain('HEALTH_PROBE_TOKEN');
    expect(content).not.toContain('AURORA_SECRET_ARN');
  });

  it('publishes .next artifacts and caches .next/cache and .npm', () => {
    expect(activeLines).toMatch(/baseDirectory:\s*\.next\b/);
    expect(activeLines).toContain("'**/*'");
    expect(activeLines).toContain('.next/cache/**/*');
    expect(activeLines).toContain('.npm/**/*');
  });
});
