import { Sparkles, Layers, CreditCard, Flame, ArrowRight, Clock, Plus, BookOpen, CheckCircle2, TrendingUp } from 'lucide-react'
import { getCardCount } from '../utils/deckUtils'
import './Dashboard.css'

function Dashboard({ decks = [], loading = false, quizStats = { quizzesTaken: 0, averageScore: 0 }, onNavigateUpload, onSelectDeck }) {
  // Calculate real metrics from existing backend decks array
  const totalDecks = decks.length
  const totalCards = decks.reduce((acc, deck) => acc + getCardCount(deck), 0)
  const avgCardsPerDeck = totalDecks > 0 ? (totalCards / totalDecks).toFixed(1) : 0
  const recentDecks = decks.slice(0, 3)
  const latestDeck = decks.length > 0 ? decks[0] : null

  return (
    <div className="dashboard-container">
      {/* Hero Section */}
      <section className="dashboard-hero glass-panel">
        <div className="hero-content">
          <div className="hero-pill">
            <Sparkles size={14} className="hero-pill-icon" />
            <span>AI-Powered Memory Retention</span>
          </div>
          <h1 className="hero-title">Your learning, accelerated by AI.</h1>
          <p className="hero-subtitle">
            Upload your handwritten study notes and watch Gemini instantly synthesize them into 3D interactive flashcards.
          </p>
          <div className="hero-actions">
            <button className="btn-primary" onClick={onNavigateUpload}>
              <Plus size={18} />
              <span>Generate Flashcards</span>
            </button>
            {latestDeck && (
              <button className="btn-secondary" onClick={() => onSelectDeck(latestDeck.id)}>
                <BookOpen size={18} />
                <span>Continue Studying</span>
              </button>
            )}
          </div>
        </div>
        <div className="hero-graphic">
          <div className="hero-card-stack-visual">
            <div className="stack-card stack-card-3" />
            <div className="stack-card stack-card-2" />
            <div className="stack-card stack-card-1">
              <div className="stack-card-inner">
                <span className="hero-card-tag">3D Interactive</span>
                <p className="hero-card-sample">How does synaptic plasticity affect long-term memory?</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Analytics Statistics Grid */}
      <section className="stats-section">
        <h2 className="section-title">Overview & Analytics</h2>
        <div className="stats-grid">
          <div className="stat-card glass-panel">
            <div className="stat-icon-wrapper icon-violet">
              <Layers size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{loading ? '...' : totalDecks}</span>
              <span className="stat-label">Total Decks</span>
            </div>
          </div>

          <div className="stat-card glass-panel">
            <div className="stat-icon-wrapper icon-indigo">
              <CreditCard size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{loading ? '...' : totalCards}</span>
              <span className="stat-label">Flashcards Created</span>
            </div>
          </div>

          <div className="stat-card glass-panel">
            <div className="stat-icon-wrapper icon-fuchsia">
              <Flame size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{loading ? '...' : avgCardsPerDeck}</span>
              <span className="stat-label">Avg Cards / Deck</span>
            </div>
          </div>

          <div className="stat-card glass-panel">
            <div className="stat-icon-wrapper icon-emerald">
              <Clock size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{loading ? '...' : (totalDecks > 0 ? 'Active' : 'Idle')}</span>
              <span className="stat-label">Study Status</span>
            </div>
          </div>

          <div className="stat-card glass-panel">
            <div className="stat-icon-wrapper icon-indigo">
              <CheckCircle2 size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{loading ? '...' : quizStats.quizzesTaken || 0}</span>
              <span className="stat-label">Quizzes Taken</span>
            </div>
          </div>

          <div className="stat-card glass-panel">
            <div className="stat-icon-wrapper icon-violet">
              <TrendingUp size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">
                {loading
                  ? '...'
                  : (quizStats.quizzesTaken || 0) > 0
                  ? `${quizStats.averageScore}%`
                  : 'N/A'}
              </span>
              <span className="stat-label">Average Score</span>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Decks Section */}
      <section className="recent-decks-section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Recent Flashcard Decks</h2>
            <p className="section-subtitle">Jump back into your generated study materials</p>
          </div>
          {decks.length > 0 && (
            <button className="view-all-btn" onClick={() => onSelectDeck(null)}>
              <span>View All ({decks.length})</span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>

        {loading ? (
          <div className="loading-skeleton-grid">
            <div className="skeleton-card glass-panel" />
            <div className="skeleton-card glass-panel" />
            <div className="skeleton-card glass-panel" />
          </div>
        ) : recentDecks.length === 0 ? (
          <div className="empty-dashboard-card glass-panel">
            <div className="empty-icon-circle">
              <Layers size={32} />
            </div>
            <h3>No decks generated yet</h3>
            <p>Upload handwritten notes or study guides to generate your first AI 3D flashcard deck.</p>
            <button className="btn-primary" onClick={onNavigateUpload}>
              <Plus size={16} />
              <span>Create Your First Deck</span>
            </button>
          </div>
        ) : (
          <div className="recent-decks-grid">
            {recentDecks.map((deck) => {
              const count = getCardCount(deck)
              const level = deck.userLevel || 'Medium'

              return (
                <div
                  key={deck.id}
                  className="dashboard-deck-card glass-panel glass-panel-hover"
                  onClick={() => onSelectDeck(deck.id)}
                >
                  <div className="deck-card-stack-preview">
                    <div className="mini-stack-3" />
                    <div className="mini-stack-2" />
                    <div className="mini-stack-1">
                      <Layers size={20} className="preview-icon" />
                    </div>
                  </div>
                  <div className="deck-card-details">
                    <div className="deck-card-meta">
                      <span className={`badge badge-${level.toLowerCase()}`}>{level}</span>
                      <span className="deck-card-date">
                        {deck.createdAt ? new Date(deck.createdAt).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                    <h3 className="deck-card-title">{deck.title || 'Untitled Deck'}</h3>
                    <div className="deck-card-footer">
                      <span className="card-count-text">{getCardCount(deck)} flashcards</span>
                      <span className="study-link">
                        Study Deck <ArrowRight size={14} />
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default Dashboard
