// SOICAD — status bar.
// Shows the active layer, entity count, and the latest measurement result
// (from the 'soicad:measure' window event the Canvas emits). Thin strip above
// the AI drawer.

import { useEffect, useState } from 'react'
import { useDrawingStore, resolveAllEntities } from '../../store/drawing'

export function StatusBar() {
  const [measure, setMeasure] = useState<string>('')
  const activeTool = useDrawingStore((s) => s.activeTool)
  const activeLayer = useDrawingStore((s) => s.activeLayer)
  const entityCount = useDrawingStore((s) => resolveAllEntities(s).length)
  const selectedCount = useDrawingStore((s) => s.selectedHandles.size)

  useEffect(() => {
    const onMeasure = (e: Event) => {
      setMeasure((e as CustomEvent<string>).detail)
    }
    window.addEventListener('soicad:measure', onMeasure)
    return () => window.removeEventListener('soicad:measure', onMeasure)
  }, [])

  return (
    <div className="status-bar">
      <span>כלי: {TOOL_HE[activeTool] ?? activeTool}</span>
      <span>שכבה פעילה: {activeLayer}</span>
      <span>ישויות: {entityCount}</span>
      {selectedCount > 0 && <span>נבחרו: {selectedCount}</span>}
      {measure && <span className="status-measure">{measure}</span>}
    </div>
  )
}

const TOOL_HE: Record<string, string> = {
  select: 'בחירה',
  pan: 'הזזת תצוגה',
  line: 'קו',
  polyline: 'פוליליין',
  circle: 'עיגול',
  arc: 'קשת',
  rectangle: 'מלבן',
  distance: 'מרחק',
  area: 'שטח',
  angle: 'זווית',
}
