import { pathToFileURL } from 'node:url';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  runAwsLiveProbes,
  sanitizeErrorCode,
  type ProbeCheckResult,
} from '../src/lib/aws/health-probe-core';

async function runS3Roundtrip(region: string, bucket: string): Promise<ProbeCheckResult> {
  const startedAt = performance.now();
  const s3 = new S3Client({ region });
  const key = `evidence/raw/health-probe/roundtrip-${Date.now()}.txt`;
  let uploaded = false;

  try {
    const signedUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: 'text/plain' }),
      { expiresIn: 60 },
    );
    const putResponse = await fetch(signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain' },
      body: 'civiclens-smoke-roundtrip',
    });
    if (!putResponse.ok) {
      return {
        ok: false,
        latencyMs: Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100),
        errorCode: `Http${putResponse.status}`,
      };
    }
    uploaded = true;
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return {
      ok: true,
      latencyMs: Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100),
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100),
      errorCode: sanitizeErrorCode(error),
    };
  } finally {
    if (uploaded) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      } catch (cleanupError) {
        console.warn(
          `WARN: Failed to clean up smoke-probe object (${sanitizeErrorCode(cleanupError)}).`,
        );
      }
    }
  }
}

function formatResult(name: string, result: ProbeCheckResult): string {
  const parts = [`ok=${result.ok}`, `latencyMs=${result.latencyMs}`];
  if (result.skipped) parts.push('skipped=true');
  if (result.dimensions !== undefined) parts.push(`dimensions=${result.dimensions}`);
  if (result.errorCode) parts.push(`errorCode=${result.errorCode}`);
  return `  - ${name}: ${parts.join(' ')}`;
}

async function main(): Promise<void> {
  const region = process.env.AWS_REGION?.trim() || 'ap-south-1';
  const bedrockRegion = process.env.BEDROCK_REGION?.trim() || region;
  const visionModelId =
    process.env.BEDROCK_VISION_MODEL_ID?.trim() || 'amazon.nova-lite-v1:0';
  const embedModelId =
    process.env.BEDROCK_EMBED_MODEL_ID?.trim() || 'cohere.embed-multilingual-v3';
  const evidenceBucketName = process.env.EVIDENCE_BUCKET_NAME?.trim() || undefined;
  const auroraClusterArn = process.env.AURORA_CLUSTER_ARN?.trim() || undefined;
  const auroraSecretArn = process.env.AURORA_SECRET_ARN?.trim() || undefined;
  const auroraDatabaseName = process.env.AURORA_DATABASE_NAME?.trim() || 'civiclens';
  const roundtripEnabled = process.argv.includes('--roundtrip');

  const report = await runAwsLiveProbes({
    region,
    bedrockRegion,
    visionModelId,
    embedModelId,
    evidenceBucketName,
    auroraClusterArn,
    auroraSecretArn,
    auroraDatabaseName,
  });

  console.log('AWS Live Probe Summary:');
  console.log(formatResult('s3', report.checks.s3));
  console.log(formatResult('transcribe', report.checks.transcribe));
  console.log(formatResult('bedrockConverse', report.checks.bedrockConverse));
  console.log(formatResult('bedrockEmbedding', report.checks.bedrockEmbedding));
  console.log(formatResult('auroraDataApi', report.checks.auroraDataApi));

  let overallOk = report.ok;

  if (roundtripEnabled) {
    if (!evidenceBucketName) {
      console.log(
        formatResult('s3Roundtrip', {
          ok: false,
          latencyMs: 0,
          skipped: true,
          errorCode: 'BucketNotConfigured',
        }),
      );
      overallOk = false;
    } else {
      const roundtripResult = await runS3Roundtrip(region, evidenceBucketName);
      console.log(formatResult('s3Roundtrip', roundtripResult));
      if (!roundtripResult.ok) {
        overallOk = false;
      }
    }
  }

  if (!overallOk) {
    console.error('FAIL: One or more AWS live smoke checks failed.');
    process.exitCode = 1;
    return;
  }

  console.log('PASS: All AWS live smoke checks succeeded.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(`FAIL: Smoke test crashed (${sanitizeErrorCode(error)}).`);
    process.exitCode = 1;
  });
}
