// SOICAD — AI drawer (bottom, layout "alternative 3").
// A collapsible chat that answers questions about the open drawing. Sends the
// user message plus a compact drawing context to the backend /api/agent, which
// proxies to Claude using the model configured in the backoffice.

import { useState } from 'react'
import { useDrawingStore } from '../../store/drawing'
import { loadAiModel } from '../../backoffice/config'

interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
}

export function AIDrawer() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', text: 'שלום! אני עוזר ה-AI של SOICAD. שאל אותי על השרטוט הפתוח.' },
  ])
  const [busy, setBusy] = useState(false)

  const drawing = useDrawingStore((s) => s.drawing)
  const cadastral = useDrawingStore((s) => s.cadastral)
  const fileName = useDrawingStore((s) => s.fileName)

  function buildContext() {
    return {
      fileName,
      layerCount: drawing?.layers.length ?? 0,
      entityCount: drawing?.entities.length ?? 0,
      blocks: cadastral.blocks.map((b) => ({
        id: b.id,
        status: b.status,
        parcels: b.parcels.length,
      })),
      pointCount: Object.keys(cadastral.points).length,
    }
  }

  async function send() {
    const text = input.trim()
    if (!text || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text }])
    setBusy(true)
    try {
      const resp = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: loadAiModel(),
          message: text,
          context: buildContext(),
        }),
      })
      if (!resp.ok) throw new Error(`שגיאת שרת (${resp.status})`)
      const data = (await resp.json()) as { reply: string }
      setMessages((m) => [...m, { role: 'assistant', text: data.reply }])
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: `לא הצלחתי להשיג תשובה כרגע (${
            err instanceof Error ? err.message : 'שגיאה'
          }). ודא שה-backend פועל.`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`ai-drawer ${open ? 'open' : ''}`}>
      <button className="ai-drawer-handle" onClick={() => setOpen((o) => !o)}>
        🤖 עוזר AI {open ? '▾' : '▴'}
      </button>
      {open && (
        <div className="ai-drawer-body">
          <div className="ai-messages">
            {messages.map((m, i) => (
              <div key={i} className={`ai-msg ${m.role}`}>
                {m.text}
              </div>
            ))}
            {busy && <div className="ai-msg assistant">…</div>}
          </div>
          <div className="ai-input-row">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder="שאל שאלה על השרטוט…"
              dir="rtl"
            />
            <button onClick={send} disabled={busy}>
              שלח
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
