const MAX_BODY_BYTES = 8_192;
const MAX_FIELDS = { name: 100, org: 120, email: 254, message: 5_000 };
const TOPICS = new Set([
  'GIS hazard mapping', 'Business risk assessment', 'Emergency response planning',
  'Business continuity planning', 'Training and exercises', 'Climate and systemic risk', 'Other',
  'Mapeo GIS de amenazas', 'Evaluación del riesgo empresarial',
  'Planificación de respuesta a emergencias', 'Planificación de continuidad empresarial',
  'Capacitación y simulacros', 'Riesgo climático y sistémico', 'Otro',
]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(data, status, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

function corsHeaders(origin, allowed) {
  if (!origin || !allowed.has(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

const clean = (value) => typeof value === 'string' ? value.trim() : '';

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function validate(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const allowedFields = ['name', 'org', 'email', 'topic', 'message', 'locale', 'website'];
  if (Object.keys(payload).some((key) => !allowedFields.includes(key))) return null;
  if (clean(payload.website)) return { spam: true };
  const submission = {
    name: clean(payload.name), org: clean(payload.org), email: clean(payload.email),
    topic: clean(payload.topic), message: clean(payload.message), locale: payload.locale,
  };
  if (!submission.name || submission.name.length > MAX_FIELDS.name || /[\r\n]/.test(submission.name)) return null;
  if (submission.org.length > MAX_FIELDS.org || /[\r\n]/.test(submission.org)) return null;
  if (!submission.email || submission.email.length > MAX_FIELDS.email || !EMAIL_RE.test(submission.email) || /[\r\n]/.test(submission.email)) return null;
  if (!TOPICS.has(submission.topic) || !submission.message || submission.message.length > MAX_FIELDS.message) return null;
  if (submission.locale !== 'en' && submission.locale !== 'es') return null;
  return submission;
}

async function readJsonLimited(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('invalid-body');
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error('too-large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = new Set((env.ALLOWED_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean));
    const cors = corsHeaders(origin, allowed);
    if (request.method === 'OPTIONS') {
      if (!cors) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors });
    }
    if (!cors) return json({ error: 'Request not allowed.' }, 403);
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { ...cors, Allow: 'POST, OPTIONS' });
    if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
      return json({ error: 'Invalid request.' }, 415, cors);
    }
    const declaredSize = Number(request.headers.get('Content-Length') || 0);
    if (declaredSize > MAX_BODY_BYTES) return json({ error: 'Request is too large.' }, 413, cors);
    let body;
    try {
      body = await readJsonLimited(request);
    } catch (error) {
      if (error.message === 'too-large') return json({ error: 'Request is too large.' }, 413, cors);
      return json({ error: 'Invalid request.' }, 400, cors);
    }
    const submission = validate(body);
    if (submission?.spam) return json({ ok: true }, 200, cors);
    if (!submission) return json({ error: 'Please check the submitted fields.' }, 400, cors);
    try {
      const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown-client';
      const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: clientKey });
      if (!success) return json({ error: 'Too many requests. Please try again later.' }, 429, cors);
    } catch {
      return json({ error: 'The form is temporarily unavailable.' }, 503, cors);
    }
    if (!env.RESEND_API_KEY) return json({ error: 'The form is temporarily unavailable.' }, 503, cors);

    const subject = submission.locale === 'es'
      ? `Consulta desde hectorzamora.com: ${submission.topic}`
      : `Inquiry from hectorzamora.com: ${submission.topic}`;
    const text = [
      `Name: ${submission.name}`, `Organization: ${submission.org || '(not provided)'}`,
      `Reply email: ${submission.email}`, `Topic: ${submission.topic}`, '', 'Message:', submission.message,
    ].join('\n');
    const html = `<p><strong>Name:</strong> ${escapeHtml(submission.name)}</p><p><strong>Organization:</strong> ${escapeHtml(submission.org || '(not provided)')}</p><p><strong>Reply email:</strong> ${escapeHtml(submission.email)}</p><p><strong>Topic:</strong> ${escapeHtml(submission.topic)}</p><p><strong>Message:</strong></p><p>${escapeHtml(submission.message).replace(/\n/g, '<br>')}</p>`;
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Héctor Zamora Contact <contact@updates.hectorzamora.com>',
          to: ['form@hectorzamora.com'],
          reply_to: submission.email,
          subject,
          text,
          html,
          open_tracking: false,
          click_tracking: false,
        }),
      });
      if (!response.ok) return json({ error: 'The message could not be sent. Please try again later.' }, 502, cors);
    } catch {
      return json({ error: 'The message could not be sent. Please try again later.' }, 502, cors);
    }
    return json({ ok: true }, 200, cors);
  },
};
