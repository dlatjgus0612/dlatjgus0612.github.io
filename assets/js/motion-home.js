/* Home motion layer: masked hero headline on load, staggered section entrances.
   Content is visible without script; html.js gates the hidden start state. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function revealHero() {
    document.querySelectorAll('.masked, .hero').forEach((node) => node.classList.add('is-in'));
  }

  function stagger() {
    document.querySelectorAll('main > section').forEach((section) => {
      section.querySelectorAll('.reveal').forEach((node, index) => {
        node.style.setProperty('--delay', `${Math.min(index, 6) * 80}ms`);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (reduce || !('IntersectionObserver' in window)) {
      revealHero();
      document.querySelectorAll('.reveal').forEach((node) => node.classList.add('is-in'));
      return;
    }

    requestAnimationFrame(() => requestAnimationFrame(revealHero));
    stagger();

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });

    document.querySelectorAll('.reveal').forEach((node) => observer.observe(node));
  });
}());

/* Poster viewer: opens on the page; a click outside the picture, Close or Esc returns to the page. */
(function () {
  const viewer = document.getElementById('poster-viewer');
  if (!viewer || typeof viewer.showModal !== 'function') return;
  const img = viewer.querySelector('img');
  const full = viewer.querySelector('[data-viewer-open]');

  document.addEventListener('click', (event) => {
    const poster = event.target.closest('.poster');
    if (!poster || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const thumb = poster.querySelector('img');
    img.src = poster.getAttribute('href');
    img.alt = thumb ? thumb.alt : '';
    full.href = poster.getAttribute('href');
    viewer.showModal();
  });

  viewer.addEventListener('click', (event) => {
    if (event.target === viewer || event.target.closest('[data-viewer-close]')) viewer.close();
  });
}());
