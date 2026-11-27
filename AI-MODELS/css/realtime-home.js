(function () {
  const BASE = 'AI-MODELS/realtime/';
  const RUN_FRAMES = [
    ['track', 'Track'],
    ['mslp', 'MSLP'],
    ['mws', 'MWS'],
    ['track_time', 'Track time']
  ];

  async function loadManifest() {
    const response = await fetch(`${BASE}realtime-manifest.json`, { cache: 'no-cache' });
    if (!response.ok) return null;
    return response.json();
  }

  function stormNumber(storm) {
    return storm.code ? storm.code.split('_')[0] : '';
  }

  function allRuns(storm) {
    return (storm.dates || []).flatMap((date) => date.runs || []);
  }

  function formatRun(value) {
    if (!value) return '-';
    return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)} ${value.slice(9, 11)}Z`;
  }

  function shortRun(value) {
    return `${value.slice(4, 6)}-${value.slice(6, 8)} ${value.slice(9, 11)}Z`;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (key === 'text') node.textContent = value;
      else if (key === 'class') node.className = value;
      else node.setAttribute(key, value);
    });
    (children || []).forEach((child) => node.append(child));
    return node;
  }

  function updateLinks(storm) {
    document.querySelectorAll('[data-current-run-link]').forEach((link) => {
      link.href = `${BASE}${storm.page}`;
    });
    document.querySelectorAll('[data-run-link]').forEach((link) => {
      link.textContent = `${storm.displayName} · all forecast runs`;
    });
    document.querySelectorAll('[data-run-note]').forEach((node) => {
      node.textContent = `Latest run ${formatRun(storm.latestRun)}`;
    });
  }

  // Current run: the latest products of the active storm, the track lifted, then earlier tracks.
  function renderRun(active) {
    const box = document.querySelector('[data-run-frames]');
    if (!box) return;
    const runs = allRuns(active).sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
    if (!runs.length) return;

    const latest = runs[0];
    const frames = RUN_FRAMES
      .filter(([type]) => latest.files[type])
      .map(([type, label]) => ({ file: latest.files[type], label, run: latest.timestamp }));
    runs.slice(1, 5).forEach((run) => {
      if (run.files.track) frames.push({ file: run.files.track, label: 'Track', run: run.timestamp });
    });

    box.replaceChildren(...frames.map((frame, index) => {
      const src = `${BASE}${frame.file.path}`;
      return el('figure', { class: index === 0 ? 'frame is-lifted' : 'frame' }, [
        el('a', { href: src }, [
          el('img', {
            src,
            alt: `${active.displayName} ${frame.label} forecast, run ${formatRun(frame.run)}`,
            loading: index === 0 ? 'eager' : 'lazy'
          })
        ]),
        el('figcaption', {}, [el('span', { text: frame.label }), el('span', { text: shortRun(frame.run) })])
      ]);
    }));
  }

  function spine(storm, activeSlug) {
    const classes = ['spine'];
    if (storm.slug === activeSlug) classes.push('is-active');
    else if (storm.latestRun) classes.push('has-runs');
    else classes.push('is-empty');
    const link = el('a', { class: classes.join(' '), href: `${BASE}${storm.page}` }, [
      el('span', { class: 'spine-name', text: storm.displayName }),
      el('span', { class: 'spine-tag', text: `${allRuns(storm).length} ${allRuns(storm).length === 1 ? 'run' : 'runs'}` })
    ]);
    link.setAttribute('aria-label', `${storm.displayName}, ${storm.year} number ${Number(stormNumber(storm))}, ${allRuns(storm).length} forecast runs`);
    if (storm.slug === activeSlug) link.setAttribute('aria-current', 'page');
    if (!storm.latestRun) link.title = 'No AI forecast runs yet';
    return link;
  }

  function renderArchive(manifest, activeSlug) {
    const shelf = document.querySelector('[data-realtime-archive]');
    const tabs = document.querySelector('[data-year-tabs]');
    const count = document.querySelector('[data-archive-count]');
    if (!shelf) return;

    const storms = manifest.storms.filter((storm) => storm.page);
    const years = manifest.years || [...new Set(storms.map((storm) => storm.year))];
    const activeYear = storms.find((storm) => storm.slug === activeSlug)?.year || years[0];

    function showYear(year) {
      const yearStorms = storms.filter((storm) => storm.year === year);
      const withRuns = yearStorms.filter((storm) => storm.latestRun).length;
      shelf.replaceChildren(...yearStorms.map((storm) => spine(storm, activeSlug)));
      if (count) count.textContent = `${yearStorms.length} named storms in ${year}, ${withRuns} with AI forecast runs`;
      tabs?.querySelectorAll('[role="tab"]').forEach((tab) => {
        const selected = tab.dataset.year === year;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        if (selected) shelf.setAttribute('aria-labelledby', tab.id);
      });
    }

    if (tabs) {
      tabs.replaceChildren(...years.map((year) => {
        const tab = el('button', {
          type: 'button',
          id: `season-${year}`,
          class: 'year-tab',
          role: 'tab',
          'aria-controls': shelf.id,
          'data-year': year,
          text: year
        });
        tab.addEventListener('click', () => showYear(year));
        return tab;
      }));
      tabs.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        const current = years.indexOf(tabs.querySelector('[aria-selected="true"]')?.dataset.year);
        const next = years[(current + step + years.length) % years.length];
        showYear(next);
        tabs.querySelector(`[data-year="${next}"]`).focus();
      });
    }

    showYear(activeYear);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const manifest = await loadManifest().catch(() => null);
    if (!manifest) return;

    const active = manifest.storms.find((storm) => storm.slug === manifest.activeSlug)
      || manifest.storms.find((storm) => storm.latestRun);
    if (!active) return;

    updateLinks(active);
    renderRun(active);
    renderArchive(manifest, active.slug);
  });
}());
