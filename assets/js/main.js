document.addEventListener('DOMContentLoaded', () => {
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');
  const es = document.documentElement.lang === 'es';
  if (toggle && nav) {
    const hiddenLabel = toggle.querySelector('.sr-only');
    const mobileNav = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 850px)') : null;
    const isCompactNav = () => mobileNav ? mobileNav.matches : window.innerWidth <= 850;
    const setMenuOpen = (open, returnFocus = false) => {
      const shouldOpen = Boolean(open && isCompactNav());
      toggle.setAttribute('aria-expanded', String(shouldOpen));
      nav.classList.toggle('is-open', shouldOpen);
      if (hiddenLabel) hiddenLabel.textContent = shouldOpen ? (es ? 'Cerrar men\u00fa' : 'Close menu') : (es ? 'Abrir men\u00fa' : 'Open menu');
      if (!shouldOpen && returnFocus) toggle.focus();
    };
    setMenuOpen(false);
    toggle.addEventListener('click', () => setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setMenuOpen(false, true); });
    document.addEventListener('click', e => { if (toggle.getAttribute('aria-expanded') === 'true' && !nav.contains(e.target) && !toggle.contains(e.target)) setMenuOpen(false); });
    if (mobileNav) {
      const onChange = e => { if (!e.matches) setMenuOpen(false); };
      if (typeof mobileNav.addEventListener === 'function') mobileNav.addEventListener('change', onChange);
      else if (typeof mobileNav.addListener === 'function') mobileNav.addListener(onChange);
    }
  }
  document.querySelectorAll('.profile-photo-frame img').forEach(img => {
    img.addEventListener('error', () => { img.hidden = true; }, { once: true });
    if (img.complete && img.naturalWidth === 0) img.hidden = true;
  });
  const API_BASE = 'https://contact-api.hectorzamora.com';
  const form = document.querySelector('#contact-form');
  if (form) {
    const status = document.querySelector('#form-status');
    const button = form.querySelector('button[type="submit"]');
    const phoneInput = form.querySelector('#phone');
    if (phoneInput) phoneInput.addEventListener('input', () => { phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 15); });
    form.dataset.endpoint = API_BASE;
    const intro = form.closest('.contact-form-wrap')?.querySelector('.form-intro');
    if (intro) intro.textContent = es ? 'Su mensaje se env\u00eda de forma segura al buz\u00f3n de contacto del proyecto. Este sitio no almacena las consultas.' : 'Your message is sent securely to the project contact mailbox. This site does not store submissions.';
    const trap = document.createElement('div');
    trap.className = 'form-trap';
    trap.style.cssText = 'position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden;';
    trap.setAttribute('aria-hidden', 'true');
    trap.innerHTML = '<label for="contact-website">Leave this field empty</label><input id="contact-website" name="website" tabindex="-1" autocomplete="off">';
    form.prepend(trap);
    const locale = document.createElement('input');
    locale.type = 'hidden'; locale.name = 'locale'; locale.value = es ? 'es' : 'en';
    form.prepend(locale);
    const msgs = es ? { sending: 'Enviando su consulta\u2026', success: 'Gracias. Su consulta fue enviada correctamente.', failure: 'No se pudo enviar su consulta. Int\u00e9ntelo de nuevo m\u00e1s tarde.', config: 'El formulario no est\u00e1 disponible en este momento. Int\u00e9ntelo m\u00e1s tarde.' } : { sending: 'Sending your enquiry\u2026', success: 'Thank you. Your enquiry was sent successfully.', failure: 'Your enquiry could not be sent. Please try again later.', config: 'The enquiry form is unavailable right now. Please try again later.' };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!form.reportValidity() || button?.disabled) return;
      if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
      if (status) { status.textContent = msgs.sending; status.dataset.state = 'sending'; }
      try {
        const res = await fetch(API_BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        if (!res.ok) throw new Error('failed');
        if (status) { status.textContent = msgs.success; status.dataset.state = 'success'; }
        form.reset(); locale.value = es ? 'es' : 'en';
      } catch {
        if (status) { status.textContent = msgs.failure; status.dataset.state = 'error'; }
      } finally {
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
      }
    });
  }

  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'hz-chat-fab';
  fab.setAttribute('aria-label', es ? 'Abrir asistente de consulta' : 'Open consultation assistant');
  fab.innerHTML = '<span class="hz-chat-dot" aria-hidden="true"></span><span>' + (es ? 'Consultar' : 'Consult') + '</span>';
  const box = document.createElement('div');
  box.className = 'hz-chat-box'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', es ? 'Asistente de consulta' : 'Consultation assistant');
  box.innerHTML = '<div class="hz-chat-head"><div><strong>Hector Zamora</strong><small>' + (es ? 'Asistente de evaluaci\u00f3n inicial' : 'Intake & Pre-Consultation Assistant') + '</small></div><button type="button" class="hz-chat-close" aria-label="' + (es ? 'Cerrar' : 'Close') + '">&#215;</button></div>' +
    '<div class="hz-chat-log"></div><div class="hz-chips"></div>' +
    '<form class="hz-chat-form"><input type="text" maxlength="800" placeholder="' + (es ? 'Escriba su consulta\u2026' : 'Type your question\u2026') + '" required><button type="submit">' + (es ? 'Enviar' : 'Send') + '</button></form>';
  document.body.append(fab, box);
  const log = box.querySelector('.hz-chat-log'), chips = box.querySelector('.hz-chips'), cForm = box.querySelector('.hz-chat-form'), cInput = cForm.querySelector('input'), cBtn = cForm.querySelector('button');
  const welcome = es ? 'Hola. Soy el asistente de Hector Zamora. \u00bfQu\u00e9 servicio o necesidad de continuidad y gesti\u00f3n del riesgo est\u00e1 evaluando su organizaci\u00f3n?' : 'Hello. I am Hector Zamora\u2019s intake assistant. Which business risk or continuity service are you exploring for your organization?';
  const initialChips = es ? ['Plan de continuidad (BCP)', 'Evaluaci\u00f3n del riesgo', 'Mapeo GIS de amenazas', 'Auditor\u00eda / emergencia urgente'] : ['Business Continuity (BCP)', 'Business Risk Assessment', 'GIS Hazard Mapping', 'Urgent audit / disruption'];
  let history = [{ role: 'assistant', content: welcome }], alreadySubmitted = false;
  const addMsg = (role, text) => { const d = document.createElement('div'); d.className = 'hz-msg ' + (role === 'assistant' ? 'hz-msg-bot' : 'hz-msg-user'); d.textContent = text; log.append(d); log.scrollTop = log.scrollHeight; };
  const setChips = list => { chips.innerHTML = ''; (list || []).forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hz-chip'; b.textContent = t; b.addEventListener('click', () => sendChat(t)); chips.append(b); }); };
  addMsg('assistant', welcome); setChips(initialChips);
  fab.addEventListener('click', () => { box.hidden = !box.hidden; if (!box.hidden) cInput.focus(); });
  box.querySelector('.hz-chat-close').addEventListener('click', () => { box.hidden = true; fab.focus(); });
  async function sendChat(text) {
    const msg = String(text || '').trim();
    if (!msg || cBtn.disabled) return;
    addMsg('user', msg); history.push({ role: 'user', content: msg });
    cInput.value = ''; setChips([]); cBtn.disabled = true;
    try {
      const ctrl = new AbortController(); const tmr = setTimeout(() => ctrl.abort(), 25000); const res = await fetch(API_BASE + '/chat', { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history, locale: es ? 'es' : 'en', alreadySubmitted }) }).finally(() => clearTimeout(tmr));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'error');
      typing.remove(); addMsg('assistant', data.reply); history.push({ role: 'assistant', content: data.reply });
      setChips(data.quickReplies); if (data.submitted) alreadySubmitted = true;
    } catch {
      addMsg('assistant', es ? 'El asistente no est\u00e1 disponible en este momento. Por favor use el formulario de contacto.' : 'The assistant is temporarily unavailable. Please use the contact form.');
    } finally {
      cBtn.disabled = false; cInput.focus();
    }
  }
  cForm.addEventListener('submit', e => { e.preventDefault(); sendChat(cInput.value); });
});
