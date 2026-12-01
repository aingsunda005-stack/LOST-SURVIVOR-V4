import crypto from 'crypto';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let cachedCerts: CertCache | null = null;

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

function parseJsonSegment<T>(segment: string): T {
  const decoded = base64UrlToBuffer(segment).toString('utf8');
  return JSON.parse(decoded) as T;
}

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google public keys (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.max(60, Number(match[1])) : 3600;

  cachedCerts = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  provider: string;
  authTime: number;
  expiresAt: number;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string,
  customCerts?: Record<string, string>
): Promise<VerifiedFirebaseToken> {
  if (typeof idToken !== 'string' || idToken.trim().length < 20) {
    throw new Error('Token autentikasi tidak valid');
  }
  const parts = idToken.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Format JWT Firebase tidak valid');
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = parseJsonSegment<{ alg?: string; kid?: string }>(headerSeg);
  const payload = parseJsonSegment<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    firebase?: { sign_in_provider?: string };
  }>(payloadSeg);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Header algoritma token tidak didukung');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Sesi token telah kedaluwarsa');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Timestamp token tidak valid');
  }
  if (payload.aud !== expectedProjectId) {
    throw new Error('Audience token tidak cocok dengan proyek Firebase');
  }
  if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) {
    throw new Error('Issuer token tidak valid');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Subject UID token tidak valid');
  }

  const certs = customCerts || (await fetchGoogleSecureTokenCerts());
  const pem = certs[header.kid];
  if (!pem) {
    throw new Error('Sertifikat kunci publik token tidak ditemukan');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSeg}.${payloadSeg}`);
  verifier.end();
  const signature = base64UrlToBuffer(sigSeg);
  const validSig = verifier.verify(pem, signature);
  if (!validSig) {
    throw new Error('Tanda tangan kriptografis token tidak sah');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    provider: payload.firebase?.sign_in_provider || 'firebase',
    authTime: Number(payload.auth_time || payload.iat),
    expiresAt: payload.exp,
  };
}
