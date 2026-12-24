import { defineFunction } from '@aws-amplify/backend';

/**
 * Phase 2 live AWS health-probe Lambda stub (INFRA-01, D-08).
 *
 * Uses Node 22 with an explicit 30s timeout and minimal memory footprint.
 * Runtime bindings (bucket name, Bedrock region/models, Aurora Data API ARNs)
 * are attached as non-secret identifiers in amplify/backend.ts.
 */
export const healthProbe = defineFunction({
  name: 'civiclens-health-probe',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 30,
  memoryMB: 256,
  environment: {
    CIVIC_PROBE_MODE: 'metadata-stub',
  },
});
