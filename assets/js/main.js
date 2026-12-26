document.addEventListener('DOMContentLoaded', () => {
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false');
    }));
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
        status.textContent = es ? 'No se encuentra configurado el correo de destino. Use el enlace de correo directo.' : 'The destination email is not configured. Please use the direct email link.';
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
