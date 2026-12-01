#!/usr/bin/env python3
"""블로그(github.io)용 realtime 대표 자료 생성기.

ish.typhoon.kr 의 realtime manifest를 읽어 태풍마다 대표 run 하나를 골라
track / mslp / mws PNG 3장만 data/realtime/<year>/<storm>/ 에 내려받고,
블로그용 realtime-manifest.json (전체 + 연도별)을 다시 쓴다.

대표 run 기본값: track·mslp·mws가 모두 있는 run 중 가장 이른 run (first run).
다른 run을 쓰고 싶으면 data/realtime/picks.json 에 지정한다.
    { "2026-cempaka": "20261109T12", "2025-ragasa": "20250921T00" }

사용법 (저장소 루트에서):
    python tools/build-blog-realtime.py
"""
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

SOURCE = 'https://ish.typhoon.kr/AI-MODELS/realtime/'
TYPES = ['track', 'mslp', 'mws']
EMAIL = 'dlatjgus0612@gmail.com'   # 블로그 연락처 (원본 manifest의 메일을 덮어쓴다)

ROOT = Path(__file__).resolve().parent.parent
REALTIME = ROOT / 'AI-MODELS' / 'realtime'
DATA = ROOT / 'data' / 'realtime'


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'blog-realtime-builder'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def all_runs(storm):
    return [run for date in storm.get('dates', []) for run in date.get('runs', [])]


def pick_run(storm, wanted):
    runs = sorted(all_runs(storm), key=lambda run: run['timestamp'])
    if wanted:
        for run in runs:
            if run['timestamp'] == wanted:
                return run
        print(f"  ! picks.json의 {wanted} run이 없어 기본값을 씁니다: {storm['name']}")
    complete = [run for run in runs if all(t in run['files'] for t in TYPES)]
    pool = complete or runs
    return pool[0] if pool else None


def trim(storm, run, prefix, folder):
    """storm을 대표 run 하나만 남긴 사본으로 만든다. prefix는 manifest 위치 → 저장소 루트."""
    result = {key: value for key, value in storm.items() if key != 'dates'}
    if run is None:
        result.update(latestRun=None, totalFiles=0, dates=[])
        return result
    files = {}
    for kind in TYPES:
        source = run['files'].get(kind)
        if source:
            files[kind] = {
                'type': kind,
                'fileName': source['fileName'],
                'path': f"{prefix}data/realtime/{folder}/{source['fileName']}",
            }
    date = next(d for d in storm['dates'] if any(r['timestamp'] == run['timestamp'] for r in d['runs']))
    result.update(
        latestRun=run['timestamp'],
        totalFiles=len(files),
        dates=[{**{k: v for k, v in date.items() if k != 'runs'},
                'runs': [{'timestamp': run['timestamp'], 'hour': run['hour'], 'files': files}]}],
    )
    return result


def main():
    picks_file = DATA / 'picks.json'
    picks = json.loads(picks_file.read_text(encoding='utf-8')) if picks_file.exists() else {}
    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

    root_manifest = json.loads(fetch(SOURCE + 'realtime-manifest.json'))
    chosen = {}          # root slug -> (run timestamp or None, folder)
    downloaded = skipped = 0

    root_storms = []
    for storm in root_manifest['storms']:
        run = pick_run(storm, picks.get(storm['slug']))
        folder = f"{storm['year']}/{Path(storm['page']).stem}"
        chosen[storm['slug']] = (run['timestamp'] if run else None, folder)
        if run:
            target_dir = DATA / folder
            target_dir.mkdir(parents=True, exist_ok=True)
            keep = set()
            for kind in TYPES:
                source = run['files'].get(kind)
                if not source:
                    continue
                keep.add(source['fileName'])
                target = target_dir / source['fileName']
                if target.exists():
                    skipped += 1
                    continue
                target.write_bytes(fetch(SOURCE + source['path']))
                downloaded += 1
            for stale in target_dir.glob('*.png'):   # 대표 run이 바뀌면 이전 그림 정리
                if stale.name not in keep:
                    stale.unlink()
            print(f"  {storm['slug']:<22} {run['timestamp']}")
        root_storms.append(trim(storm, run, '../../', folder))

    root_manifest.setdefault('contact', {})['email'] = EMAIL
    root_manifest.update(generatedAt=now, dataTypes=TYPES, storms=root_storms)
    (REALTIME / 'realtime-manifest.json').write_text(
        json.dumps(root_manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    for year in root_manifest['years']:
        manifest = json.loads(fetch(f'{SOURCE}{year}/realtime-manifest.json'))
        storms = []
        for storm in manifest['storms']:
            timestamp, folder = chosen.get(f"{year}-{storm['slug']}", (None, None))
            run = next((r for r in all_runs(storm) if r['timestamp'] == timestamp), None)
            storms.append(trim(storm, run, '../../../', folder))
        manifest.setdefault('contact', {})['email'] = EMAIL
        manifest.update(generatedAt=now, dataTypes=TYPES, storms=storms)
        (REALTIME / year / 'realtime-manifest.json').write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    with_runs = sum(1 for timestamp, _ in chosen.values() if timestamp)
    print(f'storms {len(chosen)} (자료 있음 {with_runs}) · 내려받음 {downloaded} · 이미 있음 {skipped}')


if __name__ == '__main__':
    sys.exit(main())
