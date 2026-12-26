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
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const recipient = (form.dataset.email || '').trim();
      const status = document.querySelector('#form-status');
      const es = document.documentElement.lang === 'es';
      if (!recipient || !recipient.includes('@')) {
        status.textContent = es ? 'El formulario de contacto no está disponible en este momento. Inténtelo más tarde.' : 'The enquiry form is not available right now. Please try again later.';
        return;
      }
      const data = new FormData(form);
      const subject = `${es ? 'Consulta desde hectorzamora.com' : 'Inquiry from hectorzamora.com'}: ${data.get('topic')}`;
      const message = [
        `${es ? 'Nombre' : 'Name'}: ${data.get('name')}`,
        `${es ? 'Organización' : 'Organization'}: ${data.get('org') || (es ? 'No indicada' : 'Not provided')}`,
        `${es ? 'Correo de respuesta' : 'Reply email'}: ${data.get('email')}`,
        `${es ? 'Tema' : 'Topic'}: ${data.get('topic')}`,
        '', `${es ? 'Mensaje' : 'Message'}:`, data.get('message')
      ].join('\n');
      const mailto = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      status.textContent = es ? 'Se abrirá su aplicación de correo para que revise y envíe el mensaje.' : 'Your email application will open so you can review and send the message.';
      window.location.href = mailto;
    });
  }
});
