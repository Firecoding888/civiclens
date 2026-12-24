// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  buildDelhiNcrSeed,
  EMBEDDING_DIMENSIONS,
  SEED_EMBEDDING_MODEL,
} from '@/core/seed/delhi-ncr';

describe('Delhi NCR deterministic seed', () => {
  it('is free of import "server-only" so tsx CLI scripts run cleanly', () => {
    const source = readFileSync(
      path.join(process.cwd(), 'src/core/seed/delhi-ncr.ts'),
      'utf8',
    );
    expect(source).not.toContain('server-only');
  });

  it('produces exact counts: 3 demo personas, 22 canonical issues, 54 evidence items across 6 hubs', () => {
    const seed = buildDelhiNcrSeed();

    expect(seed.userProfiles.filter((u) => u.isSeedPersona)).toHaveLength(3);
    expect(
      seed.userProfiles.every((u) => u.hideNamePublicly === false),
    ).toBe(true);
    expect(seed.canonicalIssues).toHaveLength(22);
    expect(seed.evidenceItems).toHaveLength(54);

    const wards = new Set(seed.canonicalIssues.map((i) => i.wardZone));
    expect(wards.size).toBe(6);

    // Every canonical issue's evidenceCount matches exact linked evidence rows
    for (const issue of seed.canonicalIssues) {
      const actualCount = seed.evidenceItems.filter(
        (ev) => ev.canonicalIssueId === issue.id,
      ).length;
      expect(actualCount).toBe(issue.evidenceCount);
    }
  });

  it('preserves Phase 1 issues dl-rd-001..hr-rd-006 verbatim including Rajiv Chowk EN/HI/Hinglish snippets', () => {
    const seed = buildDelhiNcrSeed();
    const byKey = new Map(seed.canonicalIssues.map((i) => [i.publicKey, i]));

    expect(byKey.get('dl-rd-001')).toMatchObject({
      title: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
      language: 'en',
      category: 'pothole',
      workflowStatus: 'in_progress',
      open311Status: 'open',
      severity: 4,
      wardZone: 'Connaught Place',
      areaLabel: 'Connaught Place',
      jurisdiction: 'NDMC',
      evidenceCount: 3,
      confirmCount: 8,
      isCanonicalHighlight: true,
    });
    expect(byKey.get('dl-gb-002')).toMatchObject({
      title: 'लाजपत नगर मार्केट के पीछे कचरे का ढेर जमा है।',
      language: 'hi',
      evidenceCount: 5,
      confirmCount: 11,
    });
    expect(byKey.get('dl-wl-003')).toMatchObject({
      title: 'Sector 7 metro road par DJB pipe line leak ho rahi hai',
      language: 'hinglish',
      evidenceCount: 4,
      confirmCount: 9,
    });
    expect(byKey.get('dl-sl-004')).toMatchObject({
      workflowStatus: 'resolved',
      open311Status: 'closed',
      evidenceCount: 2,
      confirmCount: 6,
    });
    expect(byKey.get('dl-sl-004')?.resolutionNote).toBeTruthy();
    expect(byKey.get('up-dr-005')).toMatchObject({
      workflowStatus: 'needs_review',
      open311Status: 'open',
      evidenceCount: 4,
      confirmCount: 7,
    });
    expect(byKey.get('hr-rd-006')).toMatchObject({
      workflowStatus: 'reopened',
      open311Status: 'open',
      severity: 5,
      evidenceCount: 3,
      confirmCount: 14,
    });

    const rajivId = byKey.get('dl-rd-001')!.id;
    const rajivSnippets = seed.evidenceItems.filter(
      (ev) => ev.canonicalIssueId === rajivId,
    );
    expect(rajivSnippets.map((s) => s.publicKey)).toEqual([
      'rep-rc-001',
      'rep-rc-002',
      'rep-rc-003',
    ]);
    expect(rajivSnippets.map((s) => s.language)).toEqual([
      'en',
      'hi',
      'hinglish',
    ]);
    expect(rajivSnippets[0]?.originalText).toBe(
      'Large pothole outside Rajiv Chowk Gate 4 causing traffic slowdown.',
    );
    expect(rajivSnippets[1]?.originalText).toBe(
      'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
    );
    expect(rajivSnippets[2]?.originalText).toBe(
      'Gate 4 Rajiv Chowk ke paas deep gaddha, rain me paani bhar gaya.',
    );
  });

  it('includes 1 merged cluster, 1 pending borderline duplicate pair, reopened lifecycle, and internal events', () => {
    const seed = buildDelhiNcrSeed();

    const merged = seed.canonicalIssues.filter(
      (i) => i.workflowStatus === 'merged',
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]?.open311Status).toBe('closed');
    expect(merged[0]?.mergedIntoIssueId).toBeTruthy();

    expect(seed.issueMerges).toHaveLength(1);
    expect(seed.issueMerges[0]?.isReversed).toBe(false);
    expect(
      seed.issueTimelineEvents.some((e) => e.eventType === 'issue_merged_out'),
    ).toBe(true);
    expect(
      seed.issueTimelineEvents.some((e) => e.eventType === 'issue_merged_in'),
    ).toBe(true);

    const borderline = seed.duplicateCandidates.filter(
      (d) =>
        d.confidenceTier === 'confirm_prompt' &&
        d.residentDecision === 'pending' &&
        d.moderatorDecision === 'pending',
    );
    expect(borderline.length).toBeGreaterThanOrEqual(1);
    expect(borderline[0]?.embeddingModel).toBe(SEED_EMBEDDING_MODEL);

    const hrIssue = seed.canonicalIssues.find(
      (i) => i.publicKey === 'hr-rd-006',
    )!;
    const hrStatuses = seed.issueTimelineEvents
      .filter(
        (e) =>
          e.canonicalIssueId === hrIssue.id && e.eventType === 'status_changed',
      )
      .map((e) => e.statusTo);
    expect(hrStatuses).toEqual([
      'reported',
      'in_progress',
      'resolved',
      'reopened',
    ]);

    const internalEvents = seed.issueTimelineEvents.filter(
      (e) => e.visibility === 'internal',
    );
    expect(internalEvents.length).toBeGreaterThanOrEqual(1);
  });

  it('uses 1024-dim unit-norm vectors tagged local-seeded-v1 and zero external image URLs', () => {
    const seed = buildDelhiNcrSeed();

    for (const issue of seed.canonicalIssues) {
      expect(issue.embeddingModel).toBe(SEED_EMBEDDING_MODEL);
      expect(issue.embedding).toHaveLength(EMBEDDING_DIMENSIONS);
      const norm = Math.sqrt(
        issue.embedding.reduce((sum, v) => sum + v * v, 0),
      );
      expect(Math.abs(norm - 1)).toBeLessThan(1e-3);
      expect(issue.lat).toBeGreaterThanOrEqual(28.4);
      expect(issue.lat).toBeLessThanOrEqual(28.8);
      expect(issue.lng).toBeGreaterThanOrEqual(76.95);
      expect(issue.lng).toBeLessThanOrEqual(77.45);
    }

    for (const ev of seed.evidenceItems) {
      expect(ev.embeddingModel).toBe(SEED_EMBEDDING_MODEL);
      expect(ev.embedding).toHaveLength(EMBEDDING_DIMENSIONS);
      if (ev.publicAssetPath !== null) {
        expect(ev.publicAssetPath).toMatch(/^\/seed-evidence\/.+\.svg$/);
        expect(ev.publicAssetPath).not.toMatch(/^https?:\/\//i);
      }
    }
  });
});
