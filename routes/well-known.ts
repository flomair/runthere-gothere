import { handle, json, originOf } from '../server/http.js';
import { metadata } from '../server/oauth.js';

/** GET /.well-known/oauth-protected-resource[/api/mcp] and /.well-known/oauth-authorization-server: OAuth discovery for the MCP connector. */
export const GET = handle(async (req) => {
  const m = metadata(originOf(req));
  const path = new URL(req.url).pathname;
  return json(path.includes('oauth-protected-resource') ? m.resource : m.server, { headers: { 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' } });
});
