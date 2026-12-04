// SOICAD — properties panel (left side in RTL).
// Shows editable details for the selected cadastral object, or the raw
// attributes of a selected DXF entity.

import { useDrawingStore } from '../../store/drawing'
import {
  STATUS_LABELS,
  ACCURACY_LABELS,
  METHOD_LABELS,
  type CadastralStatus,
  type AccuracyClass,
  type MeasurementMethod,
} from '../../engine/types'

export function PropertiesPanel() {
  const selectedCadastral = useDrawingStore((s) => s.selectedCadastral)
  const selectedHandles = useDrawingStore((s) => s.selectedHandles)
  const cadastral = useDrawingStore((s) => s.cadastral)
  const drawing = useDrawingStore((s) => s.drawing)
  const updatePointStatus = useDrawingStore((s) => s.updatePointStatus)

  // Cadastral point editor takes priority.
  if (selectedCadastral?.kind === 'point') {
    const pt = cadastral.points[selectedCadastral.id]
    if (!pt) return <EmptyProps />
    return (
      <aside className="side-panel properties-panel">
        <h3>📌 נקודת גבול {pt.id}</h3>
        <div className="prop-grid">
          <label>סטטוס</label>
          <select
            value={pt.status}
            onChange={(e) => updatePointStatus(pt.id, e.target.value as CadastralStatus)}
          >
            {(['new', 'existing', 'cancelled'] as CadastralStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <label>E (מזרח)</label>
          <span className="prop-value">{pt.coordinates.x.toFixed(3)}</span>

          <label>N (צפון)</label>
          <span className="prop-value">{pt.coordinates.y.toFixed(3)}</span>

          <label>דיוק</label>
          <span className="prop-value">
            {ACCURACY_LABELS[pt.accuracy as AccuracyClass]}
          </span>

          <label>שיטה</label>
          <span className="prop-value">
            {METHOD_LABELS[pt.method as MeasurementMethod]}
          </span>
        </div>
      </aside>
    )
  }

  // Selected DXF entity.
  if (selectedHandles.size > 0 && drawing) {
    const handle = [...selectedHandles][0]
    const entity = drawing.entities.find((e) => e.handle === handle)
    if (!entity) return <EmptyProps />
    return (
      <aside className="side-panel properties-panel">
        <h3>ישות {entity.type}</h3>
        <div className="prop-grid">
          <label>Handle</label>
          <span className="prop-value">{entity.handle}</span>
          <label>שכבה</label>
          <span className="prop-value">{entity.layer}</span>
          <label>צבע</label>
          <span className="prop-value">{entity.color ?? 'BYLAYER'}</span>
        </div>
        {selectedHandles.size > 1 && (
          <p className="panel-hint">{selectedHandles.size} ישויות נבחרו</p>
        )}
      </aside>
    )
  }

  return <EmptyProps />
}

function EmptyProps() {
  return (
    <aside className="side-panel properties-panel">
      <h3>מאפיינים</h3>
      <p className="panel-hint">בחר ישות או נקודת גבול כדי לראות ולערוך מאפיינים.</p>
    </aside>
  )
}
