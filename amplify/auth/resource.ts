import { defineAuth } from '@aws-amplify/backend';

/**
 * CivicLens Cognito authentication configuration (INFRA-01).
 *
 * Groups use lowercase plural names to match RBAC checks across Amplify Storage,
 * API routes, and PostgreSQL authorization policies.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
  groups: ['residents', 'moderators', 'analysts'],
  userAttributes: {
    fullname: {
      required: false,
      mutable: true,
    },
    preferredUsername: {
      required: false,
      mutable: true,
    },
  },
});
