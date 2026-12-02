# מדריך למפתח — SOICAD

## דרישות מקדימות

- Python 3.11+
- Node 20+
- ODA File Converter (להורדה: https://www.opendesign.com/guestfiles/oda_file_converter)
- Docker (לפריסה)

## התקנת סביבת פיתוח

```bash
git clone https://github.com/SOI-MAPI-DEV/soicad.git
cd soicad

# QA Engine
cd packages/qa-engine
pip install -e ".[dev]"

# Editor
cd ../editor
npm install
npm run dev
```

## משתני סביבה

```bash
# .env.local (לא מועלה ל-git)
ODA_CONVERTER_PATH=C:/Program Files/ODA/ODAFileConverter/ODAFileConverter.exe
CLAUDE_API_KEY=sk-ant-...
CADASTRE_API_URL=https://...
CADASTRE_API_KEY=...
```

## הרצת בדיקות

```bash
# QA Engine
cd packages/qa-engine
pytest

# עם כיסוי
pytest --cov=soicad_qa --cov-report=html
```

## פריסה ל-GCP

```bash
# Cloud Run
gcloud run deploy soicad-api \
  --source packages/qa-engine \
  --region me-west1 \
  --project mapi-ceo

# Frontend (Cloud Storage + CDN)
cd packages/editor
npm run build
gsutil -m rsync -r dist/ gs://soicad-static/
```
