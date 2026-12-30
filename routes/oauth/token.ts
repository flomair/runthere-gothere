import { handle, json } from '../../server/http.js';
import { issueConnectorKey, openCode, pkceMatches } from '../../server/oauth.js';

const fail = (error: string, description: string) => json({ error, error_description: description }, { status: 400, headers: { 'Cache-Control': 'no-store' } });

/** POST – exchanges an authorization code (with PKCE) for an access token for training and nutrition. */
export const POST = handle(async (req) => {
  const type = req.headers.get('content-type') ?? '';
  const raw = await req.text();
  const p: Record<string, string> = {};
  if (type.includes('application/json')) {
    try {
      Object.assign(p, JSON.parse(raw));
    } catch {
      return fail('invalid_request', 'bad JSON');
    }
  } else for (const [k, v] of new URLSearchParams(raw)) p[k] = v;

  if (p.grant_type !== 'authorization_code') return fail('unsupported_grant_type', 'only authorization_code');
  const code = openCode(p.code ?? '');
  if (!code) return fail('invalid_grant', 'code invalid or expired');
  if (p.redirect_uri && p.redirect_uri !== code.r) return fail('invalid_grant', 'redirect_uri mismatch');
  if (!p.code_verifier || !pkceMatches(p.code_verifier, code.cc)) return fail('invalid_grant', 'PKCE check failed');
  const token = await issueConnectorKey(code.uid, code.email);
  return json({ access_token: token, token_type: 'Bearer', scope: 'training nutrition goals' }, { headers: { 'Cache-Control': 'no-store' } });
});
