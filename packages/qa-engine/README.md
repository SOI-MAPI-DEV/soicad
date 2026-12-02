# soicad-qa — מנוע בקרת איכות

Python package לבדיקת קבצי DWG/DXF מול מפרט המיפוי הלאומי v2.1.

## התקנה

```bash
pip install -e ".[dev]"
# דורש ODA File Converter להמרת DWG — ראה docs/oda-setup.md
```

## שימוש

```bash
# בדיקת קובץ יחיד
soicad-qa check drawing.dxf

# בדיקת קובץ DWG (המרה אוטומטית דרך ODA)
soicad-qa check drawing.dwg

# דוח JSON
soicad-qa check drawing.dxf --format json --output report.json

# בדיקת תיקייה שלמה
soicad-qa check-dir ./drawings/ --output reports/
```

## Python API

```python
from soicad_qa import QAEngine

engine = QAEngine()
report = engine.check("drawing.dxf")

for error in report.errors:
    print(f"[{error.severity}] {error.layer}: {error.message} (handle: {error.handle})")
```

## קטגוריות בדיקה

| קטגוריה | בדיקות |
|---------|--------|
| **מפרט** | שם שכבה, סוג גיאומטריה, תקינות block, שכבת 0 |
| **תוכן** | שכבות חובה, שדות חובה, ערכים חוקיים, תאריכים |
| **טופולוגיה** | הכלת פוליגונים, חיתוך עצמי, תקינות גיאומטרית |

## פורמטים נתמכים

- DXF: R12 עד R2018 (ישיר)
- DWG: כל גרסה (דרך ODA File Converter)
- פתרונות / אומינטק / רגם-גאו: דרך ממפה מותאם (בפיתוח)
