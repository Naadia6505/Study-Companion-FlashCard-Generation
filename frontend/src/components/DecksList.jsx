import { useState } from 'react'
import { Layers, Trash2, Search, Calendar, Plus, BookOpen, AlertTriangle } from 'lucide-react'
import { getCardCount } from '../utils/deckUtils'
import './DecksList.css'

function DecksList({ notes = [], loading = false, error = false, onSelectNote, onDeleteNote, onNavigateUpload }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [deleteTargetId, setDeleteTargetId] = useState(null)

  const filteredNotes = notes.filter((note) =>
    (note.title || 'Untitled Deck').toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleDeleteConfirm = () => {
    if (deleteTargetId && onDeleteNote) {
      onDeleteNote(deleteTargetId)
      setDeleteTargetId(null)
    }
  }

  if (loading) {
    return (
      <div className="decks-loading-grid">
        <div className="skeleton-deck-card glass-panel" />
        <div className="skeleton-deck-card glass-panel" />
        <div className="skeleton-deck-card glass-panel" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="decks-status-card glass-panel">
        <p className="decks-status-error">Couldn't load study decks. Please check backend connection.</p>
      </div>
    )
  }

  return (
    <div className="decks-workspace">
      {/* Header & Search Bar */}
      <div className="decks-workspace-header">
        <div>
          <h1 className="workspace-title">My Study Decks</h1>
          <p className="workspace-subtitle">Manage and review your AI-generated 3D flashcard decks</p>
        </div>

        <button className="btn-primary" onClick={onNavigateUpload}>
          <Plus size={18} />
          <span>New Flashcard Deck</span>
        </button>
      </div>

      {notes.length > 0 && (
        <div className="decks-search-bar glass-panel">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search decks by subject or title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <span className="search-count">{filteredNotes.length} found</span>
          )}
        </div>
      )}

      {/* Decks Grid */}
      {filteredNotes.length === 0 ? (
        <div className="empty-decks-state glass-panel">
          <div className="empty-icon-circle">
            <Layers size={36} />
          </div>
          <h3>{searchTerm ? 'No matching decks found' : 'No study decks created yet'}</h3>
          <p>
            {searchTerm
              ? `No decks matched "${searchTerm}". Try a different search.`
              : 'Upload handwritten notes or study sheets to let Gemini generate your first 3D card deck.'}
          </p>
          {!searchTerm && (
            <button className="btn-primary" onClick={onNavigateUpload}>
              <Plus size={16} />
              <span>Create First Deck</span>
            </button>
          )}
        </div>
      ) : (
        <div className="decks-grid">
          {filteredNotes.map((note) => {
            const cardCount = getCardCount(note)
            const level = note.userLevel || 'Medium'

            return (
              <div
                key={note.id}
                className="deck-item-card glass-panel glass-panel-hover"
                onClick={() => onSelectNote(note.id)}
              >
                {/* 3D Visual Card Stack Preview */}
                <div className="deck-visual-stage">
                  <div className="layer-3" />
                  <div className="layer-2" />
                  <div className="layer-1">
                    <BookOpen size={24} className="deck-stage-icon" />
                    <span className="deck-stage-badge">{cardCount} Cards</span>
                  </div>
                </div>

                {/* Info & Metadata */}
                <div className="deck-item-body">
                  <div className="deck-item-meta">
                    <span className={`badge badge-${level.toLowerCase()}`}>{level}</span>
                    <span className="deck-date-text">
                      <Calendar size={12} />
                      {note.createdAt ? new Date(note.createdAt).toLocaleDateString() : 'Recent'}
                    </span>
                  </div>

                  <h3 className="deck-item-title">{note.title || 'Untitled Deck'}</h3>
                  
                  {note.rawText && (
                    <p className="deck-rawtext-snippet">
                      {note.rawText.slice(0, 80)}{note.rawText.length > 80 ? '...' : ''}
                    </p>
                  )}

                  <div className="deck-item-footer">
                    <span className="study-action-label">Click to study 3D cards</span>
                    <button
                      className="deck-delete-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteTargetId(note.id)
                      }}
                      title="Delete deck"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Delete Confirmation Modal Overlay */}
      {deleteTargetId && (
        <div className="modal-overlay" onClick={() => setDeleteTargetId(null)}>
          <div className="modal-content glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-circle">
              <AlertTriangle size={24} />
            </div>
            <h3>Delete Study Deck?</h3>
            <p>This action cannot be undone. All flashcards in this deck will be permanently removed.</p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setDeleteTargetId(null)}>
                Cancel
              </button>
              <button className="btn-primary danger-btn" onClick={handleDeleteConfirm}>
                Delete Deck
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DecksList