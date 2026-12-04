// SOICAD — map templates manager.
// Catalog of the national map templates (D08, D10, D18, SR01…). For the POC
// this is a manifest with metadata; upload + live DXF binding come later.

interface TemplateDef {
  code: string
  name: string // Hebrew
  description: string
}

const TEMPLATES: TemplateDef[] = [
  { code: 'D08', name: 'תצ"ר', description: 'תשריט צורת ריסום' },
  { code: 'D09', name: 'תת"ג', description: 'תשתיות גלויות' },
  { code: 'D10', name: 'פרק D-10', description: 'תשריט מדידה' },
  { code: 'D13', name: 'פרק D-13', description: 'תשריט משלים' },
  { code: 'D18', name: 'מגמ"ס', description: 'מוקדמת / עראית / סופית' },
  { code: 'SR01', name: 'פסק דין', description: 'מפה לפסק דין' },
  { code: 'SR02', name: '97ב', description: 'מפה לתקנה 97ב' },
  { code: 'SR03', name: 'הסדר ורישום', description: 'מפת הסדר' },
  { code: 'BP', name: 'היתר בנייה', description: 'מפה להיתר בנייה' },
]

export function TemplatesManager() {
  return (
    <div className="admin-section">
      <h2>תבניות מפות</h2>
      <p className="panel-hint">
        יצירת מפה חדשה = בחירת תבנית → הסוכן מאכלס אותה בנתונים. {TEMPLATES.length} תבניות זמינות.
      </p>

      <div className="templates-grid">
        {TEMPLATES.map((t) => (
          <div className="template-card" key={t.code}>
            <div className="template-code">{t.code}</div>
            <div className="template-name">{t.name}</div>
            <div className="template-desc">{t.description}</div>
            <button className="panel-action sm" disabled>
              טען תבנית
            </button>
          </div>
        ))}
      </div>

      <div className="admin-actions">
        <button className="panel-action sm" disabled>
          + העלאת תבנית (בפיתוח)
        </button>
      </div>
    </div>
  )
}
