import {
  getLocalStore,
  LOCAL_STORE_PATH,
  resetLocalStore,
} from '@/core/adapters/local/store';
import { buildDelhiNcrSeed } from '@/core/seed/delhi-ncr';
import * as schema from '@/db/schema';

async function seedPostgres(reset: boolean): Promise<void> {
  const bundle = buildDelhiNcrSeed();
  const useDataApi = Boolean(
    process.env.AURORA_CLUSTER_ARN && process.env.AURORA_SECRET_ARN,
  );

  let db:
    | ReturnType<(typeof import('drizzle-orm/aws-data-api/pg'))['drizzle']>
    | ReturnType<(typeof import('drizzle-orm/node-postgres'))['drizzle']>;
  let closePool: (() => Promise<void>) | null = null;

  if (useDataApi) {
    const { RDSDataClient } = await import('@aws-sdk/client-rds-data');
    const { drizzle } = await import('drizzle-orm/aws-data-api/pg');
    const client = new RDSDataClient({
      region: process.env.AWS_REGION ?? 'ap-south-1',
    });
    db = drizzle({
      client,
      database: process.env.AURORA_DATABASE_NAME ?? 'civiclens',
      secretArn: process.env.AURORA_SECRET_ARN!,
      resourceArn: process.env.AURORA_CLUSTER_ARN!,
      schema,
    });
  } else {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        'PostgreSQL seed requested, but neither AURORA_CLUSTER_ARN+AURORA_SECRET_ARN nor DATABASE_URL is configured.',
      );
    }
    const { Pool } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const pool = new Pool({ connectionString, max: 2 });
    closePool = () => pool.end();
    db = drizzle({ client: pool, schema });
  }

  try {
    await db.transaction(async (tx) => {
      if (reset) {
        await tx.delete(schema.issueConfirmations);
        await tx.delete(schema.aiInferences);
        await tx.delete(schema.issueMerges);
        await tx.delete(schema.issueTimelineEvents);
        await tx.delete(schema.duplicateCandidates);
        await tx.delete(schema.evidenceItems);
        await tx.delete(schema.reports);
        await tx.delete(schema.canonicalIssues);
        await tx.delete(schema.userProfiles);
      }

      await tx
        .insert(schema.userProfiles)
        .values(
          bundle.userProfiles.map((u) => ({
            id: u.id,
            cognitoSub: u.cognitoSub,
            displayName: u.displayName,
            email: u.email,
            role: u.role,
            hideNamePublicly: u.hideNamePublicly,
            isSeedPersona: u.isSeedPersona,
            createdAt: new Date(u.createdAtIso),
            updatedAt: new Date(u.updatedAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.canonicalIssues)
        .values(
          bundle.canonicalIssues.map((i) => ({
            id: i.id,
            publicKey: i.publicKey,
            title: i.title,
            summaryEn: i.summaryEn,
            language: i.language,
            category: i.category,
            open311Status: i.open311Status,
            workflowStatus: i.workflowStatus,
            severity: i.severity,
            wardZone: i.wardZone,
            areaLabel: i.areaLabel,
            jurisdiction: i.jurisdiction,
            location: { lng: i.lng, lat: i.lat },
            lat: i.lat,
            lng: i.lng,
            embedding: i.embedding,
            embeddingModel: i.embeddingModel,
            evidenceCount: i.evidenceCount,
            confirmCount: i.confirmCount,
            uniqueReporters: i.uniqueReporters,
            corroborationScore: i.corroborationScore,
            priorityIndex: i.priorityIndex,
            isCanonicalHighlight: i.isCanonicalHighlight,
            mergedIntoIssueId: i.mergedIntoIssueId,
            resolutionNote: i.resolutionNote,
            version: i.version,
            createdAt: new Date(i.createdAtIso),
            updatedAt: new Date(i.updatedAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.reports)
        .values(
          bundle.reports.map((r) => ({
            id: r.id,
            reporterId: r.reporterId,
            canonicalIssueId: r.canonicalIssueId,
            rawText: r.rawText,
            normalizedTitleEn: r.normalizedTitleEn,
            normalizedSummaryEn: r.normalizedSummaryEn,
            language: r.language,
            category: r.category,
            severity: r.severity,
            location: { lng: r.lng, lat: r.lat },
            lat: r.lat,
            lng: r.lng,
            hideNamePublicly: r.hideNamePublicly,
            status: r.status,
            internalNote: r.internalNote,
            createdAt: new Date(r.createdAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.evidenceItems)
        .values(
          bundle.evidenceItems.map((ev) => ({
            id: ev.id,
            publicKey: ev.publicKey,
            reportId: ev.reportId,
            canonicalIssueId: ev.canonicalIssueId,
            reporterId: ev.reporterId,
            mediaType: ev.mediaType,
            language: ev.language,
            originalText: ev.originalText,
            normalizedTextEn: ev.normalizedTextEn,
            s3Key: ev.s3Key,
            publicAssetPath: ev.publicAssetPath,
            transcriptText: ev.transcriptText,
            embedding: ev.embedding,
            embeddingModel: ev.embeddingModel,
            hideNamePublicly: ev.hideNamePublicly,
            isOriginalEvidence: ev.isOriginalEvidence,
            createdAt: new Date(ev.createdAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.duplicateCandidates)
        .values(
          bundle.duplicateCandidates.map((d) => ({
            id: d.id,
            sourceReportId: d.sourceReportId,
            sourceIssueId: d.sourceIssueId,
            candidateIssueId: d.candidateIssueId,
            geoDistanceMeters: d.geoDistanceMeters,
            vectorSimilarity: d.vectorSimilarity,
            categoryMatch: d.categoryMatch,
            combinedScore: d.combinedScore,
            confidenceTier: d.confidenceTier,
            embeddingModel: d.embeddingModel,
            residentDecision: d.residentDecision,
            moderatorDecision: d.moderatorDecision,
            rationaleJson: d.rationaleJson,
            createdAt: new Date(d.createdAtIso),
            resolvedAt: d.resolvedAtIso ? new Date(d.resolvedAtIso) : null,
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.issueTimelineEvents)
        .values(
          bundle.issueTimelineEvents.map((e) => ({
            id: e.id,
            canonicalIssueId: e.canonicalIssueId,
            eventType: e.eventType,
            visibility: e.visibility,
            actorUserId: e.actorUserId,
            actorLabel: e.actorLabel,
            hideActorName: e.hideActorName,
            summary: e.summary,
            originalText: e.originalText,
            normalizedTextEn: e.normalizedTextEn,
            language: e.language,
            payloadJson: e.payloadJson,
            statusFrom: e.statusFrom,
            statusTo: e.statusTo,
            statusNotes: e.statusNotes,
            createdAt: new Date(e.createdAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.issueMerges)
        .values(
          bundle.issueMerges.map((m) => ({
            id: m.id,
            sourceIssueId: m.sourceIssueId,
            targetIssueId: m.targetIssueId,
            mergedByUserId: m.mergedByUserId,
            reason: m.reason,
            snapshotJson: m.snapshotJson,
            isReversed: m.isReversed,
            reversedAt: m.reversedAtIso ? new Date(m.reversedAtIso) : null,
            reversedByUserId: m.reversedByUserId,
            createdAt: new Date(m.createdAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.aiInferences)
        .values(
          bundle.aiInferences.map((a) => ({
            id: a.id,
            reportId: a.reportId,
            canonicalIssueId: a.canonicalIssueId,
            taskType: a.taskType,
            modelId: a.modelId,
            promptVersion: a.promptVersion,
            mode: a.mode,
            confidence: a.confidence,
            factorsJson: a.factorsJson,
            outputJson: a.outputJson,
            overrideByUserId: a.overrideByUserId,
            overrideNote: a.overrideNote,
            createdAt: new Date(a.createdAtIso),
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.issueConfirmations)
        .values(
          bundle.issueConfirmations.map((c) => ({
            id: c.id,
            userId: c.userId,
            canonicalIssueId: c.canonicalIssueId,
            createdAt: new Date(c.createdAtIso),
          })),
        )
        .onConflictDoNothing();
    });

    console.log(
      JSON.stringify({
        target: useDataApi ? 'postgres-data-api' : 'postgres-tcp',
        reset,
        canonicalIssues: bundle.canonicalIssues.length,
        evidenceItems: bundle.evidenceItems.length,
        userProfiles: bundle.userProfiles.length,
        duplicateCandidates: bundle.duplicateCandidates.length,
        issueMerges: bundle.issueMerges.length,
      }),
    );
  } finally {
    if (closePool) {
      await closePool();
    }
  }
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const reset = args.has('--reset');
  const forcePostgres = args.has('--postgres');

  const hasPostgresConfig = Boolean(
    (process.env.AURORA_CLUSTER_ARN && process.env.AURORA_SECRET_ARN) ||
      process.env.DATABASE_URL,
  );
  const targetPostgres =
    (process.env.DATA_SOURCE === 'aws' || forcePostgres) && hasPostgresConfig;

  if (targetPostgres) {
    await seedPostgres(reset);
    return;
  }

  const bundle = reset ? resetLocalStore() : getLocalStore();
  console.log(
    JSON.stringify({
      target: LOCAL_STORE_PATH,
      reset,
      canonicalIssues: bundle.canonicalIssues.length,
      evidenceItems: bundle.evidenceItems.length,
      userProfiles: bundle.userProfiles.length,
      duplicateCandidates: bundle.duplicateCandidates.length,
      issueMerges: bundle.issueMerges.length,
    }),
  );
}

main().catch((error) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
