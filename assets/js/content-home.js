/**
 * content-home.js — 메인 페이지의 Posters / Research Fields 섹션을
 * data/content-manifest.json 에서 읽어 자동 렌더링한다.
 * 매니페스트 로드 실패 시(예: file:// 직접 열람) HTML 의 정적 내용을 그대로 둔다(폴백).
 * 매니페스트는 tools/generate-realtime-manifest.mjs 가 폴더를 스캔해 생성한다.
 */
(function () {
  async function loadManifest() {
    try {
      const res = await fetch('data/content-manifest.json', { cache: 'no-cache' });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value == null) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else node.setAttribute(key, value);
      }
    }
    (children || []).forEach((child) => node.appendChild(child));
    return node;
  }

  // Posters: each print with its swing tag (venue, kind, title).
  function renderPosters(posters) {
    const grid = document.querySelector('[data-content-posters]');
    if (!grid || !Array.isArray(posters) || !posters.length) return;
    grid.textContent = '';
    posters.forEach((poster) => {
      const title = poster.title || poster.file;
      grid.appendChild(el('a', { class: 'poster', href: poster.file, target: '_blank', rel: 'noopener' }, [
        el('img', { src: poster.file, alt: `${title} poster`, loading: 'lazy', width: '1000', height: '1414' }),
        el('span', { class: 'strip' }, [
          el('span', { class: 'strip-row' }, [
            el('span', { text: poster.venue || 'Poster' }),
            el('span', { text: 'Poster' })
          ]),
          el('span', { class: 'strip-title', text: title })
        ])
      ]));
    });
  }

  function row(href, label, value) {
    const link = el('a', { href }, [el('span', { text: label })]);
    if (value) link.appendChild(el('span', { class: 'dir-value', text: value }));
    return link;
  }

  function renderModels(items) {
    const box = document.querySelector('[data-content="aimodels"]');
    if (!box || !Array.isArray(items) || !items.length) return;
    box.textContent = '';
    items.forEach((item) => box.appendChild(row(item.href, item.label, item.href.split('/').pop())));
  }

  // "13_BEBINCA" -> "Bebinca", with its season year as the value.
  function renderEnsemble(years) {
    const box = document.querySelector('[data-content="ensemble"]');
    if (!box || !Array.isArray(years) || !years.length) return;
    box.textContent = '';
    years.slice().reverse().forEach((entry) => {
      (entry.items || []).forEach((item) => {
        const rest = String(item.name).split('_').slice(1);
        const name = rest.join(' ').toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()) || item.name;
        box.appendChild(row(item.href, name, entry.year));
      });
    });
  }

  function renderTools(groups) {
    const box = document.querySelector('[data-content="tools"]');
    if (!box || !Array.isArray(groups) || !groups.length) return;
    box.textContent = '';
    groups.forEach((group) => {
      (group.items || []).forEach((item) => box.appendChild(row(item.href, item.label, group.group)));
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const manifest = await loadManifest();
    if (!manifest) return;
    renderPosters(manifest.posters);
    if (manifest.research) {
      renderModels(manifest.research.aimodels);
      renderEnsemble(manifest.research.ensemble);
      renderTools(manifest.research.tools);
    }
  });
}());
