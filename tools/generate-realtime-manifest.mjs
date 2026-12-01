#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
const REALTIME_DIR = path.join(PROJECT_ROOT, 'AI-MODELS', 'realtime');
const TEMPLATE_PATH = path.join(PROJECT_ROOT, 'AI-MODELS', 'css', 'typhoon-template.html');
const MANIFEST_PATH = path.join(REALTIME_DIR, 'realtime-manifest.json');
const META_PATH = path.join(REALTIME_DIR, 'realtime-meta.json');

const DATA_TYPES = ['track', 'mslp', 'mws', 'mslp_error', 'mws_error'];
const TYPE_MATCH_ORDER = [...DATA_TYPES].sort((a, b) => b.length - a.length);
const CONTACT = {
  github: 'https://github.com/dlatjgus0612',
  email: 'dlatjgus0612@gmail.com'
};

function argValue(name) {
  const args = process.argv.slice(2);
  const direct = args.find((arg) => arg === name);
  const assigned = args.find((arg) => arg.startsWith(`${name}=`));
  if (assigned) return assigned.slice(name.length + 1);
  if (direct) return 'existing';
  return null;
}

const pageMode = argValue('--write-pages');

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath, fallback) {
  if (!(await exists(filePath))) return fallback;
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

async function walkFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function toPosix(filePath) {
  return filePath.split(path.sep).join('/');
}

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function titleCase(value) {
  return value
    .replace(/[_-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function parsePng(relativePath) {
  const parts = relativePath.split('/');
  if (parts.length !== 4) return null;

  const [year, month, day, fileName] = parts;
  const match = fileName.match(/^multi_(.+)_(\d{8})T(\d{2})\.png$/);
  if (!match) return null;

  const [, typedName, ymd, hour] = match;
  const type = TYPE_MATCH_ORDER.find((candidate) => typedName.startsWith(`${candidate}_`));
  if (!type) return null;

  const stormName = typedName.slice(type.length + 1);
  if (`${year}${month}${day}` !== ymd) return null;

  return {
    year,
    month,
    day,
    hour,
    type,
    stormName,
    slug: slugify(stormName),
    timestamp: `${ymd}T${hour}`,
    fileName,
    path: relativePath
  };
}

async function readLegacyPageMeta() {
  const meta = {};
  const entries = await fs.readdir(REALTIME_DIR, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;

    const html = await fs.readFile(path.join(REALTIME_DIR, entry.name), 'utf8');
    const legacyName = html.match(/name:\s*['"]([^'"]+)['"]/);
    const legacyCode = html.match(/code:\s*['"]([^'"]+)['"]/);
    const legacyUpdate = html.match(/updateDate:\s*['"]([^'"]+)['"]/);
    const slug = legacyName ? slugify(legacyName[1]) : slugify(entry.name.replace(/\.html$/, ''));

    if (!slug || !legacyName) continue;

    meta[slug] = {
      name: legacyName[1],
      displayName: titleCase(legacyName[1]),
      code: legacyCode ? legacyCode[1] : '',
      updateDate: legacyUpdate ? legacyUpdate[1] : '',
      page: entry.name
    };
  }

  return meta;
}

function ensureStorm(storms, record, metaBySlug) {
  if (!storms.has(record.slug)) {
    const meta = metaBySlug[record.slug] || {};
    storms.set(record.slug, {
      slug: record.slug,
      name: meta.name || record.stormName,
      displayName: meta.displayName || titleCase(record.stormName),
      code: meta.code || '',
      updateDate: meta.updateDate || '',
      page: meta.page || null,
      datesMap: new Map(),
      totalFiles: 0
    });
  }

  return storms.get(record.slug);
}

function addRecord(storm, record) {
  const dateKey = `${record.year}-${record.month}-${record.day}`;
  if (!storm.datesMap.has(dateKey)) {
    storm.datesMap.set(dateKey, {
      date: dateKey,
      year: record.year,
      month: record.month,
      day: record.day,
      runsMap: new Map()
    });
  }

  const date = storm.datesMap.get(dateKey);
  if (!date.runsMap.has(record.timestamp)) {
    date.runsMap.set(record.timestamp, {
      timestamp: record.timestamp,
      hour: record.hour,
      files: {}
    });
  }

  date.runsMap.get(record.timestamp).files[record.type] = {
    type: record.type,
    fileName: record.fileName,
    path: record.path
  };
  storm.totalFiles += 1;
}

async function buildManifest() {
  const runtimeMeta = await readJson(META_PATH, {});
  const legacyMeta = await readLegacyPageMeta();
  const metaBySlug = {
    ...legacyMeta,
    ...(runtimeMeta.storms || {})
  };

  const storms = new Map();
  const files = await walkFiles(REALTIME_DIR);

  for (const file of files) {
    if (!file.endsWith('.png')) continue;

    const relativePath = toPosix(path.relative(REALTIME_DIR, file));
    const record = parsePng(relativePath);
    if (!record) continue;

    const storm = ensureStorm(storms, record, metaBySlug);
    addRecord(storm, record);
  }

  for (const [slug, meta] of Object.entries(metaBySlug)) {
    if (!storms.has(slug)) {
      storms.set(slug, {
        slug,
        name: meta.name || slug,
        displayName: meta.displayName || titleCase(meta.name || slug),
        code: meta.code || '',
        updateDate: meta.updateDate || '',
        page: meta.page || `${slug}.html`,
        datesMap: new Map(),
        totalFiles: 0
      });
    }
  }

  const normalizedStorms = [];

  for (const storm of storms.values()) {
    const defaultPage = `${storm.slug}.html`;
    const defaultPageExists = await exists(path.join(REALTIME_DIR, defaultPage));
    const shouldHavePage = pageMode === 'all' || defaultPageExists || (storm.page && !storm.page.includes(' '));

    const dates = [...storm.datesMap.values()]
      .map((date) => ({
        date: date.date,
        year: date.year,
        month: date.month,
        day: date.day,
        runs: [...date.runsMap.values()].sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const latestRun = dates[0]?.runs[0]?.timestamp || null;

    normalizedStorms.push({
      slug: storm.slug,
      name: storm.name,
      displayName: storm.displayName,
      code: storm.code,
      updateDate: storm.updateDate,
      page: shouldHavePage ? defaultPage : storm.page,
      latestRun,
      totalFiles: storm.totalFiles,
      dates
    });
  }

  normalizedStorms.sort((a, b) => {
    const codeA = Number((a.code || '').match(/^\d+/)?.[0] || Number.POSITIVE_INFINITY);
    const codeB = Number((b.code || '').match(/^\d+/)?.[0] || Number.POSITIVE_INFINITY);
    if (codeA !== codeB) return codeA - codeB;
    return (b.latestRun || '').localeCompare(a.latestRun || '') || a.displayName.localeCompare(b.displayName);
  });

  const manifest = {
    generatedAt: new Date().toISOString(),
    schemaVersion: 1,
    root: 'AI-MODELS/realtime',
    dataTypes: DATA_TYPES,
    contact: {
      ...CONTACT,
      ...(runtimeMeta.contact || {})
    },
    activeSlug:
      runtimeMeta.activeSlug ||
      normalizedStorms.find((storm) => storm.slug === 'fengshen')?.slug ||
      normalizedStorms.find((storm) => storm.latestRun)?.slug ||
      '',
    storms: normalizedStorms
  };

  return manifest;
}

async function writeMeta(manifest) {
  const storms = {};

  for (const storm of manifest.storms) {
    storms[storm.slug] = {
      name: storm.name,
      displayName: storm.displayName,
      code: storm.code,
      updateDate: storm.updateDate,
      page: storm.page
    };
  }

  await fs.writeFile(
    META_PATH,
    `${JSON.stringify({
      contact: manifest.contact,
      activeSlug: manifest.activeSlug,
      storms
    }, null, 2)}\n`
  );
}

async function writePages(manifest) {
  if (!pageMode) return;

  const template = await fs.readFile(TEMPLATE_PATH, 'utf8');
  let written = 0;

  for (const storm of manifest.storms) {
    const target = path.join(REALTIME_DIR, `${storm.slug}.html`);
    const shouldWrite = pageMode === 'all' || await exists(target);
    if (!shouldWrite) continue;

    await fs.writeFile(target, template);
    written += 1;
  }

  console.log(`Wrote ${written} realtime detail page shell(s).`);
}

const manifest = await buildManifest();
await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
await writeMeta(manifest);
await writePages(manifest);

console.log(`Wrote ${path.relative(PROJECT_ROOT, MANIFEST_PATH)} with ${manifest.storms.length} storm record(s).`);

// ===================== Content manifest (posters / research / tools) =====================
// 드롭인 자동화: 파일/폴더만 넣으면 메인 페이지에 자동 반영.
// 방식 = 큐레이션 seed(기존 항목·라벨 보존) + 디스크 스캔(신규 자동 추가) 병합.
// realtime 매니페스트와 독립 — 실패해도 위 결과에 영향 없음(try/catch).
try {
  const DATA_DIR = path.join(PROJECT_ROOT, 'data');
  const dash = (s) => (s || '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const listDirs = async (dir) => {
    try {
      const e = await fs.readdir(dir, { withFileTypes: true });
      return e.filter((x) => x.isDirectory()).map((x) => x.name);
    } catch { return []; }
  };

  // --- Posters: 편집용 메타파일 posters/posters.json(우선) + 파일명 규칙(보조) ---
  const POSTERS_DIR = path.join(PROJECT_ROOT, 'posters');
  const posterByFile = new Map();
  // 1) posters/posters.json — 사람이 직접 쓰는 곳(제목/설명/학회). 이미지가 실제 존재할 때만 포함.
  let posterMeta = [];
  try {
    const raw = JSON.parse(await fs.readFile(path.join(POSTERS_DIR, 'posters.json'), 'utf8'));
    posterMeta = Array.isArray(raw) ? raw : (raw.posters || []);
  } catch { posterMeta = []; }
  let metaOrder = 0;
  for (const m of posterMeta) {
    if (!m || !m.file) continue;
    const file = m.file.startsWith('posters/') ? m.file : `posters/${m.file}`;
    if (!(await exists(path.join(PROJECT_ROOT, file)))) continue; // 이미지 없으면 건너뜀
    metaOrder += 1;
    posterByFile.set(file, {
      file,
      order: typeof m.order === 'number' ? m.order : metaOrder,
      venue: m.venue || '',
      title: m.title || file.split('/').pop(),
      description: m.description || ''
    });
  }
  // 2) posters/ 안의 이미지 중 메타에 없는 것 = 파일명 규칙 {순서}__{학회}__{제목}[__{설명}].ext 로 자동 인식
  let posterFiles = [];
  try { posterFiles = await fs.readdir(POSTERS_DIR); } catch {}
  for (const name of posterFiles) {
    if (!/\.(png|jpe?g|webp|gif)$/i.test(name)) continue;
    const file = `posters/${name}`;
    if (posterByFile.has(file)) continue;            // posters.json이 이미 다룸
    const base = name.replace(/\.(png|jpe?g|webp|gif)$/i, ''); // 이미지 확장자만 제거(설명 속 마침표 보존)
    const parts = base.split('__');
    let order = 9999, venue = '', title = dash(base), description = '';
    if (parts.length >= 3) {
      const n = parseInt(parts[0], 10);
      if (!Number.isNaN(n)) order = n;
      venue = dash(parts[1]);
      title = dash(parts[2]);
      description = dash(parts.slice(3).join('__'));  // 4번째 칸부터 = 설명(선택)
    }
    posterByFile.set(file, { file, order, venue, title, description });
  }
  const posters = [...posterByFile.values()].sort(
    (a, b) => a.order - b.order || a.title.localeCompare(b.title)
  );

  // 편집용 JSON 설정 읽기(없으면 fallback 기본값 사용)
  const readConfig = async (rel, fallback) => {
    try { return JSON.parse(await fs.readFile(path.join(PROJECT_ROOT, rel), 'utf8')); }
    catch { return fallback; }
  };

  // --- AI-MODELS 연구 링크: AI-MODELS/models.json(편집) + 신규 모델 폴더 자동 추가 ---
  const aimodelsDefault = [
    { label: 'NVIDIA FourCastNet', href: 'AI-MODELS/Fourcastnet' },
    { label: 'FourCastNet-v2', href: 'AI-MODELS/Fourcastnet-v2' },
    { label: 'Huawei Cloud Pangu-Weather', href: 'AI-MODELS/Panguweather' },
    { label: 'Fudan Univ. Fuxi', href: 'AI-MODELS/Fuxi' },
    { label: 'Shanghai Univ. Fengwu', href: 'AI-MODELS/Fengwu' },
    { label: 'Google DeepMind GraphCast', href: 'AI-MODELS/Graphcast' },
    { label: 'Gencast', href: 'AI-MODELS/Gencast' },
    { label: 'Microsoft Aurora', href: 'AI-MODELS/Aurora' }
  ];
  const aimodelsCfg = await readConfig('AI-MODELS/models.json', null);
  const aimodelsSeed = (aimodelsCfg && Array.isArray(aimodelsCfg.models)) ? aimodelsCfg.models : aimodelsDefault;
  const aimodels = aimodelsSeed.filter((x) => x && x.href).map((x) => ({ label: x.label || x.href.split('/').pop(), href: x.href }));
  const aimodelsHrefs = new Set(aimodels.map((x) => x.href.toLowerCase()));
  const EXCLUDE_AIMODELS = new Set(['css', 'realtime']);
  for (const d of await listDirs(path.join(PROJECT_ROOT, 'AI-MODELS'))) {
    if (EXCLUDE_AIMODELS.has(d)) continue;
    const href = `AI-MODELS/${d}`;
    if (!aimodelsHrefs.has(href.toLowerCase())) aimodels.push({ label: d, href });
  }

  // --- Ensemble: Ensemble/ensemble.json(편집) + 폴더 구조 Ensemble/{YEAR}/{NAME} 자동 병합 ---
  const ensembleDefault = {
    '2020': [{ name: '09_MAYSAK', href: 'Ensemble/2020/MAYSAK' }, { name: '10_HAISHEN', href: 'Ensemble/2020/HAISHEN' }],
    '2022': [{ name: '11_HINNAMNOR', href: 'Ensemble/2022/HINNAMNOR' }],
    '2023': [{ name: '06_KHANUN', href: 'Ensemble/2023/KHANUN' }],
    '2024': [{ name: '10_SHANSHAN', href: 'Ensemble/2024/SHANSHAN' }, { name: '13_BEBINCA', href: 'Ensemble/2024/BEBINCA' }]
  };
  const ensembleCfg = await readConfig('Ensemble/ensemble.json', null);
  const ensembleSeed = (ensembleCfg && ensembleCfg.years && typeof ensembleCfg.years === 'object') ? ensembleCfg.years : ensembleDefault;
  const ensembleMap = {};
  for (const [year, items] of Object.entries(ensembleSeed)) {
    const valid = (Array.isArray(items) ? items : []).filter((it) => it && it.href);
    ensembleMap[year] = new Map(valid.map((it) => [it.href.toLowerCase(), { name: it.name || it.href.split('/').pop(), href: it.href }]));
  }
  const ENSEMBLE_DIR = path.join(PROJECT_ROOT, 'Ensemble');
  for (const year of await listDirs(ENSEMBLE_DIR)) {
    if (!/^\d{4}$/.test(year)) continue;
    ensembleMap[year] ||= new Map();
    for (const nm of await listDirs(path.join(ENSEMBLE_DIR, year))) {
      const href = `Ensemble/${year}/${nm}`;
      if (!ensembleMap[year].has(href.toLowerCase())) {
        ensembleMap[year].set(href.toLowerCase(), { name: nm, href });
      }
    }
  }
  const ensemble = Object.keys(ensembleMap).sort()
    .map((year) => ({ year, items: [...ensembleMap[year].values()] }))
    .filter((entry) => entry.items.length > 0);

  // --- Tools (Web/): Web/tools.json(편집) + 신규 폴더 자동(ETC) ---
  const toolsDefault = {
    Web: [{ label: 'Front', href: 'Web/Front' }, { label: 'Back', href: 'Web/Back' }],
    ETC: [{ label: 'Analysis', href: 'Web/Analysis' }, { label: 'Tools', href: 'Web/Tools' }, { label: 'Docs', href: 'Web/Docs' }, { label: 'Theory', href: 'Web/Theory' }]
  };
  const toolsCfg = await readConfig('Web/tools.json', null);
  const toolsSeed = (toolsCfg && toolsCfg.groups && typeof toolsCfg.groups === 'object') ? toolsCfg.groups : toolsDefault;
  const knownTool = new Set(
    Object.values(toolsSeed).flat().filter((x) => x && x.href).map((x) => x.href.toLowerCase())
  );
  for (const d of await listDirs(path.join(PROJECT_ROOT, 'Web'))) {
    const href = `Web/${d}`;
    if (!knownTool.has(href.toLowerCase())) (toolsSeed.ETC ||= []).push({ label: d, href });
  }
  const tools = Object.entries(toolsSeed)
    .map(([group, items]) => ({
      group,
      items: (Array.isArray(items) ? items : []).filter((x) => x && x.href)
        .map((x) => ({ label: x.label || x.href.split('/').pop(), href: x.href }))
    }))
    .filter((g) => g.items.length > 0);

  const contentManifest = {
    generatedAt: new Date().toISOString(),
    schemaVersion: 1,
    contact: CONTACT,
    posters,
    research: { aimodels, ensemble, tools }
  };
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    path.join(DATA_DIR, 'content-manifest.json'),
    `${JSON.stringify(contentManifest, null, 2)}\n`
  );
  console.log(`Wrote data/content-manifest.json (posters: ${posters.length}, models: ${aimodels.length}, ensemble years: ${ensemble.length}, tool groups: ${tools.length})`);
} catch (err) {
  console.error('content-manifest step failed (realtime manifest unaffected):', err.message);
}
