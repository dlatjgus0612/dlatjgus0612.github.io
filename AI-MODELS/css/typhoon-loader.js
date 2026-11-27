// 공통 사이드바 셸을 모든 실시간 페이지에 주입한다 (loader src 기준으로 루트 계산).
(function () {
  const src = document.currentScript && document.currentScript.src;
  if (!src) return;
  const root = src.replace(/AI-MODELS\/css\/typhoon-loader\.js.*$/, '');
  if (root === src) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = root + 'css/site-shell.css?v=20261105-3';
  document.head.appendChild(link);

  const script = document.createElement('script');
  script.src = root + 'assets/js/site-shell.js?v=20261105-3';
  script.defer = true;
  document.head.appendChild(script);
}());

(function () {
  const DATA_TYPES = [
    ['track', 'TRACK'],
    ['mslp', 'MSLP'],
    ['mws', 'MWS'],
    ['track_time', 'TRACK Time']
  ];

  const state = {
    manifest: null,
    storm: null,
    cacheBust: '',
    previewPath: ''
  };

  class ManifestClient {
    constructor(url) {
      this.url = url;
    }

    async load(force) {
      const suffix = force ? `?v=${Date.now()}` : '';
      const response = await fetch(`${this.url}${suffix}`, { cache: force ? 'reload' : 'no-cache' });
      if (!response.ok) {
        throw new Error(`Manifest load failed: ${response.status}`);
      }
      return response.json();
    }
  }

  class TyphoonPage {
    constructor() {
      this.client = new ManifestClient('realtime-manifest.json');
      this.slug = this.getSlug();
      this.nodes = this.getNodes();
      this.bindStaticEvents();
      this.init();
    }

    getSlug() {
      const params = new URLSearchParams(window.location.search);
      const querySlug = params.get('storm');
      if (querySlug) return normalizeSlug(querySlug);

      const dataSlug = document.body.dataset.typhoonSlug;
      if (dataSlug) return normalizeSlug(dataSlug);

      const file = window.location.pathname.split('/').pop() || '';
      return normalizeSlug(file.replace(/\.html?$/i, '')).replace(/-copy$/, '');
    }

    getNodes() {
      return {
        title: document.getElementById('typhoonTitle'),
        season: document.getElementById('stormSeason'),
        generatedInfo: document.getElementById('generatedInfo'),
        firstRun: document.getElementById('firstRun'),
        latestRun: document.getElementById('latestRun'),
        totalFiles: document.getElementById('totalFiles'),
        totalRuns: document.getElementById('totalRuns'),
        latestPreview: document.getElementById('latestPreview'),
        previewCaption: document.getElementById('previewCaption'),
        archiveTitle: document.getElementById('archiveTitle'),
        dateSections: document.getElementById('dateSections'),
        archiveNav: document.getElementById('archiveNav'),
        fileTree: document.getElementById('fileTree'),
        previewImage: document.getElementById('previewImage'),
        previewTitle: document.getElementById('previewTitle'),
        compareImage: document.getElementById('compareImage'),
        comparePanel: document.getElementById('comparePanel'),
        compareToggle: document.getElementById('compareToggle'),
        modal: document.getElementById('imageOverlay'),
        modalImage: document.getElementById('overlayImg'),
        modalClose: document.getElementById('closeOverlay'),
        status: document.getElementById('pageStatus')
      };
    }

    async init(force) {
      this.setStatus('자료를 불러오는 중입니다.');
      try {
        state.manifest = await this.client.load(force);
        state.storm = this.findStorm();
        if (!state.storm) {
          this.renderMissingStorm();
          return;
        }

        this.render();
        this.setStatus('');
      } catch (error) {
        this.setStatus('realtime-manifest.json을 불러오지 못했습니다. 생성 스크립트를 실행했는지 확인하세요.');
        console.error(error);
      }
    }

    findStorm() {
      const storms = state.manifest?.storms || [];
      return storms.find((storm) => storm.slug === this.slug) || storms.find((storm) => storm.slug === state.manifest.activeSlug);
    }

    render() {
      this.renderHeader();
      this.renderArchiveNav();
      this.renderDateSections();
      this.renderFileTree();
      this.renderInitialPreview();
      document.title = `${state.storm.displayName} - AI realtime forecast`;
    }

    renderHeader() {
      const storm = state.storm;
      const first = earliestRun(storm);
      const number = stormNumber(storm);

      this.nodes.title.textContent = storm.displayName;
      this.nodes.season.textContent = [storm.year, number && `#${number}`].filter(Boolean).join(' · ');
      this.nodes.generatedInfo.textContent = state.manifest.generatedAt ? `Synced ${formatDateTime(state.manifest.generatedAt)}` : '';
      this.nodes.firstRun.textContent = first ? formatTimestamp(first.timestamp) : '-';
      this.nodes.latestRun.textContent = storm.latestRun ? formatTimestamp(storm.latestRun) : '-';
      this.nodes.totalFiles.textContent = `${storm.totalFiles || 0}`;
      this.nodes.totalRuns.textContent = `${countRuns(storm)}`;
    }

    renderArchiveNav() {
      const storms = state.manifest.storms.filter((storm) => storm.page);
      const current = state.storm?.slug;
      this.nodes.archiveNav.textContent = '';
      if (state.manifest.year) this.nodes.archiveTitle.textContent = `${state.manifest.year} storms`;

      storms.forEach((storm) => {
        const link = document.createElement('a');
        link.href = storm.page;
        link.className = 'archive-link';
        if (storm.slug === current) {
          link.classList.add('is-active');
          link.setAttribute('aria-current', 'page');
        }
        if (!storm.latestRun) {
          link.classList.add('is-empty');
          link.title = 'No AI forecast runs yet';
        }
        const number = document.createElement('span');
        number.className = 'storm-no';
        number.textContent = stormNumber(storm);
        link.append(number, storm.displayName);
        this.nodes.archiveNav.appendChild(link);
      });
    }

    renderDateSections() {
      this.nodes.dateSections.textContent = '';

      if (!state.storm.dates.length) {
        this.nodes.dateSections.appendChild(emptyMessage('아직 이 태풍의 realtime PNG가 manifest에 없습니다.'));
        return;
      }

      state.storm.dates.forEach((date) => {
        const section = document.createElement('section');
        section.className = 'date-group';
        section.setAttribute('aria-label', `${date.date} forecast runs`);

        const heading = document.createElement('h3');
        heading.className = 'date-heading';
        heading.textContent = date.date;
        section.appendChild(heading);

        date.runs.forEach((run) => {
          const row = document.createElement('div');
          row.className = 'run-row';

          const timeLabel = document.createElement('div');
          timeLabel.className = 'run-time';
          timeLabel.textContent = `${run.hour}Z`;
          row.appendChild(timeLabel);

          DATA_TYPES.forEach(([type, label]) => {
            row.appendChild(imageTile(run.files[type], label));
          });

          section.appendChild(row);
        });

        this.nodes.dateSections.appendChild(section);
      });
    }

    renderFileTree() {
      this.nodes.fileTree.textContent = '';

      const tree = new Map();
      state.storm.dates.forEach((date) => {
        if (!tree.has(date.year)) tree.set(date.year, new Map());
        const year = tree.get(date.year);
        if (!year.has(date.month)) year.set(date.month, new Map());
        year.get(date.month).set(date.day, date);
      });

      tree.forEach((months, year) => {
        const yearNode = folderNode(year, true);
        months.forEach((days, month) => {
          const monthNode = folderNode(month, true);
          days.forEach((date, day) => {
            const dayNode = folderNode(day, false);
            date.runs.forEach((run) => {
              DATA_TYPES.forEach(([type]) => {
                const file = run.files[type];
                if (!file) return;
                dayNode.content.appendChild(fileButton(file));
              });
            });
            monthNode.content.appendChild(dayNode.root);
          });
          yearNode.content.appendChild(monthNode.root);
        });
        this.nodes.fileTree.appendChild(yearNode.root);
      });
    }

    renderInitialPreview() {
      const firstFile = firstAvailableFile(state.storm);
      if (!firstFile) {
        this.nodes.latestPreview.removeAttribute('src');
        this.nodes.previewCaption.textContent = 'No forecast runs yet';
        this.nodes.previewImage.removeAttribute('src');
        this.nodes.previewTitle.textContent = '미리보기할 이미지가 없습니다.';
        return;
      }

      // 대표 미리보기는 최신 run이 아니라 태풍 발생 직후 첫 run의 TRACK으로 고정한다.
      const first = earliestRun(state.storm);
      const firstTrack = first.files.track || DATA_TYPES.map(([type]) => first.files[type]).find(Boolean) || firstFile;
      this.nodes.latestPreview.src = imageSrc(firstTrack.path);
      this.nodes.latestPreview.alt = `${state.storm.displayName} first forecast run ${formatTimestamp(first.timestamp)}`;
      this.nodes.previewCaption.textContent = `First run · ${formatTimestamp(first.timestamp)}`;
      this.setPreview(firstFile.path, firstFile.fileName);
    }

    renderMissingStorm() {
      this.nodes.title.textContent = 'Realtime 자료를 찾을 수 없습니다.';
      this.nodes.season.textContent = this.slug;
      this.nodes.dateSections.textContent = '';
      this.nodes.dateSections.appendChild(emptyMessage('현재 URL과 일치하는 태풍 slug가 manifest에 없습니다.'));
      this.renderArchiveNav();
      this.setStatus('');
    }

    bindStaticEvents() {
      document.addEventListener('click', (event) => {
        const tile = event.target.closest('[data-image-path]');
        if (tile && tile.classList.contains('image-tile')) {
          this.openOverlay(tile.dataset.imagePath);
          return;
        }

        const file = event.target.closest('[data-file-path]');
        if (file) {
          this.handleFileClick(file.dataset.filePath, file.dataset.fileName);
          return;
        }

        const folder = event.target.closest('.folder-header');
        if (folder) {
          folder.parentElement.classList.toggle('is-open');
        }
      });

      document.getElementById('refreshButton').addEventListener('click', () => {
        state.cacheBust = `v=${Date.now()}`;
        this.init(true);
      });

      document.getElementById('scrollToTop').addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      window.addEventListener('scroll', () => {
        document.getElementById('scrollToTop').classList.toggle('visible', window.scrollY > 360);
      });

      this.nodes.compareToggle.addEventListener('click', () => {
        this.nodes.compareToggle.classList.toggle('is-active');
        this.nodes.comparePanel.classList.toggle('is-active');
        if (!this.nodes.compareToggle.classList.contains('is-active')) {
          this.nodes.compareImage.removeAttribute('src');
        }
      });

      this.nodes.modalClose.addEventListener('click', () => this.closeOverlay());
      this.nodes.modal.addEventListener('click', (event) => {
        if (event.target === this.nodes.modal) this.closeOverlay();
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.nodes.modal.classList.contains('is-active')) this.closeOverlay();
      });
    }

    handleFileClick(path, fileName) {
      const compareActive = this.nodes.compareToggle.classList.contains('is-active');
      if (compareActive && state.previewPath && state.previewPath !== path) {
        this.nodes.compareImage.src = imageSrc(path);
        this.nodes.compareImage.alt = fileName;
        return;
      }

      this.setPreview(path, fileName);
    }

    setPreview(path, fileName) {
      state.previewPath = path;
      this.nodes.previewImage.src = imageSrc(path);
      this.nodes.previewImage.alt = fileName;
      this.nodes.previewTitle.textContent = fileName;
    }

    openOverlay(path) {
      this.nodes.modalImage.src = imageSrc(path);
      this.nodes.modal.classList.add('is-active');
    }

    closeOverlay() {
      this.nodes.modal.classList.remove('is-active');
      this.nodes.modalImage.removeAttribute('src');
    }

    setStatus(message) {
      this.nodes.status.textContent = message;
      this.nodes.status.hidden = !message;
    }
  }

  function normalizeSlug(value) {
    return value.toLowerCase().trim().replace(/[_\s]+/g, '-').replace(/[^a-z0-9-]/g, '');
  }

  function imageSrc(path) {
    return state.cacheBust ? `./${path}?${state.cacheBust}` : `./${path}`;
  }

  function formatTimestamp(value) {
    return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)} ${value.slice(9, 11)}Z`;
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${date.toISOString().slice(0, 16).replace('T', ' ')}Z`;
  }

  function stormNumber(storm) {
    return storm.code ? storm.code.split('_')[0] : '';
  }

  function earliestRun(storm) {
    let first = null;
    storm.dates.forEach((date) => {
      date.runs.forEach((run) => {
        if (!first || run.timestamp < first.timestamp) first = run;
      });
    });
    return first;
  }

  function countRuns(storm) {
    return storm.dates.reduce((sum, date) => sum + date.runs.length, 0);
  }

  function firstAvailableFile(storm) {
    for (const date of storm.dates) {
      for (const run of date.runs) {
        for (const [type] of DATA_TYPES) {
          if (run.files[type]) return run.files[type];
        }
      }
    }
    return null;
  }

  function imageTile(file, label) {
    if (!file) {
      const empty = document.createElement('div');
      empty.className = 'image-tile is-empty';
      empty.textContent = 'No file';
      return empty;
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'image-tile';
    button.dataset.imagePath = file.path;
    button.innerHTML = `
      <img src="${escapeHtml(imageSrc(file.path))}" alt="${escapeHtml(label)} ${escapeHtml(file.fileName)}" loading="lazy">
      <span>${escapeHtml(label)}</span>
    `;
    return button;
  }

  function folderNode(label, open) {
    const root = document.createElement('div');
    root.className = open ? 'folder is-open' : 'folder';

    const header = document.createElement('button');
    header.type = 'button';
    header.className = 'folder-header';
    header.innerHTML = `<span class="folder-toggle" aria-hidden="true"></span><strong>${escapeHtml(label)}</strong>`;

    const content = document.createElement('div');
    content.className = 'folder-content';

    root.append(header, content);
    return { root, content };
  }

  function fileButton(file) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'file';
    button.dataset.filePath = file.path;
    button.dataset.fileName = file.fileName;
    button.textContent = file.fileName;
    return button;
  }

  function emptyMessage(message) {
    const item = document.createElement('div');
    item.className = 'empty-message';
    item.textContent = message;
    return item;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  document.addEventListener('DOMContentLoaded', () => new TyphoonPage());
}());
