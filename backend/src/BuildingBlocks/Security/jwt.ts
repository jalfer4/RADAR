import { randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { sha256Hex } from './crypto.js';

export interface AccessTokenPayload {
  sub: string;
  tenantId: string;
  username: string;
  roleId: string;
  roleName: string;
  isSuperAdmin: boolean;
  permissions: string[];
}

export async function signAccessToken(
  payload: AccessTokenPayload,
  jwtSecret: string,
): Promise<string> {
  const secretKey = new TextEncoder().encode(jwtSecret);
  return new SignJWT({
    tenantId: payload.tenantId,
    username: payload.username,
    roleId: payload.roleId,
    roleName: payload.roleName,
    isSuperAdmin: payload.isSuperAdmin,
    permissions: payload.permissions,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setIssuer('radar-platform')
    .setAudience('radar-client')
    .setExpirationTime('15m')
    .sign(secretKey);
}

export async function verifyAccessToken(
  token: string,
  jwtSecret: string,
): Promise<AccessTokenPayload> {
  const secretKey = new TextEncoder().encode(jwtSecret);
  const { payload } = await jwtVerify(token, secretKey, {
    issuer: 'radar-platform',
    audience: 'radar-client',
  });

  if (
    typeof payload.sub !== 'string' ||
    typeof payload.tenantId !== 'string' ||
    typeof payload.username !== 'string'
  ) {
    throw new Error('Invalid JWT claims');
  }

  return {
    sub: payload.sub,
    tenantId: payload.tenantId,
    username: payload.username,
    roleId: String(payload.roleId ?? ''),
    roleName: String(payload.roleName ?? ''),
    isSuperAdmin: Boolean(payload.isSuperAdmin),
    permissions: Array.isArray(payload.permissions)
      ? payload.permissions.map(String)
      : [],
  };
}

export function generateRefreshToken(): { raw: string; hash: string } {
  const raw = randomBytes(48).toString('base64url');
  return { raw, hash: sha256Hex(raw) };
}
