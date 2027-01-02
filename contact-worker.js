const MAX_BODY_BYTES = 16_896;
const MAX_FIELDS = { name: 100, org: 120, email: 254, phoneCode: 12, phone: 20, message: 5_000 };
const TOPICS = new Set([
  'GIS hazard mapping', 'Business risk assessment', 'Emergency response planning',
  'Business continuity planning', 'Training and exercises', 'Climate and systemic risk', 'Other',
  'Mapeo GIS de amenazas', 'Evaluacion del riesgo empresarial', 'Evaluaci\u00f3n del riesgo empresarial',
  'Planificacion de respuesta a emergencias', 'Planificaci\u00f3n de respuesta a emergencias',
  'Planificacion de continuidad empresarial', 'Planificaci\u00f3n de continuidad empresarial',
  'Capacitacion y simulacros', 'Capacitaci\u00f3n y simulacros',
  'Riesgo climatico y sistemico', 'Riesgo clim\u00e1tico y sist\u00e9mico', 'Otro',
]);
const EMAIL_RE = /^[^\\s@]+@[^\\s@]+\.[^\s@]+$/;
const PHONE_CODE_RE = /^\+[0-9]{1,4}(-[0-9]{1,4})?$/;
const clean = v => typeof v === 'string' ? v.trim() : '';
const json = (d, s, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
const corsHeaders = (o, al) => (!o || !al.has(o)) ? null : {
	 'Access-Control-Allow-Origin': o,
	 'Access-Control-Allow-Methods': 'POST, OPTIONS',
	 'Access-Control-Allow-Headers': 'Content-Type',
	 'Access-Control-Max-Age': '600',
	 Vary: 'Origin',
};
const escapeHtml = v => String(v).replace(/[&<>"']/g, c => ({
	 '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const formatWaLink = p => {
	 const raw=String(p||'').trim();const m=raw.match(/^(\d{6,15})\s*\+(\d{1,4})$/);const d=(m?m[2]+m[1]:raw).replace(/\D/g,'');
	 return d.length >= 7 && d.length <= 15 ? 'https://wa.me/' + d : '';
};
function validate(p) {
	  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
	  const okKeys = ['name','org','email','phoneCode','phone','topic','message','locale','website'];
	  if (Object.keys(p).some(k => !okKeys.includes(k))) return null;
	  if (clean(p.website)) return { spam: true };
	  const pc = clean(p.phoneCode) || '+505', pd = clean(p.phone).replace(/\D/g, '');
	  if (pd && (!PHONE_CODE_RE.test(pc) || pd.length < 6 || pd.length > 15)) return null;
	  const fullPhone = pd ? pc + ' ' + pd : '';
	  const sub = {
	    name: clean(p.name), org: clean(p.org), email: clean(p.email),
	    phone: fullPhone, waLink: formatWaLink(fullPhone),
	    topic: clean(p.topic), message: clean(p.message), locale: p.locale,
	  };
	  if (!sub.name || sub.name.length > MAX_FIELDS.name || /[\r\n]/.test(sub.name)) return null;
	  if (sub.org.length > MAX_FIELDS.org || /[\r\n]/.test(sub.org)) return null;
	  if (!sub.email || sub.email.length > MAX_FIELDS.email || !EMAIL_RE.test(sub.email) || /[\r\n]/.test(sub.email)) return null;
	  if (!TOPICS.has(sub.topic) || !sub.message || sub.message.length > MAX_FIELDS.message) return null;
	  if (sub.locale !== 'en' && sub.locale !== 'es') return null;
	  return sub;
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

async function sendEmail(env, { replyTo, subject, text, html }) {
  if (!env.RESEND_API_KEY)return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'H\u00e9ctor Zamora Contact <contact@updates.hectorzamora.com>',
      to: ['form@hectorzamora.com'],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      text,
      html,
      open_tracking: false,
      click_tracking: false,
    }),
  });
  return response.ok;
}

const SYSTEM_PROMPT = [
  'You are the intake and pre-consultation assistant for Hector Zamora (https://hectorzamora.com), a boutique business risk management, disaster preparedness, GIS hazard mapping, and business continuity consultancy based in Managua, Nicaragua serving Central America and The Americas.',
  'Services: 1) Business Continuity Planning (BCP), 2) Business Risk Assessment, 3) GIS Natural Hazard Mapping, 4) Emergency Response Planning, 5) Staff Training and Exercises.',
  'Capacity policy: Hector maintains a strict cap of 5 active client engagements per month to ensure executive-level quality.',
  'Goals:',
  '- Reply concisely, warmly, and professionally (2 to 4 short sentences) in the user language (English or Spanish).',
  '- Guide the prospect through 4 qualification details before generating a priority reply request for Hector:',
  '  1. Preferred service',
  '  2. Urgency / timeline (e.g., urgent audit/disruption within 1-2 weeks, planned within 1-2 months, or exploratory)',
  '  3. Company name and location (city/country)',
  '  4. Contact name and email or WhatsApp phone number so Hector can reply',
  '- Set summaryReady to true ONLY once you have collected service, urgency, and at least an email or phone number (and have not already submitted it).',
  '- Priority rules: P1 URGENT = active disruption, imminent audit, or regulatory deadline within 14 days. P2 HIGH = clear project scope starting in 15-60 days. P3 STANDARD = exploratory or 60+ days.',
  '- Return ONLY valid JSON matching: {"reply":"string","quickReplies":["chip1","chip2"],"summaryReady":boolean,"priority":"P1 URGENT | P2 HIGH | P3 STANDARD","service":"string","urgency":"string","location":"string","contactName":"string","contactEmail":"string","contactPhone":"string","notes":"string"}'
].join('\n');

async function runTriageEngine(env, messages, locale = 'en') {
  if (!env.GEMINI_API_KEY) throw new Error('missing-gemini-key');
  const contents = messages.slice(-12).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '').slice(0, 1500) }],
  }));
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT + '\nUser page language: ' + (locale === 'es' ? 'Spanish' : 'English') }] },
    contents,
    generationConfig: {
      temperature: 0.4,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingBudget: 0 },
    },
  });
  const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  let lastStatus = 502;
  for (const model of models) {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + env.GEMINI_API_KEY,
      { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/json' }, body: payload }
    );
    if (res.ok) {
      const data = await res.json();
      const raw = (data.candidates?.[0]?.content?.parts?.[0]?.text || '{}').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
      return JSON.parse(raw);
    }
    lastStatus = res.status;
    const errTxt = await res.text().catch(() => '');
    console.error('Gemini API error (' + model + '):', res.status, errTxt.slice(0, 300));
    if (res.status !== 503 && res.status !== 429) break;
  }
  throw new Error('gemini-failed-' + lastStatus);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const allowed = new Set((env.ALLOWED_ORIGINS || '').split(',').map(v => v.trim()).filter(Boolean));
    const cors = corsHeaders(origin, allowed);
    if (request.method === 'OPTIONS') return cors ? new Response(null, { status: 204, headers: cors }) : new Response(null, { status: 403 });
    if (!cors) return json({ error: 'Request not allowed.' }, 403);
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { ...cors, Allow: 'POST, OPTIONS' });
    if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
	  return json({ error: 'Invalid request.' }, 415, cors);
    }
    let body;
    try {
      body = await readJsonLimited(request);
    } catch (error) {
      return json({ error: error.message === 'too-large' ? 'Request is too large.' : 'Invalid request.' }, error.message === 'too-large' ? 413 : 400, cors);
    }
    try {
      const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown-client';
      const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: clientKey });
      if (!success) return json({ error: 'Too many requests. Please try again later.' }, 429, cors);
    } catch (err) {
      console.error('Rate limiter error:', String(err?.message || err).replace(/key=[^&\s]+/g, "key=REDACTED"));
      return json({ error: 'Service temporarily unavailable.' }, 503, cors);
    }
    if (url.pathname === '/chat') {
      const messages = Array.isArray(body?.messages) ? body.messages : [];
      const locale = body?.locale === 'es' ? 'es' : 'en';
      if (!messages.length) return json({ error: 'Message required.' }, 400, cors);
      try {
        const ai = await runTriageEngine(env, messages, locale);
        let submitted = Boolean(body?.alreadySubmitted);
        if (ai.summaryReady && !submitted) {
          const prio = ['P1 URGENT', 'P2 HIGH', 'P3 STANDARD'].includes(ai.priority) ? ai.priority : 'P3 STANDARD';
          const waLink = formatWaLink(ai.contactPhone);
          const subject = '[' + prio + '] AI Consultation Request (' + locale.toUpperCase() + '): ' + (ai.service || 'General');
          const transcript = messages.map(m => (m.role === 'assistant' ? 'Assistant' : 'Prospect') + ': ' + m.content).join( '\n');
          const text = ['Priority: ' + prio, 'Service: ' + (ai.service || 'Not specified'), 'Urgency: ' + (ai.urgency || 'Not specified'), 'Location / Company: ' + (ai.location || 'Not specified'), 'Contact Name: ' + (ai.contactName || 'Not provided'), 'Contact Email: ' + (ai.contactEmail || 'Not provided'), 'Contact Phone: ' + (ai.contactPhone || 'Not provided'), ...(waLink ? ['WhatsApp Direct Chat: ' + waLink ] : []), 'Notes: ' + (ai.notes || 'None'), '', '--- Transcript ---', transcript].join('\n');
          const html = '<h3>[' + escapeHtml(prio) + '] New AI Consultation Request</h3><p><strong>Service:</strong> ' + escapeHtml(ai.service || 'Not specified') + '</p><p><strong>Urgency:</strong> ' + escapeHtml(ai.urgency || 'Not specified') + '</p><p><strong>Location / Company:</strong> ' + escapeHtml(ai.location || 'Not specified') + '</p><p><strong>Contact Name:</strong> ' + escapeHtml(ai.contactName || 'Not provided') + '</p><p><strong>Contact Email:</strong> ' + escapeHtml(ai.contactEmail || 'Not provided') + '</p><p><strong>Contact Phone:</strong> ' + escapeHtml(ai.contactPhone || 'Not provided') + '</p>' + (waLink ? '<p><strong>WhatsApp Direct Chat:</strong> <a href="' + waLink + '">' + waLink + '</a></p>' : '') + '<p><strong>Notes:</strong> ' + escapeHtml(ai.notes || 'None') + '</p><hr><pre style="white-space:pre-wrap;font-family:sans-serif;">' + escapeHtml(transcript) + '</pre>';
          const replyEmail = EMAIL_RE.test(ai.contactEmail || '') ? ai.contactEmail.trim() : undefined;
          if (await sendEmail(env, { replyTo: replyEmail, subject, text, html })) submitted = true;
        }
        return json({ reply: ai.reply || (locale === 'es' ? '\u00bfEn qu\u00e9 puedo ayudarle hoy?' : 'How can I help you today?'), quickReplies: Array.isArray(ai.quickReplies) ? ai.quickReplies.slice(0, 4) : [], submitted }, 200, cors);
      } catch (err) {
        console.error('Chat handler error:', err?.message || err);
        return json({ error: locale === 'es' ? 'El asistente no est\u00e1 disponible en este momento.' : 'The assistant is temporarily unavailable.' }, 502, cors);
      }
    }
    const submission = validate(body);
    if (submission?.spam) return json({ ok: true }, 200, cors);
    if (!submission) return json({ error: 'Please check the submitted fields.' }, 400, cors);
    const subject = submission.locale === 'es' ? 'Consulta desde hectorzamora.com: ' + submission.topic : 'Inquiry from hectorzamora.com: ' + submission.topic;
    const text = ['Name: ' + submission.name, 'Organization: ' + (submission.org || '(not provided)'), 'Reply email: ' + submission.email, 'Phone / WhatsApp: ' + (submission.phone || '(not provided)'), ...(submission.waLink ? ['WhatsApp Direct Chat: ' + submission.waLink ] : []), 'Topic: ' + submission.topic, '', 'Message:', submission.message].join('\n');
    const html = '<p><strong>Name:</strong> ' + escapeHtml(submission.name) + '</p><p><strong>Organization:</strong> ' + escapeHtml(submission.org || '(not provided)') + '</p><p><strong>Reply email:</strong> ' + escapeHtml(submission.email) + '</p><p><strong>Phone / WhatsApp:</strong> ' + escapeHtml(submission.phone || '(not provided)') + '</p>' + (submission.waLink ? '<p><strong>WhatsApp Direct Chat:</strong> <a href="' + submission.waLink + '">' + submission.waLink + '</a></p>' : '') +
      '<p><strong>Topic:</strong> ' + escapeHtml(submission.topic) + '</p><p><strong>Message:</strong></p><p>' + escapeHtml(submission.message).replace(/\n/g, '<br>') + '</p>';
    const sent = await sendEmail(env, { replyTo: submission.email, subject, text, html });
    if (!sent) return json({ error: 'The message could not be sent. Please try again later.' }, 502, cors);
    return json({ ok: true }, 200, cors);
  },
};
