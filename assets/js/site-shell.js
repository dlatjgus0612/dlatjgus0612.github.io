/* Shared site shell: injects the top navigation bar on every page.
   Root path is derived from this script's own src, so any page depth works. */
(function () {
  var script = document.currentScript;
  if (!script) {
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i += 1) {
      if (/assets\/js\/site-shell\.js/.test(scripts[i].src)) {
        script = scripts[i];
        break;
      }
    }
  }
  if (!script || !script.src) return;

  var root = script.src.replace(/assets\/js\/site-shell\.js.*$/, '');
  if (root === script.src) return;
  var rootPath = new URL(root).pathname;

  var NAV = [
    { label: 'AI Prediction', href: root + '#ai-prediction', match: 'AI-MODELS' },
    { label: 'Research', href: root + '#research', match: 'research' },
    { label: 'Posters', href: root + '#posters', match: null },
    { label: 'Monitoring', href: root + 'monitoring/', match: 'monitoring' },
    { label: 'Contact', href: root + '#contact', match: null }
  ];

  function isActive(item) {
    var path = window.location.pathname;
    if (item.match === 'AI-MODELS') return path.indexOf(rootPath + 'AI-MODELS') === 0;
    if (item.match === 'monitoring') return path.indexOf(rootPath + 'monitoring') === 0;
    if (item.match === 'research') {
      return path.indexOf(rootPath + 'Ensemble') === 0 || path.indexOf(rootPath + 'Web') === 0;
    }
    return false;
  }

  // "Current run" follows the realtime manifest's active storm instead of a hard-coded page.
  function linkCurrentRun(link) {
    if (!window.fetch) return;
    fetch(root + 'AI-MODELS/realtime/realtime-meta.json', { cache: 'no-cache' })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (meta) {
        var storm = meta && meta.storms && meta.storms[meta.activeSlug];
        if (storm && storm.page) link.href = root + 'AI-MODELS/realtime/' + storm.page;
      })
      .catch(function () {});
  }

  function build() {
    document.documentElement.classList.add('has-site-shell');

    // Replace any legacy top navigation bar.
    var legacy = document.querySelector('.site-header');
    if (legacy) legacy.remove();

    var links = NAV.map(function (item) {
      var active = isActive(item) ? ' aria-current="page"' : '';
      return '<a href="' + item.href + '"' + active + '>' + item.label + '</a>';
    }).join('');

    var bar = document.createElement('header');
    bar.className = 'shell-bar';
    bar.innerHTML =
      '<a class="shell-brand" href="' + root + '">Seohyeon IM</a>' +
      '<button type="button" class="shell-toggle" aria-expanded="false" aria-controls="shell-nav">Menu</button>' +
      '<nav class="shell-nav" id="shell-nav" aria-label="Primary navigation">' + links +
      '<a class="shell-action" href="' + root + '#ai-prediction" data-current-run-link>Current run</a>' +
      '</nav>';

    document.body.prepend(bar);
    linkCurrentRun(bar.querySelector('.shell-action'));

    var toggle = bar.querySelector('.shell-toggle');
    function setOpen(open) {
      document.documentElement.classList.toggle('shell-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    toggle.addEventListener('click', function () {
      setOpen(!document.documentElement.classList.contains('shell-open'));
    });
    bar.querySelector('.shell-nav').addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setOpen(false);
    });
  }

  if (document.body) {
    build();
  } else {
    document.addEventListener('DOMContentLoaded', build);
  }
}());
