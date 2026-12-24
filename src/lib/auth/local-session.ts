import 'server-only';

import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { z } from 'zod';

import { UserRoleSchema, type UserRole } from '@/core/domain/auth';

export const LOCAL_SESSION_COOKIE = 'civiclens-session';
export const LOCAL_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const MAX_FUTURE_SKEW_SECONDS = 300; // 5 minutes

export const LocalSessionPayloadSchema = z
  .object({
    userId: z.string().trim().min(1),
    displayName: z.string().trim().min(1).max(120),
    role: UserRoleSchema,
    groups: z.array(UserRoleSchema).min(1),
    isDemoPersona: z.boolean(),
    iat: z.number().int().positive(),
    exp: z.number().int().positive(),
  })
  .strict();

export type LocalSessionPayload = z.infer<typeof LocalSessionPayloadSchema>;

export interface UnsignedLocalSessionPayload {
  userId: string;
  displayName: string;
  role: UserRole;
  groups: UserRole[];
  isDemoPersona: boolean;
}

const globalForSession = globalThis as unknown as {
  __civicDevSessionSecret?: string;
};

function resolveSessionSecret(secretOverride?: string): string {
  if (secretOverride !== undefined) {
    const trimmed = secretOverride.trim();
    if (trimmed.length < 32) {
      throw new Error('SESSION_SECRET must be at least 32 characters long.');
    }
    return trimmed;
  }

  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Fail-closed guard: SESSION_SECRET (>= 32 characters) is required in production when AUTH_MODE=local.',
    );
  }

  if (!globalForSession.__civicDevSessionSecret) {
    globalForSession.__civicDevSessionSecret = randomBytes(32).toString('hex');
  }
  return globalForSession.__civicDevSessionSecret;
}

function computeSignatureBase64Url(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(encodedPayload, 'utf8')
    .digest('base64url');
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a, 'utf8').digest();
  const digestB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(digestA, digestB);
}

/**
 * Signs a local session token as `<base64url(JSON)>.<base64url(HMAC-SHA256)>`.
 */
export function signLocalSessionToken(
  payload: UnsignedLocalSessionPayload,
  nowSec: number = Math.floor(Date.now() / 1000),
  secretOverride?: string,
): string {
  const secret = resolveSessionSecret(secretOverride);
  const fullPayload = LocalSessionPayloadSchema.parse({
    ...payload,
    iat: nowSec,
    exp: nowSec + LOCAL_SESSION_TTL_SECONDS,
  });

  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString(
    'base64url',
  );
  const signature = computeSignatureBase64Url(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed local session token using SHA-256 + timingSafeEqual.
 * Returns null on any format, signature, schema, expiry, or future-skew failure.
 */
export function verifyLocalSessionToken(
  token: string | undefined | null,
  nowSec: number = Math.floor(Date.now() / 1000),
  secretOverride?: string,
): LocalSessionPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) {
    return null;
  }

  const secret = resolveSessionSecret(secretOverride);
  const expectedSignature = computeSignatureBase64Url(encodedPayload, secret);
  if (!constantTimeStringEqual(providedSignature, expectedSignature)) {
    return null;
  }

  let parsedJson: unknown;
  try {
    const decoded = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    parsedJson = JSON.parse(decoded);
  } catch {
    return null;
  }

  const parsed = LocalSessionPayloadSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return null;
  }

  if (parsed.data.exp <= nowSec || parsed.data.iat > nowSec + MAX_FUTURE_SKEW_SECONDS) {
    return null;
  }

  return parsed.data;
}

/**
 * Enables the cookie `Secure` flag when served over HTTPS (or behind an HTTPS proxy),
 * or in production on non-localhost hostnames.
 */
export function shouldSetSecureCookie(request: Request): boolean {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === 'https') {
    return true;
  }

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    parsedUrl = null;
  }

  if (parsedUrl?.protocol === 'https:') {
    return true;
  }

  if (process.env.NODE_ENV === 'production') {
    const host = parsedUrl?.hostname.toLowerCase() ?? '';
    const isLocalhost =
      host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
    if (!isLocalhost) {
      return true;
    }
  }

  return false;
}

export function buildSessionCookieOptions(
  request: Request,
  maxAgeSeconds: number = LOCAL_SESSION_TTL_SECONDS,
) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
    secure: shouldSetSecureCookie(request),
  };
}
