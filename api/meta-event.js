// Vercel Serverless Function: inoltra gli eventi alla Conversions API di Meta.
// Il token sta SOLO nelle variabili d'ambiente di Vercel (META_CAPI_TOKEN), mai nel codice.
const crypto = require('crypto');

const PIXEL_ID = '4180377735591547';
const API_VERSION = 'v21.0';
const ALLOWED_EVENTS = ['PageView', 'Lead', 'Contact'];
const ALLOWED_HOSTS = ['alexgiannola.it', 'www.alexgiannola.it'];

const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const norm = (v) => String(v || '').trim().toLowerCase();

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  const token = process.env.META_CAPI_TOKEN;
  if (!token) return res.status(500).json({ ok: false, error: 'token mancante' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};

  if (ALLOWED_EVENTS.indexOf(b.event_name) === -1) return res.status(400).json({ ok: false });

  let host = '';
  try { host = new URL(b.event_source_url).hostname; } catch (e) {}
  if (ALLOWED_HOSTS.indexOf(host) === -1) return res.status(400).json({ ok: false });

  const u = b.user || {};
  const user_data = {
    client_ip_address: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || undefined,
    client_user_agent: req.headers['user-agent'] || undefined,
    fbp: b.fbp || undefined,
    fbc: b.fbc || undefined
  };
  if (u.email) user_data.em = [sha(norm(u.email))];
  if (u.phone) user_data.ph = [sha(String(u.phone).replace(/[^\d]/g, ''))];
  if (u.first_name) user_data.fn = [sha(norm(u.first_name))];
  if (u.last_name) user_data.ln = [sha(norm(u.last_name))];

  const payload = {
    data: [{
      event_name: b.event_name,
      event_time: Math.floor(Date.now() / 1000),
      event_id: String(b.event_id || ''),
      event_source_url: b.event_source_url,
      action_source: 'website',
      user_data,
      custom_data: b.custom_data && typeof b.custom_data === 'object' ? b.custom_data : {}
    }]
  };
  if (process.env.META_TEST_EVENT_CODE) payload.test_event_code = process.env.META_TEST_EVENT_CODE;

  try {
    const r = await fetch(
      'https://graph.facebook.com/' + API_VERSION + '/' + PIXEL_ID + '/events?access_token=' + encodeURIComponent(token),
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
    );
    const j = await r.json().catch(() => ({}));
    return res.status(r.ok ? 200 : 502).json({ ok: r.ok, events_received: j.events_received });
  } catch (e) {
    return res.status(502).json({ ok: false });
  }
};
