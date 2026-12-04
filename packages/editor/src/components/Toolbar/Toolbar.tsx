// SOICAD — toolbar.
// Renders tool groups from a (possibly backoffice-customised) layout and sets
// the active tool. File open + fit-view actions live here too.

import { useEffect, useRef } from 'react'
import { useDrawingStore, resolveAllEntities } from '../../store/drawing'
import { getEngine } from '../../engine/dxf-parser'
import { exportDxf } from '../../engine/dxf-export'
import { DEFAULT_TOOLBAR } from './tools'
import { loadMenuConfig } from '../../backoffice/config'

export function Toolbar() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const activeTool = useDrawingStore((s) => s.activeTool)
  const setActiveTool = useDrawingStore((s) => s.setActiveTool)
  const setLoading = useDrawingStore((s) => s.setLoading)
  const setLoadError = useDrawingStore((s) => s.setLoadError)
  const setDrawing = useDrawingStore((s) => s.setDrawing)
  const undo = useDrawingStore((s) => s.undo)
  const redo = useDrawingStore((s) => s.redo)
  const deleteSelected = useDrawingStore((s) => s.deleteSelected)
  const canUndo = useDrawingStore((s) => s.undoStack.length > 0)
  const canRedo = useDrawingStore((s) => s.redoStack.length > 0)

  // Use the backoffice-customised layout if one exists, else the built-in default.
  const toolbar = loadMenuConfig() ?? DEFAULT_TOOLBAR

  // Global keyboard shortcuts: Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) / Delete.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.ctrlKey && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if (e.ctrlKey && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault()
        redo()
      } else if (e.key === 'Delete') {
        deleteSelected()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, deleteSelected])

  function onExport() {
    const state = useDrawingStore.getState()
    const entities = resolveAllEntities(state)
    const layers = state.drawing?.layers ?? []
    const dxf = exportDxf(entities, layers)
    const blob = new Blob([dxf], { type: 'application/dxf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = (state.fileName?.replace(/\.(dxf|dwg)$/i, '') ?? 'drawing') + '_edited.dxf'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function openFile(file: File) {
    try {
      setLoading(true, 'מכין את מנוע הקריאה…')
      const engine = getEngine()
      const data = await engine.parseFile(file, (msg) => setLoading(true, msg))
      setDrawing(data, file.name)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) void openFile(file)
    e.target.value = '' // allow re-opening the same file
  }

  return (
    <div className="toolbar">
      <div className="toolbar-brand">SOICAD</div>

      <div className="toolbar-group">
        <button className="tbtn primary" onClick={() => fileInputRef.current?.click()}>
          📂 פתיחה
        </button>
        <button className="tbtn" onClick={onExport} title="ייצוא DXF">
          💾 ייצוא
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".dxf,.dwg"
          style={{ display: 'none' }}
          onChange={onPick}
        />
      </div>

      <div className="toolbar-group">
        <button className="tbtn" onClick={undo} disabled={!canUndo} title="בטל (Ctrl+Z)">
          ↶
        </button>
        <button className="tbtn" onClick={redo} disabled={!canRedo} title="חזור (Ctrl+Y)">
          ↷
        </button>
        <button className="tbtn" onClick={deleteSelected} title="מחק (Delete)">
          🗑
        </button>
      </div>

      {toolbar.map((group) => (
        <div className="toolbar-group" key={group.id}>
          <span className="toolbar-group-label">{group.label}</span>
          {group.tools.map((t) => (
            <button
              key={t.id}
              className={`tbtn ${activeTool === t.id ? 'active' : ''}`}
              title={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ''}`}
              onClick={() => setActiveTool(t.id)}
            >
              <span className="tbtn-icon">{t.icon}</span>
            </button>
          ))}
        </div>
      ))}

      <div className="toolbar-spacer" />

      <div className="toolbar-group">
        <a className="tbtn" href="#/admin" title="ניהול מערכת">
          ⚙ ניהול
        </a>
      </div>
    </div>
  )
}
