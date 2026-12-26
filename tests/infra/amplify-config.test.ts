// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(process.cwd());

function readRepoFile(relativePath: string): string {
  return readFileSync(resolve(ROOT, relativePath), 'utf8');
}

describe('Amplify Gen 2 backend configuration (INFRA-01)', () => {
  it('defines Cognito auth with email login and lowercase plural groups', () => {
    const authSource = readRepoFile('amplify/auth/resource.ts');
    expect(authSource).toMatch(/email:\s*true/);
    expect(authSource).toMatch(/groups:\s*\[\s*'residents'\s*,\s*'moderators'\s*,\s*'analysts'\s*\]/);
    expect(authSource).toContain('fullname');
    expect(authSource).toContain('preferredUsername');
  });

  it('isolates private raw/audio/transcribe prefixes from public cleared assets', () => {
    const storageSource = readRepoFile('amplify/storage/resource.ts');

    const rawBlock = storageSource.match(/'evidence\/raw\/\{entity_id\}\/\*':\s*\[([\s\S]*?)\n\s*\],/)?.[1];
    expect(rawBlock).toBeDefined();
    expect(rawBlock).toContain("allow.entity('identity')");
    expect(rawBlock).toContain("allow.groups(['moderators', 'analysts'])");
    expect(rawBlock).not.toContain('allow.guest');

    const publicBlock = storageSource.match(/'evidence\/public\/\*':\s*\[([\s\S]*?)\n\s*\],/)?.[1];
    expect(publicBlock).toBeDefined();
    expect(publicBlock).toContain("allow.guest.to(['read'])");
    expect(publicBlock).toContain("allow.groups(['moderators'])");

    const audioBlock = storageSource.match(/'audio\/uploads\/\{entity_id\}\/\*':\s*\[([\s\S]*?)\n\s*\],/)?.[1];
    expect(audioBlock).toBeDefined();
    expect(audioBlock).toContain("allow.entity('identity')");
    expect(audioBlock).not.toContain('allow.guest');

    const transcribeBlock = storageSource.match(/'transcribe\/output\/\*':\s*\[([\s\S]*?)\n\s*\],/)?.[1];
    expect(transcribeBlock).toBeDefined();
    expect(transcribeBlock).toContain("allow.groups(['moderators'])");
    expect(transcribeBlock).not.toContain('allow.guest');
  });

  it('declares Node 22 Lambda stubs with explicit timeouts and no reserved AWS_REGION override', () => {
    const aiPipelineRes = readRepoFile('amplify/functions/ai-pipeline/resource.ts');
    expect(aiPipelineRes).toMatch(/runtime:\s*22/);
    expect(aiPipelineRes).toMatch(/timeoutSeconds:\s*120/);
    expect(aiPipelineRes).toMatch(/memoryMB:\s*512/);
    expect(aiPipelineRes).not.toMatch(/environment:\s*\{[^}]*AWS_REGION\s*:/);
    expect(aiPipelineRes).not.toContain('$amplify/env');

    const healthProbeRes = readRepoFile('amplify/functions/health-probe/resource.ts');
    expect(healthProbeRes).toMatch(/runtime:\s*22/);
    expect(healthProbeRes).toMatch(/timeoutSeconds:\s*30/);
    expect(healthProbeRes).toMatch(/memoryMB:\s*256/);
    expect(healthProbeRes).not.toMatch(/environment:\s*\{[^}]*AWS_REGION\s*:/);
    expect(healthProbeRes).not.toContain('$amplify/env');
  });

  it('documents the Transcribe IdentifyMultipleLanguages constraint in ai-pipeline handler', () => {
    const handlerSource = readRepoFile('amplify/functions/ai-pipeline/handler.ts');
    expect(handlerSource).toContain('IdentifyMultipleLanguages');
    expect(handlerSource).toContain('ContentRedaction');
    expect(handlerSource).toContain('LanguageModelName');
  });

  it('isolates amplify/ TypeScript and ESLint configs from the Next.js 16 app', () => {
    const rootTsConfig = JSON.parse(readRepoFile('tsconfig.json')) as { exclude?: string[] };
    expect(rootTsConfig.exclude).toContain('amplify');
    expect(rootTsConfig.exclude).toContain('.amplify');

    const amplifyTsConfig = JSON.parse(readRepoFile('amplify/tsconfig.json')) as {
      compilerOptions?: { strict?: boolean; paths?: Record<string, string[]> };
    };
    expect(amplifyTsConfig.compilerOptions?.strict).toBe(true);
    expect(amplifyTsConfig.compilerOptions?.paths?.['$amplify/*']).toEqual(['../.amplify/generated/*']);

    const eslintConfig = readRepoFile('eslint.config.mjs');
    expect(eslintConfig).toContain("'.amplify/**'");
    expect(eslintConfig).toContain("'amplify/**'");

    const gitignore = readRepoFile('.gitignore');
    expect(gitignore).toContain('.amplify/');
    expect(gitignore).toContain('amplify_outputs*.json');
    expect(gitignore).toContain('.env.production');
  });

  it('wires CORS, Aurora construct, Data API grants, and least-privilege IAM in amplify/backend.ts', () => {
    const backendSource = readRepoFile('amplify/backend.ts');
    expect(backendSource).toContain('backend.storage.resources.bucket');
    expect(backendSource).toContain('cfnBucket.corsConfiguration');
    expect(backendSource).toContain('AuroraServerlessConstruct');
    expect(backendSource).toContain('grantDataApiAccess');
    expect(backendSource).toContain('BEDROCK_REGION');
    expect(backendSource).toContain('arn:aws:bedrock:*::foundation-model/');
    expect(backendSource).toContain(':inference-profile/*');
    expect(backendSource).toMatch(/stage\s*===\s*'prod'[\s\S]*origins\.includes\('\*'\)/);
    expect(backendSource).not.toContain('AdministratorAccess');
    expect(backendSource).not.toContain("'s3:*'");
    expect(backendSource).not.toContain('"s3:*"');
    expect(backendSource).not.toContain("'s3:HeadObject'");
    expect(backendSource).not.toContain('"s3:HeadObject"');
    expect(backendSource).not.toContain("'bedrock:Converse'");
    expect(backendSource).not.toContain('"bedrock:Converse"');
    expect(backendSource).toMatch(/actions:\s*\['bedrock:InvokeModel'\]/);
    expect(backendSource).toMatch(
      /actions:\s*\['s3:PutObject',\s*'s3:GetObject'\],\s*resources:\s*\[`\$\{bucket\.bucketArn\}\/evidence\/raw\/health-probe\/\*`\]/,
    );
  });

  it('gates Aurora, Data API grants, and Aurora outputs behind ENABLE_AURORA=true (default false)', () => {
    const backendSource = readRepoFile('amplify/backend.ts');
    expect(backendSource).toMatch(
      /const enableAurora =\s*process\.env\.ENABLE_AURORA\?\.trim\(\)\.toLowerCase\(\) === 'true';/,
    );
    expect(backendSource).toMatch(
      /if \(enableAurora\) \{[\s\S]*createStack\('CivicLensAurora'\)[\s\S]*new AuroraServerlessConstruct\([\s\S]*grantDataApiAccess\(aiPipelineLambda\)[\s\S]*grantDataApiAccess\(healthProbeLambda\)/,
    );
    expect(backendSource).toContain('cdk.Stack.of(aiPipelineLambda).account');
  });
});
