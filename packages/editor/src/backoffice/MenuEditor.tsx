// SOICAD — menu / toolbar editor.
// Full control over the toolbar: show/hide tools, reorder within a group,
// edit labels/icons/shortcuts, and define custom (macro) tools. Persists via
// config.ts (localStorage in the POC, Cloud SQL later).

import { useState } from 'react'
import { DEFAULT_TOOLBAR, type ToolGroup, type ToolDef } from '../components/Toolbar/tools'
import { loadMenuConfig, saveMenuConfig, resetMenuConfig } from './config'

function clone(g: ToolGroup[]): ToolGroup[] {
  return JSON.parse(JSON.stringify(g))
}

export function MenuEditor() {
  const [groups, setGroups] = useState<ToolGroup[]>(() => loadMenuConfig() ?? clone(DEFAULT_TOOLBAR))
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [saved, setSaved] = useState(false)

  function move(groupIdx: number, toolIdx: number, dir: -1 | 1) {
    setGroups((prev) => {
      const next = clone(prev)
      const tools = next[groupIdx].tools
      const j = toolIdx + dir
      if (j < 0 || j >= tools.length) return prev
      ;[tools[toolIdx], tools[j]] = [tools[j], tools[toolIdx]]
      return next
    })
  }

  function editField(groupIdx: number, toolIdx: number, field: keyof ToolDef, value: string) {
    setGroups((prev) => {
      const next = clone(prev)
      // @ts-expect-error indexed assignment on union-safe fields
      next[groupIdx].tools[toolIdx][field] = value
      return next
    })
  }

  function toggleHidden(id: string) {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function addCustomTool(groupIdx: number) {
    const label = window.prompt('שם הכלי המותאם:')
    if (!label) return
    const icon = window.prompt('אייקון (תו/אמוג׳י):', '★') ?? '★'
    const shortcut = window.prompt('קיצור מקלדת (אופציונלי):') ?? ''
    setGroups((prev) => {
      const next = clone(prev)
      next[groupIdx].tools.push({
        // Custom tools get a synthetic id; the editor treats them as macros.
        id: `custom-${Date.now()}` as ToolDef['id'],
        label,
        icon,
        shortcut: shortcut || undefined,
      })
      return next
    })
  }

  function save() {
    // Drop hidden tools from the saved layout.
    const filtered: ToolGroup[] = groups.map((g) => ({
      ...g,
      tools: g.tools.filter((t) => !hidden.has(t.id)),
    }))
    saveMenuConfig(filtered)
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  function reset() {
    resetMenuConfig()
    setGroups(clone(DEFAULT_TOOLBAR))
    setHidden(new Set())
  }

  return (
    <div className="admin-section">
      <h2>עריכת תפריטים</h2>
      <p className="panel-hint">
        שלוט בכלים המופיעים בסרגל: הצג/הסתר, שנה סדר, ערוך שם/אייקון/קיצור, והוסף כלים מותאמים.
      </p>

      {groups.map((group, gi) => (
        <div className="menu-group" key={group.id}>
          <div className="menu-group-header">
            <strong>{group.label}</strong>
            <button className="panel-action sm" onClick={() => addCustomTool(gi)}>
              + כלי מותאם
            </button>
          </div>
          {group.tools.map((tool, ti) => (
            <div className={`menu-tool-row ${hidden.has(tool.id) ? 'is-hidden' : ''}`} key={tool.id}>
              <input
                type="checkbox"
                checked={!hidden.has(tool.id)}
                onChange={() => toggleHidden(tool.id)}
                title="הצג/הסתר"
              />
              <input
                className="menu-icon-input"
                value={tool.icon}
                onChange={(e) => editField(gi, ti, 'icon', e.target.value)}
              />
              <input
                className="menu-label-input"
                value={tool.label}
                onChange={(e) => editField(gi, ti, 'label', e.target.value)}
              />
              <input
                className="menu-shortcut-input"
                value={tool.shortcut ?? ''}
                placeholder="קיצור"
                onChange={(e) => editField(gi, ti, 'shortcut', e.target.value)}
              />
              <button onClick={() => move(gi, ti, -1)} title="הזז מעלה">
                ↑
              </button>
              <button onClick={() => move(gi, ti, 1)} title="הזז מטה">
                ↓
              </button>
            </div>
          ))}
        </div>
      ))}

      <div className="admin-actions">
        <button className="tbtn primary" onClick={save}>
          שמור
        </button>
        <button className="tbtn" onClick={reset}>
          אפס לברירת מחדל
        </button>
        {saved && <span className="save-toast">נשמר ✓</span>}
      </div>
    </div>
  )
}
