import { handle, json, originOf } from '../../server/http.js';
import { openClient, sealRequest } from '../../server/oauth.js';

/** GET – start of the authorization: checks the client, then hands over to the app's consent page (#/connect). */
export const GET = handle(async (req) => {
  const q = new URL(req.url).searchParams;
  const client = openClient(q.get('client_id') ?? '');
  const redirect = q.get('redirect_uri') ?? '';
  if (!client || !client.r.includes(redirect)) return json({ error: 'invalid_request', error_description: 'unknown client or redirect_uri' }, { status: 400 });
  const back = (error: string) => {
    const u = new URL(redirect);
    u.searchParams.set('error', error);
    if (q.get('state')) u.searchParams.set('state', q.get('state')!);
    return new Response(null, { status: 302, headers: { Location: u.toString() } });
  };
  if (q.get('response_type') !== 'code') return back('unsupported_response_type');
  const cc = q.get('code_challenge');
  if (!cc || q.get('code_challenge_method') !== 'S256') return back('invalid_request');
  const sealed = sealRequest({ c: client.n, r: redirect, s: q.get('state') ?? undefined, cc, exp: Date.now() + 15 * 60_000 });
  return new Response(null, { status: 302, headers: { Location: `${originOf(req)}/#/connect?req=${encodeURIComponent(sealed)}` } });
});
