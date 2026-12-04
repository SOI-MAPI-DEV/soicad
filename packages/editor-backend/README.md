# SOICAD Editor Backend

שירות FastAPI קל שנותן לעורך שני דברים שהדפדפן לא יכול לבצע לבד:

- **`POST /api/convert`** — המרת DWG → DXF דרך ODA File Converter (DWG פורמט קנייני; ezdxf/WASM לא קורא אותו ישירות).
- **`POST /api/agent`** — proxy ל-Claude API עבור עוזר ה-AI, עם המודל שנבחר ב-backoffice (ברירת מחדל: Sonnet 5.5).

כל השאר (פרסור DXF, רינדור) רץ בדפדפן ב-WASM.

## הרצה מקומית

```bash
cd packages/editor-backend
pip install -r requirements.txt
export ANTHROPIC_API_KEY=...            # ל-/api/agent
export ODA_CONVERTER_PATH=".../ODAFileConverter.exe"   # ל-/api/convert
uvicorn main:app --port 8080 --reload
```

ה-Vite dev server מפנה `/api/*` ל-`http://localhost:8080` אוטומטית.

## deploy ל-GCP (mapi-soicad)

```bash
gcloud run deploy soicad-editor-backend \
  --source . \
  --project mapi-soicad \
  --region me-west1 \
  --set-env-vars ANTHROPIC_API_KEY=...
```

> הערה: להמרת DWG יש להתקין את ODA File Converter לתוך ה-image (ראה `Dockerfile`).
> ללא התקנה, `/api/convert` מחזיר 503 ו-`/api/agent` ממשיך לעבוד.
