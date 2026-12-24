import { defineStorage } from '@aws-amplify/backend';

/**
 * CivicLens S3 evidence storage configuration (INFRA-01).
 *
 * Strictly isolates private resident raw uploads and audio from publicly
 * cleared derivatives. Guest access is denied on all non-public prefixes.
 */
export const storage = defineStorage({
  name: 'civiclensEvidence',
  access: (allow) => ({
    'evidence/raw/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['moderators', 'analysts']).to(['read']),
    ],
    'evidence/public/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read']),
      allow.groups(['moderators']).to(['read', 'write', 'delete']),
    ],
    'audio/uploads/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write']),
      allow.groups(['moderators']).to(['read']),
    ],
    'transcribe/output/*': [
      allow.groups(['moderators']).to(['read']),
    ],
  }),
});
