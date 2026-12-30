import { createHash, randomBytes } from 'node:crypto';
import { API_TOKEN_PREFIX, hashToken } from './access.js';
import { seal, unseal } from './crypto.js';
import { repo } from './repo.js';

/**
 * A small OAuth 2.1 authorization server for the MCP connector (authorization code + PKCE,
 * dynamic client registration). Clients, requests and codes are sealed blobs, so nothing is stored
 * until the runner approves; the access token is a personal API key limited to the training and nutrition routes.
 */

export interface OAuthClient {
  r: string[];
  n: string;
}
export interface OAuthRequest {
  c: string;
  r: string;
  s?: string;
  cc: string;
  exp: number;
}
export interface OAuthCode {
  uid: string;
  email: string;
  r: string;
  cc: string;
  exp: number;
}

export const CONNECTOR_LABEL = 'Claude connector';
const MAX_KEYS = 5;

/** Redirects are limited to Claude (and localhost for testing), so a stranger's client can't collect tokens. */
export function allowedRedirect(uri: string): boolean {
  try {
    const u = new URL(uri);
    if (u.protocol === 'https:' && ['claude.ai', 'claude.com'].includes(u.hostname)) return true;
    return u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
  } catch {
    return false;
  }
}

export const sealClient = (c: OAuthClient) => seal('oauth-client', c);
export const openClient = (id: string) => unseal<OAuthClient>('oauth-client', id);
export const sealRequest = (r: OAuthRequest) => seal('oauth-request', r);
export const openRequest = (s: string) => {
  const r = unseal<OAuthRequest>('oauth-request', s);
  return r && r.exp > Date.now() ? r : null;
};
export const sealCode = (c: OAuthCode) => seal('oauth-code', c);
export const openCode = (s: string) => {
  const c = unseal<OAuthCode>('oauth-code', s);
  return c && c.exp > Date.now() ? c : null;
};

export const pkceMatches = (verifier: string, challenge: string) => createHash('sha256').update(verifier).digest('base64url') === challenge;

/** A new training and nutrition key for the connector; the oldest connector key makes room when the limit is reached. */
export async function issueConnectorKey(uid: string, email: string): Promise<string> {
  const keys = await repo.listApiTokens(uid);
  if (keys.length >= MAX_KEYS) {
    const oldest = keys.filter((k) => k.label === CONNECTOR_LABEL).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    if (!oldest) throw new Error('key limit reached');
    await repo.deleteApiToken(oldest.hash);
  }
  const token = `${API_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
  await repo.putApiToken({ hash: hashToken(token), uid, email, label: CONNECTOR_LABEL, prefix: token.slice(0, 10), scope: 'training nutrition goals', createdAt: new Date().toISOString() });
  return token;
}

export function metadata(origin: string) {
  return {
    resource: {
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      scopes_supported: ['training', 'nutrition', 'goals'],
      bearer_methods_supported: ['header'],
      resource_name: 'Run There · Go There – Training & Nutrition',
    },
    server: {
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['training', 'nutrition', 'goals'],
    },
  };
}
