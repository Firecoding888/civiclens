// @vitest-environment node
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getServerSessionMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getServerSession: () => getServerSessionMock(),
}));

import { POST as analyzePOST } from '@/app/api/reports/analyze/route';
import { GET as jobGET } from '@/app/api/reports/jobs/[jobId]/route';
import { POST as submitPOST } from '@/app/api/reports/submit/route';
import { POST as transcribePOST } from '@/app/api/reports/transcribe/route';
import {
  GET as localUploadGET,
  PUT as localUploadPUT,
} from '@/app/api/reports/uploads/local/[...key]/route';
import { POST as presignPOST } from '@/app/api/reports/uploads/presign/route';
import { resetAdapterCache } from '@/core/adapters';
import { getLocalStore, resetLocalStore } from '@/core/adapters/local/store';
import {
  LOCAL_JOBS_DIR,
  LOCAL_UPLOADS_DIR,
} from '@/core/adapters/local/upload-store';
import {
  LOCAL_CLASSIFIER_MODEL_ID,
  PHOTO_MAX_BYTES,
  PROMPT_VERSION,
  type ReportJobRecord,
} from '@/core/domain/report-intake';
import { DEMO_PERSONA_IDS } from '@/core/seed/delhi-ncr';

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);

const VALID_WEBM_BYTES = new Uint8Array([
  0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01,
]);

const RESIDENT_A = {
  userId: DEMO_PERSONA_IDS.resident.id,
  displayName: DEMO_PERSONA_IDS.resident.displayName,
  role: 'residents' as const,
  groups: ['residents' as const],
  hideNamePublicly: false,
  mode: 'local' as const,
  isDemoPersona: true,
};

const RESIDENT_B = {
  userId: 'resident-b-test-user',
  displayName: 'Resident Two',
  role: 'residents' as const,
  groups: ['residents' as const],
  hideNamePublicly: false,
  mode: 'local' as const,
  isDemoPersona: false,
};

const MODERATOR = {
  userId: DEMO_PERSONA_IDS.moderator.id,
  displayName: DEMO_PERSONA_IDS.moderator.displayName,
  role: 'moderators' as const,
  groups: ['moderators' as const],
  hideNamePublicly: false,
  mode: 'local' as const,
  isDemoPersona: true,
};

const createdUploadKeys = new Set<string>();
const createdJobIds = new Set<string>();

function cleanupArtifacts(): void {
  for (const key of createdUploadKeys) {
    const filePath = path.join(LOCAL_UPLOADS_DIR, key);
    if (existsSync(filePath)) rmSync(filePath, { force: true });
    if (existsSync(`${filePath}.meta.json`)) {
      rmSync(`${filePath}.meta.json`, { force: true });
    }
  }
  createdUploadKeys.clear();

  for (const jobId of createdJobIds) {
    const filePath = path.join(LOCAL_JOBS_DIR, `${jobId}.json`);
    if (existsSync(filePath)) rmSync(filePath, { force: true });
  }
  createdJobIds.clear();

  for (const ownerDir of [RESIDENT_A.userId, RESIDENT_B.userId]) {
    const photoOwnerDir = path.join(
      LOCAL_UPLOADS_DIR,
      'evidence',
      'raw',
      ownerDir,
    );
    const audioOwnerDir = path.join(
      LOCAL_UPLOADS_DIR,
      'audio',
      'uploads',
      ownerDir,
    );
    if (existsSync(photoOwnerDir)) {
      rmSync(photoOwnerDir, { recursive: true, force: true });
    }
    if (existsSync(audioOwnerDir)) {
      rmSync(audioOwnerDir, { recursive: true, force: true });
    }
  }
}

describe('src/app/api/reports/* routes', () => {
  beforeEach(() => {
    resetAdapterCache();
    resetLocalStore();
    getServerSessionMock.mockReset();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
    vi.stubEnv('ALLOW_DEMO_FALLBACK', 'true');
  });

  afterEach(() => {
    cleanupArtifacts();
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('enforces 401 unauthenticated with Cache-Control: no-store on all 6 routes', async () => {
    getServerSessionMock.mockResolvedValue(null);

    const presignRes = await presignPOST(
      new Request('http://localhost:3000/api/reports/uploads/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'photo',
          fileName: 'pothole.png',
          contentType: 'image/png',
          sizeBytes: 128,
        }),
      }),
    );
    expect(presignRes.status).toBe(401);
    expect(presignRes.headers.get('cache-control')).toBe('no-store');

    const putRes = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local/a', {
        method: 'PUT',
        body: VALID_PNG_BYTES,
      }),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', RESIDENT_A.userId, 'file1.png'],
        }),
      },
    );
    expect(putRes.status).toBe(401);
    expect(putRes.headers.get('cache-control')).toBe('no-store');

    const getRes = await localUploadGET(
      new Request('http://localhost:3000/api/reports/uploads/local/a'),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', RESIDENT_A.userId, 'file1.png'],
        }),
      },
    );
    expect(getRes.status).toBe(401);
    expect(getRes.headers.get('cache-control')).toBe('no-store');

    const transcribeRes = await transcribePOST(
      new Request('http://localhost:3000/api/reports/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          audioKey: `audio/uploads/${RESIDENT_A.userId}/clip1.webm`,
          languageHint: 'auto',
        }),
      }),
    );
    expect(transcribeRes.status).toBe(401);
    expect(transcribeRes.headers.get('cache-control')).toBe('no-store');

    const analyzeRes = await analyzePOST(
      new Request('http://localhost:3000/api/reports/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          descriptionText: 'Deep pothole near metro gate',
          lat: 28.6139,
          lng: 77.209,
        }),
      }),
    );
    expect(analyzeRes.status).toBe(401);
    expect(analyzeRes.headers.get('cache-control')).toBe('no-store');

    const jobRes = await jobGET(
      new Request('http://localhost:3000/api/reports/jobs/job-1'),
      { params: Promise.resolve({ jobId: 'job-1' }) },
    );
    expect(jobRes.status).toBe(401);
    expect(jobRes.headers.get('cache-control')).toBe('no-store');

    const submitRes = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Deep pothole on main road',
          normalizedSummaryEn: 'Large pothole causing traffic hazard near market.',
          category: 'pothole',
          severity: 4,
          suggestedAgency: 'PWD',
          originalLanguage: 'en',
          lat: 28.6139,
          lng: 77.209,
          hideNamePublicly: true,
        }),
      }),
    );
    expect(submitRes.status).toBe(401);
    expect(submitRes.headers.get('cache-control')).toBe('private, no-store');
  });

  it('enforces 403 IDOR checks across local PUT/GET, transcribe, analyze, job GET, and submit', async () => {
    // Upload photo & create job as Resident A
    getServerSessionMock.mockResolvedValue(RESIDENT_A);
    const photoKey = `evidence/raw/${RESIDENT_A.userId}/idor-photo.png`;
    const audioKey = `audio/uploads/${RESIDENT_A.userId}/idor-audio.webm`;
    createdUploadKeys.add(photoKey);

    const putA = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        body: VALID_PNG_BYTES,
      }),
      { params: Promise.resolve({ key: [encodeURIComponent(photoKey)] }) },
    );
    expect(putA.status).toBe(200);

    const analyzeA = await analyzePOST(
      new Request('http://localhost:3000/api/reports/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          photoKey,
          descriptionText: 'Deep pothole near metro gate',
          lat: 28.6139,
          lng: 77.209,
        }),
      }),
    );
    expect(analyzeA.status).toBe(202);
    const { jobId: residentAJobId } = (await analyzeA.json()) as {
      jobId: string;
    };
    createdJobIds.add(residentAJobId);

    // Switch to Resident B — every cross-user access must return 403
    getServerSessionMock.mockResolvedValue(RESIDENT_B);

    const putB = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        body: VALID_PNG_BYTES,
      }),
      { params: Promise.resolve({ key: photoKey.split('/') }) },
    );
    expect(putB.status).toBe(403);

    const getB = await localUploadGET(
      new Request('http://localhost:3000/api/reports/uploads/local'),
      { params: Promise.resolve({ key: photoKey.split('/') }) },
    );
    expect(getB.status).toBe(403);

    const transcribeB = await transcribePOST(
      new Request('http://localhost:3000/api/reports/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ audioKey, languageHint: 'auto' }),
      }),
    );
    expect(transcribeB.status).toBe(403);

    const analyzeB = await analyzePOST(
      new Request('http://localhost:3000/api/reports/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          photoKey,
          descriptionText: 'Trying to read another user photo',
          lat: 28.6139,
          lng: 77.209,
        }),
      }),
    );
    expect(analyzeB.status).toBe(403);

    const jobB = await jobGET(
      new Request(`http://localhost:3000/api/reports/jobs/${residentAJobId}`),
      { params: Promise.resolve({ jobId: residentAJobId }) },
    );
    expect(jobB.status).toBe(403);

    const submitCrossKey = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Cross-user photo attempt',
          normalizedSummaryEn: 'Attempt to attach another resident photo key.',
          category: 'pothole',
          severity: 3,
          suggestedAgency: 'PWD',
          originalLanguage: 'en',
          lat: 28.6139,
          lng: 77.209,
          photoKey,
          hideNamePublicly: true,
        }),
      }),
    );
    expect(submitCrossKey.status).toBe(403);

    const submitCrossJob = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Cross-user job attempt',
          normalizedSummaryEn: 'Attempt to reuse another resident AI job ID.',
          category: 'pothole',
          severity: 3,
          suggestedAgency: 'PWD',
          originalLanguage: 'en',
          lat: 28.6139,
          lng: 77.209,
          jobId: residentAJobId,
          hideNamePublicly: true,
        }),
      }),
    );
    expect(submitCrossJob.status).toBe(403);

    // Moderator can GET Resident A's uploaded photo (read-only oversight)
    getServerSessionMock.mockResolvedValue(MODERATOR);
    const getMod = await localUploadGET(
      new Request('http://localhost:3000/api/reports/uploads/local'),
      { params: Promise.resolve({ key: photoKey.split('/') }) },
    );
    expect(getMod.status).toBe(200);
    expect(getMod.headers.get('x-content-type-options')).toBe('nosniff');
    expect(getMod.headers.get('cache-control')).toBe('private, no-store');
  });

  it('rejects invalid JSON, out-of-bounds coords, traversal, jobs/*.json as media, oversize, and spoofed magic bytes', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_A);

    const badJson = await analyzePOST(
      new Request('http://localhost:3000/api/reports/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{not-json',
      }),
    );
    expect(badJson.status).toBe(400);

    const badCoords = await analyzePOST(
      new Request('http://localhost:3000/api/reports/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          descriptionText: 'Outside Delhi NCR',
          lat: 19.076,
          lng: 72.8777,
        }),
      }),
    );
    expect(badCoords.status).toBe(400);

    const traversal = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        body: VALID_PNG_BYTES,
      }),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', '..', 'secret.png'],
        }),
      },
    );
    expect(traversal.status).toBe(400);

    const jobKeyAsMedia = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fake: true }),
      }),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', RESIDENT_A.userId, 'jobs', 'job-1.json'],
        }),
      },
    );
    expect(jobKeyAsMedia.status).toBe(400);

    const jobKeyInTranscribe = await transcribePOST(
      new Request('http://localhost:3000/api/reports/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          audioKey: `evidence/raw/${RESIDENT_A.userId}/jobs/job-1.json`,
          languageHint: 'auto',
        }),
      }),
    );
    expect(jobKeyInTranscribe.status).toBe(400);

    const oversizePresign = await presignPOST(
      new Request('http://localhost:3000/api/reports/uploads/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'photo',
          fileName: 'huge.png',
          contentType: 'image/png',
          sizeBytes: PHOTO_MAX_BYTES + 1,
        }),
      }),
    );
    expect(oversizePresign.status).toBe(413);

    const spoofedPhoto = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        headers: { 'content-type': 'image/jpeg' },
        body: new TextEncoder().encode('<script>alert(1)</script>'),
      }),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', RESIDENT_A.userId, 'spoof.jpg'],
        }),
      },
    );
    expect(spoofedPhoto.status).toBe(415);

    const spoofedAudio = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        headers: { 'content-type': 'audio/webm' },
        body: new TextEncoder().encode('<html>not audio</html>'),
      }),
      {
        params: Promise.resolve({
          key: ['audio', 'uploads', RESIDENT_A.userId, 'spoof.webm'],
        }),
      },
    );
    expect(spoofedAudio.status).toBe(415);

    // Local upload routes must return 404 when STORAGE_MODE=s3
    vi.stubEnv('STORAGE_MODE', 's3');
    resetAdapterCache();
    const s3Get = await localUploadGET(
      new Request('http://localhost:3000/api/reports/uploads/local'),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', RESIDENT_A.userId, 'file.png'],
        }),
      },
    );
    expect(s3Get.status).toBe(404);
    const s3Put = await localUploadPUT(
      new Request('http://localhost:3000/api/reports/uploads/local', {
        method: 'PUT',
        body: VALID_PNG_BYTES,
      }),
      {
        params: Promise.resolve({
          key: ['evidence', 'raw', RESIDENT_A.userId, 'file.png'],
        }),
      },
    );
    expect(s3Put.status).toBe(404);
  });

  it('completes full local workflow: presign -> PUT -> transcribe -> analyze (mismatch) -> submit -> provenance clamped', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_A);

    // 1. Presign photo + audio
    const photoPresignRes = await presignPOST(
      new Request('http://localhost:3000/api/reports/uploads/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'photo',
          fileName: 'pothole-mismatch.png',
          contentType: 'image/png',
          sizeBytes: VALID_PNG_BYTES.byteLength,
        }),
      }),
    );
    expect(photoPresignRes.status).toBe(200);
    const photoPresign = (await photoPresignRes.json()) as {
      uploadUrl: string;
      storageKey: string;
      mode: string;
      expiresIn: number;
    };
    expect(photoPresign.mode).toBe('local');
    expect(photoPresign.storageKey).toContain(`evidence/raw/${RESIDENT_A.userId}/`);
    createdUploadKeys.add(photoPresign.storageKey);

    const audioPresignRes = await presignPOST(
      new Request('http://localhost:3000/api/reports/uploads/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'audio',
          fileName: 'voice-note.webm',
          contentType: 'audio/webm',
          sizeBytes: VALID_WEBM_BYTES.byteLength,
        }),
      }),
    );
    expect(audioPresignRes.status).toBe(200);
    const audioPresign = (await audioPresignRes.json()) as {
      uploadUrl: string;
      storageKey: string;
    };
    expect(audioPresign.storageKey).toContain(`audio/uploads/${RESIDENT_A.userId}/`);
    createdUploadKeys.add(audioPresign.storageKey);

    // 2. PUT valid PNG + WebM bytes via encoded route segment
    const putPhotoRes = await localUploadPUT(
      new Request(`http://localhost:3000${photoPresign.uploadUrl}`, {
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        body: VALID_PNG_BYTES,
      }),
      {
        params: Promise.resolve({
          key: [encodeURIComponent(photoPresign.storageKey)],
        }),
      },
    );
    expect(putPhotoRes.status).toBe(200);
    expect((await putPhotoRes.json()) as { contentType: string }).toMatchObject({
      contentType: 'image/png',
    });

    const getPhotoRes = await localUploadGET(
      new Request(`http://localhost:3000${photoPresign.uploadUrl}`),
      {
        params: Promise.resolve({
          key: [encodeURIComponent(photoPresign.storageKey)],
        }),
      },
    );
    expect(getPhotoRes.status).toBe(200);
    expect(getPhotoRes.headers.get('content-type')).toBe('image/png');
    expect(getPhotoRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(getPhotoRes.headers.get('cache-control')).toBe('private, no-store');

    const putAudioRes = await localUploadPUT(
      new Request(`http://localhost:3000${audioPresign.uploadUrl}`, {
        method: 'PUT',
        headers: { 'content-type': 'audio/webm' },
        body: VALID_WEBM_BYTES,
      }),
      {
        params: Promise.resolve({
          key: [encodeURIComponent(audioPresign.storageKey)],
        }),
      },
    );
    expect(putAudioRes.status).toBe(200);

    // 3. POST /transcribe -> GET /jobs/[jobId]
    const transcribeRes = await transcribePOST(
      new Request('http://localhost:3000/api/reports/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          audioKey: audioPresign.storageKey,
          languageHint: 'auto',
        }),
      }),
    );
    expect(transcribeRes.status).toBe(202);
    const transcribeBody = (await transcribeRes.json()) as {
      jobId: string;
      status: string;
      mode: string;
    };
    expect(transcribeBody.status).toBe('transcript_ready');
    expect(transcribeBody.mode).toBe('demo_fallback');
    createdJobIds.add(transcribeBody.jobId);

    const transcribeJobRes = await jobGET(
      new Request(`http://localhost:3000/api/reports/jobs/${transcribeBody.jobId}`),
      { params: Promise.resolve({ jobId: transcribeBody.jobId }) },
    );
    expect(transcribeJobRes.status).toBe(200);
    const transcribeJob = (await transcribeJobRes.json()) as ReportJobRecord;
    expect(transcribeJob.status).toBe('transcript_ready');
    expect(transcribeJob.transcribeResult?.transcript.length).toBeGreaterThan(0);

    // 4. POST /analyze with edited transcript + mismatch filename trigger
    const analyzeRes = await analyzePOST(
      new Request('http://localhost:3000/api/reports/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          photoKey: photoPresign.storageKey,
          audioKey: audioPresign.storageKey,
          photoFileName: 'pothole-mismatch.png',
          descriptionText: 'Massive garbage pile blocking the lane',
          editedTranscript: `${transcribeJob.transcribeResult?.transcript ?? ''} (verified near gate 2)`,
          languageHint: 'auto',
          lat: 28.5677,
          lng: 77.2433,
        }),
      }),
    );
    expect(analyzeRes.status).toBe(202);
    const analyzeBody = (await analyzeRes.json()) as {
      jobId: string;
      status: string;
      mode: string;
    };
    expect(analyzeBody.status).toBe('ready');
    expect(analyzeBody.mode).toBe('demo_fallback');
    createdJobIds.add(analyzeBody.jobId);

    const analyzeJobRes = await jobGET(
      new Request(`http://localhost:3000/api/reports/jobs/${analyzeBody.jobId}`),
      { params: Promise.resolve({ jobId: analyzeBody.jobId }) },
    );
    expect(analyzeJobRes.status).toBe(200);
    const analyzeJob = (await analyzeJobRes.json()) as ReportJobRecord;
    expect(analyzeJob.status).toBe('ready');
    expect(analyzeJob.extraction?.visionTextConsistency).toBe('mismatch');
    expect(analyzeJob.provenance?.mode).toBe('demo_fallback');

    // 5. POST /submit attempting to spoof mode: 'live_aws' — server must clamp to 'demo_fallback'
    const submitRes = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Edited: Urgent garbage dump near Lajpat Nagar Gate 2',
          normalizedSummaryEn: analyzeJob.extraction!.normalizedSummaryEn,
          category: 'garbage',
          severity: 5,
          suggestedAgency: 'MCD',
          originalLanguage: analyzeJob.extraction!.originalLanguage,
          originalText: 'Massive garbage pile blocking the lane',
          editedTranscript: transcribeJob.transcribeResult?.transcript,
          lat: 28.5677,
          lng: 77.2433,
          photoKey: photoPresign.storageKey,
          audioKey: audioPresign.storageKey,
          jobId: analyzeBody.jobId,
          hideNamePublicly: true,
          extraction: analyzeJob.extraction,
          provenance: {
            modelId: 'spoofed-model',
            promptVersion: 'v9.9.9',
            mode: 'live_aws',
            confidence: 0.99,
            factors: ['spoofed'],
            humanEditedFields: ['normalizedTitleEn', 'severity'],
          },
          humanEditedFields: ['normalizedTitleEn', 'severity'],
        }),
      }),
    );
    expect(submitRes.status).toBe(201);
    expect(submitRes.headers.get('cache-control')).toBe('private, no-store');
    const submitted = (await submitRes.json()) as {
      canonicalIssueId: string;
      aiInferenceId: string;
      reportId: string;
    };

    const store = getLocalStore();
    const inference = store.aiInferences.find(
      (row) => row.id === submitted.aiInferenceId,
    );
    expect(inference).toBeDefined();
    expect(inference?.mode).toBe('demo_fallback');
    expect(inference?.modelId).toBe(LOCAL_CLASSIFIER_MODEL_ID);
    expect(inference?.promptVersion).toBe(PROMPT_VERSION);
    expect(inference?.overrideByUserId).toBeNull();
    expect(inference?.factorsJson.humanEditedFields).toEqual([
      'normalizedTitleEn',
      'severity',
    ]);

    const event = store.issueTimelineEvents.find(
      (ev) => ev.canonicalIssueId === submitted.canonicalIssueId,
    );
    expect(event).toBeDefined();
    expect(event?.visibility).toBe('public');
    expect(event?.hideActorName).toBe(true);
  });
});
