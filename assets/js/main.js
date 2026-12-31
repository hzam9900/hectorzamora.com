document.addEventListener('DOMContentLoaded', () => {
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');
  if (toggle && nav) {
    const hiddenLabel = toggle.querySelector('.sr-only');
    const isSpanish = document.documentElement.lang === 'es';
    const mobileNav = typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 850px)')
      : null;
    const isCompactNav = () => mobileNav ? mobileNav.matches : window.innerWidth <= 850;

    const setMenuOpen = (open, returnFocus = false) => {
      const shouldOpen = Boolean(open && isCompactNav());
      toggle.setAttribute('aria-expanded', String(shouldOpen));
      nav.classList.toggle('is-open', shouldOpen);
      if (hiddenLabel) {
        hiddenLabel.textContent = shouldOpen
          ? (isSpanish ? 'Cerrar menú' : 'Close menu')
          : (isSpanish ? 'Abrir menú' : 'Open menu');
      }
      if (!shouldOpen && returnFocus) toggle.focus();
    };

    setMenuOpen(false);
    toggle.addEventListener('click', () => {
      setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false, true);
      }
    });
    document.addEventListener('click', event => {
      if (toggle.getAttribute('aria-expanded') === 'true'
        && !nav.contains(event.target)
        && !toggle.contains(event.target)) {
        setMenuOpen(false);
      }
    });
    if (mobileNav) {
      const handleViewportChange = event => {
        if (!event.matches) setMenuOpen(false);
      };
      if (typeof mobileNav.addEventListener === 'function') {
        mobileNav.addEventListener('change', handleViewportChange);
      } else if (typeof mobileNav.addListener === 'function') {
        mobileNav.addListener(handleViewportChange);
      }
    }
  }

  document.querySelectorAll('.profile-photo-frame img').forEach((image) => {
    image.addEventListener('error', () => { image.hidden = true; }, { once: true });
    if (image.complete && image.naturalWidth === 0) image.hidden = true;
  });
    const form = document.querySelector('#contact-form');
  if (form) {
    const CONTACT_ENDPOINT = 'https://contact-api.hectorzamora.com';
    const status = document.querySelector('#form-status');
    const button = form.querySelector('button[type="submit"]');
    const es = document.documentElement.lang === 'es';

    form.dataset.endpoint = CONTACT_ENDPOINT;

    const intro = form.closest('.contact-form-wrap')?.querySelector('.form-intro');
    if (intro) {
      intro.textContent = es
        ? 'Su mensaje se envía de forma segura al buzón de contacto del proyecto. Este sitio no almacena las consultas.'
        : 'Your message is sent securely to the project contact mailbox. This site does not store submissions.';
    }

    const trap = document.createElement('div');
    trap.className = 'form-trap';
    trap.style.cssText = 'position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden;';
    trap.setAttribute('aria-hidden', 'true');
    trap.innerHTML = '<label for="contact-website">Leave this field empty</label><input id="contact-website" name="website" tabindex="-1" autocomplete="off">';
    form.prepend(trap);

    const locale = document.createElement('input');
    locale.type = 'hidden';
    locale.name = 'locale';
    locale.value = es ? 'es' : 'en';
    form.prepend(locale);

    const messages = es ? {
      sending: 'Enviando su consulta…',
      success: 'Gracias. Su consulta fue enviada correctamente.',
      failure: 'No se pudo enviar su consulta. Inténtelo de nuevo más tarde.',
      config: 'El formulario no está disponible en este momento. Inténtelo más tarde.'
    } : {
      sending: 'Sending your enquiry…',
      success: 'Thank you. Your enquiry was sent successfully.',
      failure: 'Your enquiry could not be sent. Please try again later.',
      config: 'The enquiry form is unavailable right now. Please try again later.'
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      const endpoint = (form.dataset.endpoint || '').trim();
      if (!endpoint) {
        if (status) {
          status.textContent = messages.config;
          status.dataset.state = 'error';
        }
        return;
      }

      if (button?.disabled) return;
      if (button) {
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
      }
      if (status) {
        status.textContent = messages.sending;
        status.dataset.state = 'sending';
      }

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        await response.json().catch(() => ({}));
        if (!response.ok) throw new Error('Submission failed');

        if (status) {
          status.textContent = messages.success;
          status.dataset.state = 'success';
        }
        form.reset();
        locale.value = es ? 'es' : 'en';
      } catch (_error) {
        if (status) {
          status.textContent = messages.failure;
          status.dataset.state = 'error';
        }
      } finally {
        if (button) {
          button.disabled = false;
          button.removeAttribute('aria-busy');
        }
      }
    });
  }
});
