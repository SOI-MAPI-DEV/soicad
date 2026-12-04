// SOICAD — fonts manager.
// Maps DXF text-style / SHX font names to web fonts used when rendering text.
// POC: a small built-in mapping table the admin can edit; persisted locally.

import { useState } from 'react'

interface FontMapping {
  dxfName: string // name as it appears in DXF text styles
  webFont: string // CSS font-family used on canvas
}

const DEFAULT_FONTS: FontMapping[] = [
  { dxfName: 'Standard', webFont: 'Heebo' },
  { dxfName: 'Arial', webFont: 'Heebo' },
  { dxfName: 'David', webFont: 'Noto Sans Hebrew' },
  { dxfName: 'FrankRuehl', webFont: 'Noto Sans Hebrew' },
  { dxfName: 'romans.shx', webFont: 'Heebo' },
  { dxfName: 'txt.shx', webFont: 'Heebo' },
]

const KEY = 'soicad.fontMap'

function load(): FontMapping[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as FontMapping[]) : DEFAULT_FONTS
  } catch {
    return DEFAULT_FONTS
  }
}

export function FontsManager() {
  const [fonts, setFonts] = useState<FontMapping[]>(load)
  const [saved, setSaved] = useState(false)

  function edit(i: number, field: keyof FontMapping, value: string) {
    setFonts((prev) => prev.map((f, idx) => (idx === i ? { ...f, [field]: value } : f)))
  }
  function add() {
    setFonts((prev) => [...prev, { dxfName: '', webFont: 'Heebo' }])
  }
  function remove(i: number) {
    setFonts((prev) => prev.filter((_, idx) => idx !== i))
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(fonts))
    } catch {
      /* ignore */
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <div className="admin-section">
      <h2>ניהול פונטים</h2>
      <p className="panel-hint">
        מיפוי שמות גופנים מקבצי DXF (כולל SHX) לגופני web לצורך תצוגה נכונה של טקסט בעברית.
      </p>
      <table className="admin-table">
        <thead>
          <tr>
            <th>שם ב-DXF / SHX</th>
            <th>גופן web</th>
            <th>תצוגה מקדימה</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {fonts.map((f, i) => (
            <tr key={i}>
              <td>
                <input value={f.dxfName} onChange={(e) => edit(i, 'dxfName', e.target.value)} />
              </td>
              <td>
                <select value={f.webFont} onChange={(e) => edit(i, 'webFont', e.target.value)}>
                  <option>Heebo</option>
                  <option>Noto Sans Hebrew</option>
                </select>
              </td>
              <td style={{ fontFamily: f.webFont }}>אבגד ABC 123</td>
              <td>
                <button onClick={() => remove(i)}>✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="admin-actions">
        <button className="panel-action sm" onClick={add}>
          + גופן
        </button>
        <button className="tbtn primary" onClick={save}>
          שמור
        </button>
        {saved && <span className="save-toast">נשמר ✓</span>}
      </div>
    </div>
  )
}
