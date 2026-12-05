import { handle, json } from '../../server/http.js';
import { allowedRedirect, sealClient } from '../../server/oauth.js';

/** POST – dynamic client registration (RFC 7591). The client id is a sealed copy of the client. */
export const POST = handle(async (req) => {
  let b: { redirect_uris?: unknown; client_name?: unknown };
  try {
    b = (await req.json()) as typeof b;
  } catch {
    return json({ error: 'invalid_client_metadata', error_description: 'JSON body required' }, { status: 400 });
  }
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.filter((u): u is string => typeof u === 'string') : [];
  if (!uris.length || uris.length > 5 || !uris.every(allowedRedirect)) return json({ error: 'invalid_redirect_uri', error_description: 'only Claude redirect URIs are accepted' }, { status: 400 });
  const name = typeof b.client_name === 'string' && b.client_name.trim() ? b.client_name.trim().slice(0, 80) : 'Claude';
  return json(
    { client_id: sealClient({ r: uris, n: name }), client_name: name, redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code'], response_types: ['code'], client_id_issued_at: Math.floor(Date.now() / 1000) },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  );
});
