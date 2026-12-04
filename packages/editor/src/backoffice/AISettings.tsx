// SOICAD — AI model settings.
// Choose the Claude model the AI drawer uses. Default is the newest Opus (5.5).

import { useState } from 'react'
import { AI_MODELS, loadAiModel, saveAiModel, type AiModelId } from './config'

export function AISettings() {
  const [model, setModel] = useState<AiModelId>(loadAiModel())
  const [saved, setSaved] = useState(false)

  function choose(id: AiModelId) {
    setModel(id)
    saveAiModel(id)
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <div className="admin-section">
      <h2>מודל ה-AI</h2>
      <p className="panel-hint">
        המודל שבו משתמש עוזר ה-AI. כל המודלים עוברים דרך שער ה-LLM של מפ"י. ברירת המחדל היא Opus 5.5.
      </p>
      <div className="ai-model-list">
        {AI_MODELS.map((m) => (
          <label key={m.id} className={`ai-model-card ${model === m.id ? 'selected' : ''}`}>
            <input
              type="radio"
              name="ai-model"
              checked={model === m.id}
              onChange={() => choose(m.id)}
            />
            <div>
              <div className="ai-model-label">{m.label}</div>
              <div className="ai-model-note">{m.note}</div>
              <code className="ai-model-id">{m.id}</code>
            </div>
          </label>
        ))}
      </div>
      {saved && <div className="save-toast">נשמר ✓</div>}
    </div>
  )
}
