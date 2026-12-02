# SOICAD — פלטפורמת מיפוי קדסטרלי קוד-פתוח

<div dir="rtl">

**מרכז המיפוי לישראל (מפ"י) · Survey of Israel**

פלטפורמת web לעריכת מפות קדסטרליות, בקרת איכות אוטומטית, וסיוע AI — ללא רישוי AutoCAD, זמינה מכל מקום, עובדת גם ללא אינטרנט.

</div>

---

## What is SOICAD?

SOICAD is an open-source, browser-based cadastral CAD platform built for Survey of Israel (מפ"י) and licensed surveyors. It replaces expensive AutoCAD licenses with a modern web application that:

- **Opens and edits** DWG/DXF files (via ODA File Converter + ezdxf)
- **Validates** drawings automatically against Israel's National Mapping Specification v2.1 (314 standard layers, 568 blocks)
- **Assists** surveyors with an embedded AI agent (Claude) that knows the spec
- **Connects** directly to the national cadastral database (gush/helka/owners)
- **Coordinates** between surveyors — who is working where, real-time
- **Works offline** — PWA with local sync, deploys on SOI's existing GCP infrastructure

## Architecture

```
Browser (Local-First)
├── Canvas editor — DXF/DWG rendering & editing
├── WebAssembly — ezdxf compiled, runs locally
├── QA Engine — 314-layer validation, topology checks
├── IndexedDB — offline storage & sync
│
↕ sync when connected
│
GCP (mapi-ceo project)
├── FastAPI backend — DWG conversion, QA API
├── Claude API — AI agent
├── PostgreSQL + PostGIS — cadastral DB
└── Cloud Run + Cloud Storage
```

## Repository Structure

```
soicad/
├── packages/
│   ├── qa-engine/        # Python QA engine (ezdxf-based)
│   ├── editor/           # React web editor (Canvas/WebGL)
│   └── ai-agent/         # Claude-powered cadastral assistant
├── docs/                 # Architecture, spec references, decisions
├── specs/                # National Mapping Spec layer definitions
└── .github/              # CI/CD, issue templates
```

## Quick Start

```bash
# QA Engine (Python)
cd packages/qa-engine
pip install -e ".[dev]"
soicad-qa check path/to/drawing.dxf

# Editor (Node)
cd packages/editor
npm install && npm run dev
```

## Standards

- **National Mapping Specification v2.1** — 314 layers, 568 DWG blocks
- **חני"ת v1.4** — cadastral data standard
- **Israel Grid (ITM)** — coordinate system
- **DWG/DXF** — via ODA File Converter + ezdxf 1.4.5

## Contributing

This project is developed by Survey of Israel staff and Claude (Anthropic).  
Issues, PRs and discussions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Apache 2.0 — see [LICENSE](LICENSE)

---

<div dir="rtl">

## תיעוד בעברית

### מה זה SOICAD?
כלי web לעריכת מפות קדסטרליות — מחליף את AutoCAD עבור עובדי מפ"י ומודדים מורשים. פועל מהדפדפן ללא התקנה, עובד אופליין, ומוטמע על תשתית GCP הקיימת של מפ"י.

### שלבי הפרויקט
1. **שלב א' (POC)** — עורך DXF/DWG מלא + מנוע QA + סוכן AI · 4 חודשים
2. **שלב ב'** — חיבור DB קדסטרלי + כלי חישוב מתקדמים · חודשים 5–10
3. **שלב ג'** — פלטפורמה לאומית למודדים מורשים + מפת תיאום · חודשים 11–18

### קישורים
- [מפרט מיפוי לאומי v2.1](docs/national-mapping-spec.md)
- [ארכיטקטורה](docs/architecture.md)
- [מדריך למפתח](docs/dev-guide.md)

</div>
