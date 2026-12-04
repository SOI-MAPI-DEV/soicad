// SOICAD — cadastral hierarchy panel (right side in RTL).
// Shows Block → Parcel → Points / Frontages as a tree, with status badges,
// plus the layer list below. Also hosts the "new block / parcel / point" actions.

import { useState } from 'react'
import { useDrawingStore } from '../../store/drawing'
import {
  STATUS_LABELS,
  type CadastralStatus,
  type BoundaryPoint,
} from '../../engine/types'

function StatusBadge({ status }: { status: CadastralStatus }) {
  return <span className={`status-badge status-${status}`}>{STATUS_LABELS[status]}</span>
}

export function HierarchyPanel() {
  const cadastral = useDrawingStore((s) => s.cadastral)
  const layers = useDrawingStore((s) => s.drawing?.layers ?? [])
  const layerVisibility = useDrawingStore((s) => s.layerVisibility)
  const toggleLayer = useDrawingStore((s) => s.toggleLayer)
  const addBlock = useDrawingStore((s) => s.addBlock)
  const addParcel = useDrawingStore((s) => s.addParcel)
  const addPoint = useDrawingStore((s) => s.addPoint)
  const selectCadastral = useDrawingStore((s) => s.selectCadastral)
  const selectedCadastral = useDrawingStore((s) => s.selectedCadastral)

  const [tab, setTab] = useState<'cadastre' | 'layers'>('cadastre')

  function onNewBlock() {
    const id = window.prompt('מספר גוש חדש:')
    if (id) addBlock(id.trim(), 'new')
  }

  function onNewParcel(blockId: string) {
    const id = window.prompt(`מספר חלקה חדשה בגוש ${blockId}:`)
    if (id) addParcel(blockId, id.trim(), 'new')
  }

  function onNewPoint(blockId: string, parcelId: string) {
    const coords = window.prompt('קואורדינטות ITM (E,N):', '203000,755000')
    if (!coords) return
    const [e, n] = coords.split(',').map((v) => parseFloat(v.trim()))
    if (Number.isNaN(e) || Number.isNaN(n)) return
    const existing = Object.keys(cadastral.points).length
    const point: BoundaryPoint = {
      id: `P${String(existing + 1).padStart(3, '0')}`,
      status: 'new',
      coordinates: { x: e, y: n },
      accuracy: 'A',
      method: 'gps',
    }
    addPoint(point, { blockId, parcelId })
  }

  return (
    <aside className="side-panel hierarchy-panel">
      <div className="panel-tabs">
        <button
          className={tab === 'cadastre' ? 'active' : ''}
          onClick={() => setTab('cadastre')}
        >
          היררכיה
        </button>
        <button className={tab === 'layers' ? 'active' : ''} onClick={() => setTab('layers')}>
          שכבות ({layers.length})
        </button>
      </div>

      {tab === 'cadastre' && (
        <div className="panel-body">
          <button className="panel-action" onClick={onNewBlock}>
            + גוש חדש
          </button>

          {cadastral.blocks.length === 0 && (
            <p className="panel-hint">אין גושים עדיין. צור גוש כדי להתחיל.</p>
          )}

          {cadastral.blocks.map((block) => (
            <div className="tree-node" key={block.id}>
              <div
                className={`tree-row ${
                  selectedCadastral?.kind === 'block' && selectedCadastral.id === block.id
                    ? 'selected'
                    : ''
                }`}
                onClick={() => selectCadastral({ kind: 'block', id: block.id })}
              >
                <span>📁 גוש {block.id}</span>
                <StatusBadge status={block.status} />
              </div>

              <div className="tree-children">
                <button className="panel-action sm" onClick={() => onNewParcel(block.id)}>
                  + חלקה
                </button>
                {block.parcels.map((parcel) => (
                  <div className="tree-node" key={parcel.id}>
                    <div
                      className={`tree-row ${
                        selectedCadastral?.kind === 'parcel' &&
                        selectedCadastral.id === parcel.id
                          ? 'selected'
                          : ''
                      }`}
                      onClick={() =>
                        selectCadastral({
                          kind: 'parcel',
                          blockId: block.id,
                          id: parcel.id,
                        })
                      }
                    >
                      <span>📐 חלקה {parcel.id}</span>
                      <StatusBadge status={parcel.status} />
                    </div>
                    <div className="tree-children">
                      <div className="tree-group-label">
                        נקודות גבול ({parcel.pointIds.length})
                      </div>
                      {parcel.pointIds.map((pid) => {
                        const pt = cadastral.points[pid]
                        if (!pt) return null
                        return (
                          <div
                            key={pid}
                            className="tree-row leaf"
                            onClick={() => selectCadastral({ kind: 'point', id: pid })}
                          >
                            <span>
                              ⬟ {pt.id} — {pt.coordinates.x.toFixed(2)},{' '}
                              {pt.coordinates.y.toFixed(2)}
                            </span>
                            <StatusBadge status={pt.status} />
                          </div>
                        )
                      })}
                      <button
                        className="panel-action sm"
                        onClick={() => onNewPoint(block.id, parcel.id)}
                      >
                        + נקודה
                      </button>

                      <div className="tree-group-label">
                        חזיתות ({parcel.frontageIds.length})
                      </div>
                      {parcel.frontageIds.map((fid) => {
                        const f = cadastral.frontages[fid]
                        if (!f) return null
                        return (
                          <div
                            key={fid}
                            className="tree-row leaf"
                            onClick={() => selectCadastral({ kind: 'frontage', id: fid })}
                          >
                            <span>
                              — {f.id}: {f.fromPointId}→{f.toPointId}
                              {f.length ? ` (${f.length.toFixed(2)}מ')` : ''}
                            </span>
                            <StatusBadge status={f.status} />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'layers' && (
        <div className="panel-body">
          {layers.length === 0 && <p className="panel-hint">פתח שרטוט כדי לראות שכבות.</p>}
          {layers.map((l) => (
            <label className="layer-row" key={l.name}>
              <input
                type="checkbox"
                checked={layerVisibility[l.name] !== false}
                onChange={() => toggleLayer(l.name)}
              />
              <span className="layer-swatch" style={{ background: aci(l.color) }} />
              <span className="layer-name">{l.name}</span>
            </label>
          ))}
        </div>
      )}
    </aside>
  )
}

function aci(index: number): string {
  const map: Record<number, string> = {
    1: '#e23b3b',
    2: '#e2d93b',
    3: '#49c26a',
    4: '#3bc9e2',
    5: '#4a6ee0',
    6: '#c44ae0',
    7: '#d6d6d6',
  }
  return map[index] ?? '#9aa0a6'
}
