/**
 * Phase 6 async AI pipeline Lambda handler stub.
 *
 * IMPORTANT AWS Transcribe API constraint:
 * Do NOT combine `IdentifyMultipleLanguages: true` with `ContentRedaction`
 * or `ModelSettings.LanguageModelName` in StartTranscriptionJob requests.
 * AWS Transcribe rejects custom language models with multi-language ID and
 * skips PII redaction for `hi-IN` / `en-IN` — CivicLens handles PII stripping
 * in its own DTO/redaction layer instead.
 */

export interface AiPipelineStubResponse {
  statusCode: number;
  body: string;
}

export async function handler(): Promise<AiPipelineStubResponse> {
  return {
    statusCode: 501,
    body: JSON.stringify({
      ok: false,
      phase: 'phase-6-stub',
      service: 'ai-pipeline',
      message: 'AI media processing pipeline orchestration is scheduled for Phase 6.',
    }),
  };
}
