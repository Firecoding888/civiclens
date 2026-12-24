import { z } from 'zod';

import { DEMO_PERSONA_IDS } from '@/core/seed/delhi-ncr';

export const UserRoleSchema = z.enum(['residents', 'moderators', 'analysts']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const ROLE_DEFAULT_ROUTES: Record<UserRole, string> = {
  residents: '/dashboard',
  moderators: '/moderator',
  analysts: '/map',
};

export const PublicSessionUserSchema = z
  .object({
    userId: z.string().trim().min(1),
    displayName: z.string().trim().min(1).max(120),
    role: UserRoleSchema,
    groups: z.array(UserRoleSchema).min(1),
    hideNamePublicly: z.boolean(),
    mode: z.enum(['local', 'cognito']),
    isDemoPersona: z.boolean(),
  })
  .strict();

export type PublicSessionUser = z.infer<typeof PublicSessionUserSchema>;

export const DemoPersonaKeySchema = z.enum([
  'resident',
  'moderator',
  'analyst',
]);
export type DemoPersonaKey = z.infer<typeof DemoPersonaKeySchema>;

export interface DemoPersonaMeta {
  key: DemoPersonaKey;
  userId: string;
  displayName: string;
  role: UserRole;
  groups: UserRole[];
  badgeLabelEn: string;
  badgeLabelHi: string;
  summaryEn: string;
  summaryHi: string;
  defaultRedirect: string;
}

export const LOCAL_DEMO_PERSONAS: readonly DemoPersonaMeta[] = [
  {
    key: 'resident',
    userId: DEMO_PERSONA_IDS.resident.id,
    displayName: DEMO_PERSONA_IDS.resident.displayName,
    role: DEMO_PERSONA_IDS.resident.role,
    groups: ['residents'],
    badgeLabelEn: 'Resident',
    badgeLabelHi: 'निवासी',
    summaryEn: 'Track reports, confirm nearby issues, and control name visibility.',
    summaryHi: 'रिपोर्ट ट्रैक करें, पास के मुद्दों की पुष्टि करें और नाम गोपनीयता चुनें।',
    defaultRedirect: ROLE_DEFAULT_ROUTES.residents,
  },
  {
    key: 'moderator',
    userId: DEMO_PERSONA_IDS.moderator.id,
    displayName: DEMO_PERSONA_IDS.moderator.displayName,
    role: DEMO_PERSONA_IDS.moderator.role,
    groups: ['moderators'],
    badgeLabelEn: 'Moderator',
    badgeLabelHi: 'मॉडरेटर',
    summaryEn: 'Review duplicate clusters, update accountability status, and triage reports.',
    summaryHi: 'डुप्लिकेट क्लस्टर जांचें, स्थिति अपडेट करें और रिपोर्टों की समीक्षा करें।',
    defaultRedirect: ROLE_DEFAULT_ROUTES.moderators,
  },
  {
    key: 'analyst',
    userId: DEMO_PERSONA_IDS.analyst.id,
    displayName: DEMO_PERSONA_IDS.analyst.displayName,
    role: DEMO_PERSONA_IDS.analyst.role,
    groups: ['analysts'],
    badgeLabelEn: 'Analyst',
    badgeLabelHi: 'विश्लेषक',
    summaryEn: 'Explore Delhi NCR hotspots, ward trends, and SLA accountability data.',
    summaryHi: 'दिल्ली एनसीआर हॉटस्पॉट, वार्ड रुझान और एसएलए डेटा का विश्लेषण करें।',
    defaultRedirect: ROLE_DEFAULT_ROUTES.analysts,
  },
] as const;

export function getDemoPersonaByKey(
  key: DemoPersonaKey,
): DemoPersonaMeta | undefined {
  return LOCAL_DEMO_PERSONAS.find((persona) => persona.key === key);
}

/**
 * Resolves the highest-privilege known role from a Cognito/local group list.
 * Defaults to lowest-privilege 'residents' when no known role is present.
 */
export function getPrimaryRole(groups: readonly string[]): UserRole {
  if (groups.includes('moderators')) {
    return 'moderators';
  }
  if (groups.includes('analysts')) {
    return 'analysts';
  }
  return 'residents';
}

/**
 * Returns the default post-sign-in destination for a role or group list.
 */
export function getRoleHomePath(roleOrGroups: UserRole | readonly string[]): string {
  const role =
    typeof roleOrGroups === 'string'
      ? roleOrGroups
      : getPrimaryRole(roleOrGroups);
  return ROLE_DEFAULT_ROUTES[role];
}

/**
 * Guards post-sign-in ?next= redirects against open redirects, protocol-relative
 * URLs, backslash bypasses, ASCII control characters, and encoded slash/CR/LF tricks.
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback: string,
): string {
  if (!raw) {
    return fallback;
  }
  const trimmed = raw.trim();
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed) ||
    /%2f|%5c|%0d|%0a/i.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
