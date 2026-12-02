# ארכיטקטורה — SOICAD

## עקרון Local-First

הלוגיקה הכבדה (פרסור DXF, חישובים, QA) רצה **על מחשב המשתמש** דרך הדפדפן.
השרת = סנכרון נתונים + AI בלבד.

```
Browser
├── Canvas/WebGL — ציור
├── ezdxf → WebAssembly — פרסור DXF מקומי
├── QA Engine (WASM) — בדיקות ללא שרת
├── IndexedDB (Dexie) — אחסון מקומי
└── Service Worker — offline support

     ↕ sync / API calls

GCP (mapi-ceo, me-west1)
├── Cloud Run — FastAPI
│   ├── /api/convert — DWG→DXF (ODA)
│   ├── /api/qa — QA server-side (גדול מ-50MB)
│   ├── /api/cadastre — proxy ל-DB מפ"י
│   └── /api/agent — Claude API proxy
├── Cloud Storage — קבצים, תבניות
└── PostgreSQL + PostGIS — עבודות + תיאום מודדים
```

## AI Agent — מצבי אוטומציה

```
Autopilot ──→ Co-pilot ──→ ידני
  (הכל אוטומטי)  (אישור כל צעד)  (עזרה לפי דרישה)
```

המשתמש בוחר מצב בכל עת. ברירת מחדל: **Co-pilot**.

## תהליך עבודה טיפוסי

```
פתיחת DWG
    ↓ [אוטומטי] ODA המרה
    ↓ [אוטומטי] זיהוי סוג מפה
    ↓ [אוטומטי] בחירת תבנית (SR01/D08/D18/...)
    ↓ [אוטומטי] ייבוא DB קדסטרלי → שכבות
    ↓ [Co-pilot: הצג QA] / [Autopilot: תקן]
    ↓ מילוי FORM_5/7 מנתוני DB
    ↓ ייצוא DXF/DWG + הגשה
```

## מבנה נתונים — IndexedDB

```typescript
// Dexie schema
db.version(1).stores({
  drawings:  "++id, name, type, modified, synced",
  layers:    "++id, drawingId, name, visible, locked",
  entities:  "++id, drawingId, layer, type, handle",
  templates: "name, type, dxfData",
  qa_reports:"++id, drawingId, timestamp, hasErrors",
  sync_queue:"++id, action, payload, retries",
})
```

## תבניות מפות

תבניות DWG מ-`packages/editor/public/templates/` נטענות offline.
כל תבנית: מסגרת + שכבות + blocks רלוונטיים לסוג המפה.
