/**
 * Optional Cloudflare Worker receiver for LocalKey anonymous usage events.
 * Free tier handles 100,000 requests/day.
 *
 * Deploy:
 * 1. Create a Worker in Cloudflare Dashboard and paste this code.
 * 2. Bind a Cloudflare Analytics Engine dataset named `LOCALKEY_EVENTS` (optional)
 *    or inspect live logs via `wrangler tail`.
 * 3. Paste your Worker URL into `ANALYTICS_ENDPOINT` in `chrome-extension/services/analytics.js`.
 */

const ALLOWED_EVENTS = new Set([
  'extension_open',
  'vault_setup',
  'vault_unlock',
  'vault_lock',
  'item_created',
  'autofill_result',
  'copy_action',
  'password_generated',
  'backup_export',
  'backup_import',
]);

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    let body;
    try {
      body = await request.json();
    } catch (_) {
      return new Response('Bad Request', { status: 400 });
    }

    if (!body || !ALLOWED_EVENTS.has(body.event)) {
      return new Response('Invalid Event', { status: 400 });
    }

    // Write to Cloudflare Workers Analytics Engine if bound
    if (env && env.LOCALKEY_EVENTS && typeof env.LOCALKEY_EVENTS.writeDataPoint === 'function') {
      env.LOCALKEY_EVENTS.writeDataPoint({
        blobs: [
          String(body.event),
          String(body.version || ''),
          String((body.props && (body.props.mode || body.props.field)) || ''),
          String(body.installId || '').slice(0, 36),
        ],
        doubles: [
          body.props && typeof body.props.ok === 'boolean' ? (body.props.ok ? 1 : 0) : 1,
        ],
        indexes: [String(body.event)],
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 202,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  },
};
