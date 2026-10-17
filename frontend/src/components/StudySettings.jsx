import { Sliders, Sparkles, Keyboard, Check, ShieldCheck } from 'lucide-react'
import './StudySettings.css'

const DIFFICULTY_OPTIONS = [
  {
    id: 'Easy',
    title: 'Easy — Direct Recall',
    badgeClass: 'badge-easy',
    description: 'Generates concise definition and fact-based flashcards. Ideal for quick memory refreshers and vocabulary.'
  },
  {
    id: 'Medium',
    title: 'Medium — Contextual Application',
    badgeClass: 'badge-medium',
    description: 'Generates application-based questions that test understanding in context, not just simple definition memorization.'
  },
  {
    id: 'Difficult',
    title: 'Difficult — Deep Reasoning & Synthesis',
    badgeClass: 'badge-difficult',
    description: 'Generates comparative, cause-and-effect, and critical analysis questions connecting multiple concepts across your notes.'
  }
]

function StudySettings({ difficulty = 'Medium', setDifficulty }) {
  return (
    <div className="settings-container">
      <header className="settings-header">
        <div className="settings-header-icon">
          <Sliders size={24} />
        </div>
        <div>
          <h1 className="settings-title">AI Study Settings</h1>
          <p className="settings-subtitle">Configure Gemini's question synthesis depth and learning preferences</p>
        </div>
      </header>

      {/* AI Difficulty Level Configuration */}
      <section className="settings-card glass-panel">
        <div className="card-section-title">
          <Sparkles size={18} className="icon-glow" />
          <h2>Default Question Depth</h2>
        </div>
        <p className="card-section-desc">
          Select how Gemini 3.6 Flash structures your generated flashcard questions:
        </p>

        <div className="difficulty-options-list">
          {DIFFICULTY_OPTIONS.map((opt) => {
            const isSelected = difficulty === opt.id
            return (
              <div
                key={opt.id}
                className={`difficulty-option-card ${isSelected ? 'selected' : ''}`}
                onClick={() => setDifficulty(opt.id)}
              >
                <div className="option-radio">
                  {isSelected && <Check size={14} className="radio-check" />}
                </div>
                <div className="option-info">
                  <div className="option-header">
                    <span className="option-title-text">{opt.title}</span>
                    <span className={`badge ${opt.badgeClass}`}>{opt.id}</span>
                  </div>
                  <p className="option-description">{opt.description}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Keyboard Navigation Cheat Sheet */}
      <section className="settings-card glass-panel">
        <div className="card-section-title">
          <Keyboard size={18} className="icon-glow" />
          <h2>Keyboard Shortcuts</h2>
        </div>
        <p className="card-section-desc">
          Navigate 3D flashcards effortlessly during study sessions:
        </p>

        <div className="shortcuts-grid">
          <div className="shortcut-item">
            <kbd className="key-cap">Space</kbd>
            <span className="shortcut-action">Flip Card (Front / Back)</span>
          </div>
          <div className="shortcut-item">
            <kbd className="key-cap">←</kbd>
            <span className="shortcut-action">Previous Card</span>
          </div>
          <div className="shortcut-item">
            <kbd className="key-cap">→</kbd>
            <span className="shortcut-action">Next Card</span>
          </div>
          <div className="shortcut-item">
            <kbd className="key-cap">S</kbd>
            <span className="shortcut-action">Shuffle Card Order</span>
          </div>
        </div>
      </section>

      {/* Engine Status & Safeguards */}
      <section className="settings-card glass-panel">
        <div className="card-section-title">
          <ShieldCheck size={18} className="icon-glow" />
          <h2>Model & System Status</h2>
        </div>
        <div className="engine-info-box">
          <div className="engine-row">
            <span className="engine-label">AI Engine</span>
            <span className="engine-value">Google Gemini 3.6 Flash</span>
          </div>
          <div className="engine-row">
            <span className="engine-label">OCR Capabilities</span>
            <span className="engine-value">Handwritten & Printed Text Extraction</span>
          </div>
          <div className="engine-row">
            <span className="engine-label">Database Sync</span>
            <span className="engine-value">Firebase Firestore Connected</span>
          </div>
        </div>
      </section>
    </div>
  )
}

export default StudySettings
