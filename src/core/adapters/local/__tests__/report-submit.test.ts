import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createLocalIssueRepository,
  createLocalReportRepository,
} from '@/core/adapters/local';
import { createLocalAiPipelinePort } from '@/core/adapters/local/ai-pipeline';
import {
  getLocalStore,
  resetLocalStore,
} from '@/core/adapters/local/store';
import { SEED_EMBEDDING_MODEL } from '@/core/domain/duplicate-detection';
import {
  LOCAL_CLASSIFIER_MODEL_ID,
  PROMPT_VERSION,
} from '@/core/domain/report-intake';

describe('local report submission & AI provenance persistence', () => {
  beforeEach(() => {
    resetLocalStore();
  });

  afterEach(() => {
    resetLocalStore();
  });

  it('persists canonicalIssues, reports, evidenceItems, aiInferences, and public timeline events', async () => {
    const reportsRepo = createLocalReportRepository();
    const issuesRepo = createLocalIssueRepository();
    const aiPort = createLocalAiPipelinePort();

    const beforeStats = await issuesRepo.getImpactStats();
    expect(beforeStats).toEqual({
      canonicalIssues: 21,
      totalEvidenceReports: 54,
      duplicatesConsolidated: 33,
      noiseReductionPercent: 61,
      activeWards: 6,
    });

    const analyzed = await aiPort.extractStructuredReport!({
      descriptionText: 'Bahut bada gaddha near Lajpat Nagar market road, urgent!',
      photoFileName: 'pothole-road.jpg',
      lat: 28.5677,
      lng: 77.2433,
    });
    expect(analyzed.ok).toBe(true);
    if (!analyzed.ok) return;

    const submitted = await reportsRepo.submitReport!({
      normalizedTitleEn: 'Edited: Deep pothole near Lajpat Nagar Central Market',
      normalizedSummaryEn: analyzed.data.extraction.normalizedSummaryEn,
      category: analyzed.data.extraction.category,
      severity: 5,
      suggestedAgency: analyzed.data.extraction.suggestedAgency,
      originalLanguage: analyzed.data.extraction.originalLanguage,
      originalText: 'Bahut bada gaddha near Lajpat Nagar market road, urgent!',
      lat: 28.5677,
      lng: 77.2433,
      photoKey: 'evidence/raw/test-user-01/sample-photo.jpg',
      hideNamePublicly: true,
      extraction: analyzed.data.extraction,
      provenance: analyzed.data.provenance,
      humanEditedFields: ['normalizedTitleEn', 'severity'],
      reporterUserId: 'test-user-01',
      reporterDisplayName: 'Akarsh Test',
      reporterRole: 'residents',
    });

    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;

    const store = getLocalStore();

    const issue = store.canonicalIssues.find(
      (i) => i.id === submitted.data.canonicalIssueId,
    );
    expect(issue).toBeDefined();
    expect(issue?.embeddingModel).toBe(SEED_EMBEDDING_MODEL);
    expect(issue?.evidenceCount).toBe(1);
    expect(issue?.workflowStatus).toBe('reported');

    const report = store.reports.find((r) => r.id === submitted.data.reportId);
    expect(report).toBeDefined();
    expect(report?.hideNamePublicly).toBe(true);

    const evidence = store.evidenceItems.find(
      (e) => e.id === submitted.data.evidenceItemId,
    );
    expect(evidence).toBeDefined();
    expect(evidence?.mediaType).toBe('photo');
    expect(evidence?.s3Key).toBe('evidence/raw/test-user-01/sample-photo.jpg');
    expect(evidence?.hideNamePublicly).toBe(true);

    const inference = store.aiInferences.find(
      (a) => a.id === submitted.data.aiInferenceId,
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
      (ev) => ev.canonicalIssueId === submitted.data.canonicalIssueId,
    );
    expect(event).toBeDefined();
    expect(event?.visibility).toBe('public');
    expect(event?.hideActorName).toBe(true);

    const publicDto = await issuesRepo.getPublicIssueById(
      submitted.data.canonicalPublicKey,
      { locale: 'en' },
    );
    expect(publicDto).not.toBeNull();
    expect(publicDto?.evidenceItems[0]?.authorLabel).toBe('Verified Resident');
    expect(publicDto?.timelineEvents[0]?.actorLabel).toBe('Verified Resident');
  });

  it('flags deterministic vision/text mismatch (D-11) without blocking extraction', async () => {
    const aiPort = createLocalAiPipelinePort();
    const res = await aiPort.extractStructuredReport!({
      descriptionText: 'Huge garbage dump overflowing behind market',
      photoFileName: 'pothole-photo.jpg',
      lat: 28.6328,
      lng: 77.2197,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.extraction.visionTextConsistency).toBe('mismatch');
    expect(res.data.extraction.visionTextConsistencyHint.length).toBeGreaterThan(
      0,
    );
  });
});
