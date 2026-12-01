# 자료 추가 가이드 (CONTENT-GUIDE)

이 사이트는 **정적 사이트**이지만, 폴더에 자료를 규칙대로 넣고 스캐너를 한 번 돌리면
메인 페이지·상세 페이지가 **자동으로 갱신**됩니다. HTML을 직접 손댈 필요가 없습니다.

## 자료를 추가한 뒤 항상 실행할 명령

```bash
cd /Users/ish/Code/ish
node tools/generate-realtime-manifest.mjs            # 매니페스트 갱신
# 새 태풍(새 상세 페이지)이 생긴 경우에만:
node tools/generate-realtime-manifest.mjs --write-pages=all
```

이 명령이 두 개의 매니페스트를 다시 만듭니다.
- `AI-MODELS/realtime/realtime-manifest.json` — 실시간 태풍 자료
- `data/content-manifest.json` — 포스터 / 연구링크 / Ensemble / Tools

> 동작 원리: 스캐너가 폴더를 훑어 JSON(매니페스트)을 만들고, 페이지가 그 JSON을 `fetch`해서 렌더링합니다.
> 정적 호스팅엔 "폴더 목록 보기" 기능이 없기 때문에 이 한 단계가 필요합니다.

---

## 1. 포스터 추가

포스터는 **제목·설명·학회를 따로 적는 편집 파일**이 있습니다 → `posters/posters.json` (권장).
파일명이 자유로워지고, 긴 설명도 편하게 쓸 수 있습니다.

### 방법 A — 편집 파일 `posters/posters.json` (권장)

1. 이미지를 `posters/` 에 넣습니다 (파일명 자유, 예: `poster4.png`).
2. `posters/posters.json` 의 `posters` 배열에 항목을 추가합니다:

```json
{
  "posters": [
    {
      "file": "poster4.png",
      "order": 4,
      "venue": "AGU 2026",
      "title": "New Typhoon Study",
      "description": "여기에 카드에 보일 설명을 길게 써도 됩니다. 쉼표, 마침표 다 OK."
    }
  ]
}
```

| 필드 | 의미 | 필수 |
|---|---|---|
| `file` | `posters/` 안 이미지 파일명 | ✅ |
| `title` | 카드 제목 | 권장 |
| `venue` | 카드 버튼 텍스트(학회 등) | 선택 |
| `description` | 카드 설명 문단 | 선택 |
| `order` | 정렬 순서(작을수록 먼저) | 선택 |

- JSON 안에서는 따옴표만 잘 닫으면 한글·공백·마침표·쉼표 전부 자유롭게 씁니다.
- `posters.json` 에 적힌 이미지가 실제로 없으면 그 항목은 건너뜁니다(안전).

### 방법 B — 파일명 규칙 (빠른 드롭, JSON 편집 없이)

`posters.json` 에 없는 이미지는 파일명으로 자동 인식됩니다.
**규칙:** `순서__학회__제목__설명.png` (구분자 `__`, 칸 안의 `-`는 공백, 설명은 선택)

| 파일명 | 결과 |
|---|---|
| `4__AGU-2026__New-Typhoon-Study.png` | 제목·버튼만, 설명 없음 |
| `5__KMS-2026__Track-Bias__Seasonal-bias-over-WP.png` | 제목·버튼 + 설명 |

> 우선순위: `posters.json` 항목 > 파일명 규칙. 같은 이미지가 양쪽에 있으면 JSON 이 이깁니다.
> 기존 `poster1~3.png` 는 이미 `posters.json` 에 등록되어 있습니다.

---

## 2. 실시간 태풍 자료 추가

**위치:** `AI-MODELS/realtime/{YYYY}/{MM}/{DD}/`
**파일명 규칙:** `multi_{type}_{name}_{YYYYMMDD}T{HH}.png`

- `type` = `track` · `mslp` · `mws` · `mslp_error` · `mws_error`
- `name` = 태풍 이름(대소문자 무관). 예: `WUTIP`, `fengshen`
- 예: `AI-MODELS/realtime/2025/10/21/multi_track_fengshen_20251021T06.png`

새 태풍이면 `--write-pages=all` 로 상세 페이지(`AI-MODELS/realtime/<태풍>.html`)도 자동 생성됩니다.
메인 페이지 상단 슬라이더와 상세 페이지가 모두 자동 반영됩니다.

> 노출 범위는 "폴더에 있는 전부"로 설정되어 있습니다(WP·EP·숫자명 포함).
> 잘린 이름 등을 숨기거나 라벨을 고치려면 `AI-MODELS/realtime/realtime-meta.json` 을 편집하세요.

---

## 3. AI-MODELS 연구 링크 추가

**편집 파일:** `AI-MODELS/models.json` (벤더 라벨 등 직접 작성)
**자동:** `AI-MODELS/` 아래 새 폴더는 폴더명으로 자동 추가 (`css`, `realtime` 제외)

- 라벨을 붙이고 싶으면 `models.json` 의 `models` 배열에 `{ "label": "Microsoft Aurora", "href": "AI-MODELS/Aurora" }` 추가.
- `models.json` 에 없는 폴더(예: `AI-MODELS/NewModel`)는 "NewModel" 로 자동 노출.
- 우선순위: `models.json` > 폴더 자동.

---

## 4. Ensemble 자료 추가

**편집 파일:** `Ensemble/ensemble.json` (표시명 직접 작성)
**자동:** `Ensemble/{연도}/{태풍}/` 폴더는 자동 추가

- 표시명을 정하려면 `ensemble.json` 의 `years` 에 `{ "name": "13_BEBINCA", "href": "Ensemble/2024/BEBINCA" }` 추가.
- `ensemble.json` 에 없는 `Ensemble/2025/RAGASA` 같은 폴더는 "RAGASA" 로 자동 노출.
- 하위 폴더가 없는 빈 연도는 표시되지 않습니다. 이 컴퓨터에 없는 과거 연도도 `ensemble.json` 에 적혀 있어 유지됩니다.

---

## 5. Tools (Web) 추가

**편집 파일:** `Web/tools.json` (그룹·라벨 직접 작성)
**자동:** `Web/` 아래 새 폴더는 **ETC 그룹**에 자동 추가

- 그룹을 정하려면 `tools.json` 의 `groups` 에 `{ "label": "Front", "href": "Web/Front" }` 형태로 추가. 그룹 키(`Web`, `ETC`, …)가 소제목이 됩니다.
- `tools.json` 에 없는 `Web/NewTool` 은 ETC 그룹에 자동 노출.

---

## 설계 메모 (안전장치)

- **additive(병합):** 스캐너 안의 큐레이션 목록(seed) + 디스크 스캔을 **합칩니다.**
  → 드롭인하면 추가되지만 **기존 항목은 사라지지 않습니다.**
- **폴백:** 매니페스트를 못 읽으면(예: 파일을 `file://` 로 직접 열 때) HTML 의 기존 내용이 그대로 보입니다.
  실제 동작은 웹서버(HTTP)에서 확인하세요: `python3 -m http.server 8000` → `http://localhost:8000`
- **독립성:** 포스터/연구 자료 생성은 실시간 태풍 매니페스트와 분리되어 있어, 한쪽이 실패해도 다른 쪽엔 영향이 없습니다.
- **연락처:** GitHub(`https://github.com/dlatjgus0612`), Email(`dlatjgus0612@gmail.com`) — 헤더/푸터에 노출.

## 관련 파일

| 파일 | 역할 |
|---|---|
| `tools/generate-realtime-manifest.mjs` | 폴더 스캔 → 매니페스트 2종 생성(+ 상세 페이지 생성) |
| `AI-MODELS/css/realtime-home.js` | 메인 상단 실시간 슬라이더 렌더 |
| `AI-MODELS/css/typhoon-loader.js` | 태풍 상세 페이지 렌더 |
| `assets/js/content-home.js` | 메인의 Posters / Research Fields 렌더 |
| `data/content-manifest.json` | 포스터·연구·Ensemble·Tools 매니페스트(생성물) |
| `AI-MODELS/realtime/realtime-manifest.json` | 실시간 태풍 매니페스트(생성물) |
