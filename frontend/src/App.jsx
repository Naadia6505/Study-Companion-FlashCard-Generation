import { useState, useEffect, useCallback } from 'react'
import { Menu, ArrowLeft, Layers, Sparkles, HelpCircle, Play } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import AuthScreen from './components/AuthScreen'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import DecksList from './components/DecksList'
import ImageUpload from './components/ImageUpload'
import FlashcardViewer from './components/FlashCardViewer'
import StudySettings from './components/StudySettings'
import NotesChat from './components/NotesChat'
import QuizMode from './components/QuizMode'
import './App.css'

function MainWorkspace() {
  const { currentUser, getIdToken } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [decks, setDecks] = useState([])
  const [decksLoading, setDecksLoading] = useState(true)
  const [decksError, setDecksError] = useState(false)
  const [selectedNoteId, setSelectedNoteId] = useState(null)
  const [selectedNote, setSelectedNote] = useState(null)
  const [noteLoading, setNoteLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [globalDifficulty, setGlobalDifficulty] = useState('Medium')
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [deckViewMode, setDeckViewMode] = useState('flashcards') // 'flashcards' | 'quiz'
  const [quizStats, setQuizStats] = useState({ quizzesTaken: 0, averageScore: 0 })

  // Centralized authenticated fetch helper
  const authFetch = useCallback(async (url, options = {}) => {
    const token = await getIdToken()
    const headers = {
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
    return fetch(url, { ...options, headers })
  }, [getIdToken])

  // Fetch decks for authenticated user
  const fetchDecks = useCallback(async () => {
    setDecksLoading(true)
    setDecksError(false)
    try {
      const res = await authFetch('http://localhost:5000/notes')
      if (!res.ok) throw new Error('Failed to fetch study decks')
      const data = await res.json()
      setDecks(Array.isArray(data) ? data : [])
      setDecksLoading(false)
    } catch (err) {
      console.error('Error fetching decks:', err)
      setDecksError(true)
      setDecksLoading(false)
    }
  }, [authFetch])

  // Fetch aggregated quiz statistics for dashboard
  const fetchQuizStats = useCallback(async () => {
    try {
      const res = await authFetch('http://localhost:5000/quiz-stats')
      if (!res.ok) throw new Error('Failed to fetch quiz stats')
      const data = await res.json()
      setQuizStats({
        quizzesTaken: data.quizzesTaken || 0,
        averageScore: data.averageScore || 0,
      })
    } catch (err) {
      console.error('Error fetching quiz stats:', err)
    }
  }, [authFetch])

  // Fetch decks and quiz stats on mount
  useEffect(() => {
    if (currentUser) {
      fetchDecks()
      fetchQuizStats()
    }
  }, [currentUser, fetchDecks, fetchQuizStats])

  // Fetch single note details when selectedNoteId changes
  useEffect(() => {
    if (!selectedNoteId) {
      setSelectedNote(null)
      return
    }
    let isCancelled = false
    setNoteLoading(true)

    authFetch(`http://localhost:5000/notes/${selectedNoteId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch note details')
        return res.json()
      })
      .then((data) => {
        if (!isCancelled) {
          setSelectedNote(data)
          setNoteLoading(false)
        }
      })
      .catch((err) => {
        console.error('Error fetching single note:', err)
        if (!isCancelled) setNoteLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [selectedNoteId, authFetch])

  // Handle deck deletion
  const handleDeleteNote = async (noteId) => {
    try {
      const res = await authFetch(`http://localhost:5000/notes/${noteId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete deck')
      setDecks((prev) => prev.filter((d) => d.id !== noteId))
      if (selectedNoteId === noteId) {
        setSelectedNoteId(null)
        setSelectedNote(null)
      }
    } catch (err) {
      console.error('Error deleting deck:', err)
    }
  }

  const handleTabChange = (tabId) => {
    setActiveTab(tabId)
    setSelectedNoteId(null)
    setSelectedNote(null)
    setResult(null)
    setDeckViewMode('flashcards')
  }

  const handleSelectNoteFromList = (id) => {
    if (!id) {
      setActiveTab('decks')
      setSelectedNoteId(null)
      setSelectedNote(null)
      setDeckViewMode('flashcards')
      return
    }
    setActiveTab('decks')
    setSelectedNote(null)
    setSelectedNoteId(id)
    setDeckViewMode('flashcards')
  }

  const handleNewUploadResult = (data) => {
    setResult(data)
    fetchDecks() // Refresh decks list in background
  }

  const handleBackToDecks = () => {
    setSelectedNoteId(null)
    setSelectedNote(null)
    setDeckViewMode('flashcards')
  }

  return (
    <div className="app-shell">
      {/* SaaS Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        deckCount={decks.length}
      />

      {/* Main Workspace Area */}
      <main className="main-workspace">
        {/* Top Workspace Header */}
        <header className="top-header glass-panel">
          <div className="header-left">
            <button
              className="mobile-hamburger-btn"
              onClick={() => setIsMobileOpen((prev) => !prev)}
              aria-label="Toggle Navigation"
            >
              <Menu size={22} />
            </button>
            <div className="header-title-group">
              <span className="header-app-title">Intelligent Study</span>
              <span className="header-divider">/</span>
              <span className="header-tab-name">
                {selectedNoteId
                  ? selectedNote
                    ? selectedNote.title
                    : 'Loading Deck...'
                  : activeTab.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="header-right">
            <div className="header-badge">
              <Sparkles size={14} className="badge-sparkle" />
              <span>AI Deck Engine Ready</span>
            </div>
          </div>
        </header>

        {/* Content Views */}
        <div className="workspace-content-body">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <Dashboard
              decks={decks}
              loading={decksLoading}
              quizStats={quizStats}
              onNavigateUpload={() => handleTabChange('upload')}
              onSelectDeck={handleSelectNoteFromList}
            />
          )}

          {/* TAB 2: UPLOAD NOTES */}
          {activeTab === 'upload' && (
            <div className="upload-view-wrapper">
              <ImageUpload onResult={handleNewUploadResult} defaultDifficulty={globalDifficulty} />

              {result && (
                <div className="generated-results-section glass-panel-3d">
                  <div className="results-header">
                    <Sparkles size={20} className="icon-glow" />
                    <h2>Generated Flashcards ({result.flashcards?.length || 0})</h2>
                  </div>
                  <FlashcardViewer cards={result.flashcards} />
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MY DECKS */}
          {activeTab === 'decks' && !selectedNoteId && (
            <DecksList
              notes={decks}
              loading={decksLoading}
              error={decksError}
              onSelectNote={handleSelectNoteFromList}
              onDeleteNote={handleDeleteNote}
              onNavigateUpload={() => handleTabChange('upload')}
            />
          )}

          {/* SINGLE DECK DETAIL VIEW */}
          {activeTab === 'decks' && selectedNoteId && (
            <div className="single-deck-view glass-panel-3d">
              <div className="single-deck-header">
                <button className="btn-secondary back-to-decks-btn" onClick={handleBackToDecks}>
                  <ArrowLeft size={16} />
                  <span>Back to Decks</span>
                </button>
                <div className="single-deck-title-box">
                  <h2>{selectedNote ? selectedNote.title : 'Loading Study Deck...'}</h2>
                  {selectedNote && (
                    <span className={`badge badge-${(selectedNote.userLevel || 'Medium').toLowerCase()}`}>
                      {selectedNote.userLevel || 'Medium'}
                    </span>
                  )}
                </div>
              </div>

              {/* Mode switch tabs: Flashcards vs Quiz Mode */}
              <div className="single-deck-mode-tabs">
                <button
                  type="button"
                  className={`deck-tab-btn ${deckViewMode === 'flashcards' ? 'active' : ''}`}
                  onClick={() => setDeckViewMode('flashcards')}
                >
                  <Layers size={15} />
                  <span>Flashcards</span>
                </button>
                <button
                  type="button"
                  className={`deck-tab-btn ${deckViewMode === 'quiz' ? 'active' : ''}`}
                  onClick={() => setDeckViewMode('quiz')}
                >
                  <HelpCircle size={15} />
                  <span>Quiz Mode</span>
                </button>
              </div>

              {noteLoading ? (
                <div className="deck-loading-box">
                  <div className="spinner" />
                  <p>Fetching 3D flashcards from Firestore...</p>
                </div>
              ) : selectedNote ? (
                <>
                  {deckViewMode === 'flashcards' ? (
                    <>
                      <FlashcardViewer cards={selectedNote.flashcards || []} />
                      <div className="start-quiz-prompt-bar glass-panel">
                        <div className="prompt-info">
                          <Sparkles size={16} className="sparkle-accent" />
                          <span>Ready to test what you’ve learned from these notes?</span>
                        </div>
                        <button
                          type="button"
                          className="btn-primary start-quiz-cta-btn"
                          onClick={() => setDeckViewMode('quiz')}
                        >
                          <Play size={14} />
                          <span>Start Quiz</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <QuizMode
                      noteId={selectedNoteId}
                      noteTitle={selectedNote.title}
                      userLevel={selectedNote.userLevel || 'Medium'}
                      onQuizCompleted={fetchQuizStats}
                      onBackToDeck={() => setDeckViewMode('flashcards')}
                    />
                  )}

                  <NotesChat noteId={selectedNoteId} noteTitle={selectedNote.title} />
                </>
              ) : (
                <p className="error-text">Failed to load cards for this deck.</p>
              )}
            </div>
          )}

          {/* TAB 4: AI STUDY SETTINGS */}
          {activeTab === 'settings' && (
            <StudySettings difficulty={globalDifficulty} setDifficulty={setGlobalDifficulty} />
          )}
        </div>

        {/* Global Footer */}
        <footer className="global-footer">
          <p>© 2026 Intelligent Study Co. | AI Flashcard Engine | Powered by Google Gemini 3.6 Flash</p>
        </footer>
      </main>
    </div>
  )
}

function AppContent() {
  const { currentUser } = useAuth()

  if (!currentUser) {
    return <AuthScreen />
  }

  return <MainWorkspace />
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}