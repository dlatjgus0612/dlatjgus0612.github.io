#!/usr/bin/env python3
"""Organize yearly realtime pages and sync named KMA storm plots."""

from __future__ import annotations

import copy
import datetime as dt
import json
import re
import shutil
from collections import defaultdict
from pathlib import Path


BASE = Path("/home/sjpark/ish/AI-MODELS")
REALTIME = BASE / "realtime"
PLOT_ROOT = Path("/home/sjpark/mnt/storm/ai_models/ecmwf-open-data")
KMA_ROOT = Path("/home/sjpark/mnt/storm/ai_models/datatrack/KMA/FCT")
YEARS = ("2025", "2026")
DATA_TYPES = ("track", "mslp", "mws", "track_time")
PLOT_RE = re.compile(
    r"multi_(track|mslp|mws)_(.+)_(\d{8}T\d{2})(_time)?\.png$",
    re.IGNORECASE,
)
KMA_RE = re.compile(r"FCT_(.+)_(\d{8}T\d{2}K)\.csv$")


def slugify(value: str) -> str:
    value = value.lower().strip().replace("_", "-").replace(" ", "-")
    return re.sub(r"[^a-z0-9-]", "", value)


def iso_from_run(value: str) -> str:
    parsed = dt.datetime.strptime(value, "%Y%m%dT%H")
    return parsed.strftime("%Y-%m-%dT%H:00Z")


def iso_from_kma(value: str) -> str:
    parsed = dt.datetime.strptime(value, "%Y%m%dT%HK")
    return parsed.strftime("%Y-%m-%dT%H:00+09:00")


def load_named_storms(year: str) -> list[dict]:
    storms = []
    for path in (KMA_ROOT / year).glob("FCT_*_*.csv"):
        match = KMA_RE.fullmatch(path.name)
        if not match:
            continue
        name, timestamp = match.groups()
        storms.append({"name": name, "timestamp": timestamp, "slug": slugify(name)})
    storms.sort(key=lambda item: (item["timestamp"], item["name"].lower()))
    for number, storm in enumerate(storms, start=1):
        storm["code"] = f"{number:02d}_{storm['name'].upper()}"
        storm["displayName"] = " ".join(
            part.capitalize() for part in storm["name"].split("-")
        )

    if year == "2025":
        previous_meta = (
            REALTIME
            / "2025"
            / ".legacy-unnamed-pages"
            / "full-2025-realtime-meta.json"
        )
        if previous_meta.exists():
            previous = json.loads(previous_meta.read_text()).get("storms", {})
            for storm in storms:
                old = previous.get(storm["slug"], {})
                storm["code"] = old.get("code") or storm["code"]
                storm["displayName"] = old.get("displayName") or storm["displayName"]
            storms.sort(key=lambda item: int(item["code"].split("_", 1)[0]))
    return storms


def organize_legacy_root_pages(named_2025: list[dict]) -> None:
    named_slugs = {item["slug"] for item in named_2025}
    legacy = REALTIME / "2025" / ".legacy-unnamed-pages"
    for path in sorted(REALTIME.glob("*.html")):
        if path.stem in named_slugs:
            destination = REALTIME / "2025" / path.name
        else:
            legacy.mkdir(parents=True, exist_ok=True)
            destination = legacy / path.name
        if destination.exists():
            path.unlink()
        else:
            shutil.move(path, destination)

    legacy.mkdir(parents=True, exist_ok=True)
    for name in ("realtime-manifest.json", "realtime-meta.json"):
        source = REALTIME / name
        backup = legacy / f"full-2025-{name}"
        if source.exists() and not backup.exists():
            shutil.copy2(source, backup)


def sync_plots(year: str, named: list[dict]) -> tuple[int, int]:
    allowed = {item["slug"] for item in named}
    copied = 0
    matched = 0
    for source in (PLOT_ROOT / year).glob("*/*/plot/multi_*.png"):
        match = PLOT_RE.fullmatch(source.name)
        if not match or slugify(match.group(2)) not in allowed:
            continue
        matched += 1
        timestamp = match.group(3)
        destination = REALTIME / year / timestamp[4:6] / timestamp[6:8] / source.name
        destination.parent.mkdir(parents=True, exist_ok=True)
        if (
            not destination.exists()
            or destination.stat().st_size != source.stat().st_size
            or destination.stat().st_mtime_ns != source.stat().st_mtime_ns
        ):
            shutil.copy2(source, destination)
            copied += 1
    return matched, copied


def scan_storm_files(year: str, named: list[dict]) -> dict[str, dict[str, dict[str, Path]]]:
    allowed = {item["slug"] for item in named}
    files: dict[str, dict[str, dict[str, Path]]] = defaultdict(lambda: defaultdict(dict))
    for path in (REALTIME / year).glob("*/*/multi_*.png"):
        match = PLOT_RE.fullmatch(path.name)
        if not match:
            continue
        data_type, storm_name, timestamp, suffix = match.groups()
        slug = slugify(storm_name)
        if slug in allowed:
            files[slug][timestamp][data_type.lower() + (suffix or "")] = path
    return files


def build_year_manifest(year: str, named: list[dict], generated_at: str) -> dict:
    inventory = scan_storm_files(year, named)
    storms = []
    for item in reversed(named):
        slug = item["slug"]
        timestamps = inventory.get(slug, {})
        dates = []
        by_date: dict[str, list[str]] = defaultdict(list)
        for timestamp in timestamps:
            by_date[timestamp[:8]].append(timestamp)

        for date_value in sorted(by_date, reverse=True):
            runs = []
            for timestamp in sorted(by_date[date_value], reverse=True):
                run_files = {}
                for data_type in DATA_TYPES:
                    path = timestamps[timestamp].get(data_type)
                    if not path:
                        continue
                    relative = path.relative_to(REALTIME / year).as_posix()
                    run_files[data_type] = {
                        "type": data_type,
                        "fileName": path.name,
                        "path": relative,
                    }
                runs.append(
                    {
                        "timestamp": timestamp,
                        "hour": timestamp[-2:],
                        "files": run_files,
                    }
                )
            dates.append(
                {
                    "date": f"{date_value[:4]}-{date_value[4:6]}-{date_value[6:8]}",
                    "year": date_value[:4],
                    "month": date_value[4:6],
                    "day": date_value[6:8],
                    "runs": runs,
                }
            )

        latest_run = max(timestamps, default=None)
        total_files = sum(len(run_files) for run_files in timestamps.values())
        storms.append(
            {
                "slug": slug,
                "year": year,
                "name": item["name"].upper(),
                "displayName": item["displayName"],
                "code": item["code"],
                "updateDate": iso_from_run(latest_run) if latest_run else iso_from_kma(item["timestamp"]),
                "page": f"{slug}.html",
                "latestRun": latest_run,
                "totalFiles": total_files,
                "dates": dates,
            }
        )

    storms_with_runs = [storm for storm in storms if storm["latestRun"]]
    active = max(storms_with_runs, key=lambda storm: storm["latestRun"])["slug"] if storms_with_runs else storms[-1]["slug"]
    return {
        "generatedAt": generated_at,
        "schemaVersion": 1,
        "year": year,
        "root": f"AI-MODELS/realtime/{year}",
        "dataTypes": list(DATA_TYPES),
        "contact": {
            "github": "https://github.com/dlatjgus0612",
            "email": "dlatjgus0612@gmail.com",
        },
        "activeSlug": active,
        "storms": storms,
    }


def root_storm(storm: dict, year: str) -> dict:
    result = copy.deepcopy(storm)
    result["slug"] = f"{year}-{storm['slug']}"
    result["page"] = f"{year}/{storm['page']}"
    for date in result["dates"]:
        for run in date["runs"]:
            for file_info in run["files"].values():
                file_info["path"] = f"{year}/{file_info['path']}"
    return result


def build_root_manifest(manifests: dict[str, dict], generated_at: str) -> dict:
    storms = []
    for year in sorted(manifests, reverse=True):
        storms.extend(root_storm(storm, year) for storm in manifests[year]["storms"])
    current_year = max(manifests)
    return {
        "generatedAt": generated_at,
        "schemaVersion": 1,
        "root": "AI-MODELS/realtime",
        "dataTypes": list(DATA_TYPES),
        "years": sorted(manifests, reverse=True),
        "contact": manifests[current_year]["contact"],
        "activeSlug": f"{current_year}-{manifests[current_year]['activeSlug']}",
        "storms": storms,
    }


def build_meta(manifest: dict) -> dict:
    return {
        "contact": manifest["contact"],
        "activeSlug": manifest["activeSlug"],
        "storms": {
            storm["slug"]: {
                key: storm[key]
                for key in ("name", "displayName", "code", "updateDate", "page", "year")
                if key in storm
            }
            for storm in manifest["storms"]
        },
    }


def write_json(path: Path, value: dict) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(path)


def write_pages(year: str, manifest: dict) -> None:
    template = (BASE / "css" / "typhoon-template.html").read_text()
    template = template.replace("../css/", "../../css/")
    template = template.replace('href="../../#', 'href="../../../#')
    for storm in manifest["storms"]:
        (REALTIME / year / storm["page"]).write_text(template)


def main() -> None:
    named_by_year = {year: load_named_storms(year) for year in YEARS}
    if any(not storms for storms in named_by_year.values()):
        raise RuntimeError("KMA named-storm list is empty")

    organize_legacy_root_pages(named_by_year["2025"])
    sync_results = {year: sync_plots(year, named_by_year[year]) for year in YEARS}
    generated_at = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    manifests = {
        year: build_year_manifest(year, named_by_year[year], generated_at)
        for year in YEARS
    }

    for year, manifest in manifests.items():
        write_json(REALTIME / year / "realtime-manifest.json", manifest)
        write_json(REALTIME / year / "realtime-meta.json", build_meta(manifest))
        write_pages(year, manifest)

    root_manifest = build_root_manifest(manifests, generated_at)
    write_json(REALTIME / "realtime-manifest.json", root_manifest)
    write_json(REALTIME / "realtime-meta.json", build_meta(root_manifest))

    for year in YEARS:
        manifest = manifests[year]
        with_files = sum(1 for storm in manifest["storms"] if storm["totalFiles"])
        total_files = sum(storm["totalFiles"] for storm in manifest["storms"])
        matched, copied = sync_results[year]
        print(
            f"{year}: named={len(manifest['storms'])} with_files={with_files} "
            f"manifest_files={total_files} source_matched={matched} copied={copied} "
            f"active={manifest['activeSlug']}"
        )


if __name__ == "__main__":
    main()
