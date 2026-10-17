import { useState, useEffect, useCallback, useRef } from 'react'
import { ChevronLeft, ChevronRight, RotateCw, Shuffle, HelpCircle, CheckCircle2 } from 'lucide-react'
import './FlashCardViewer.css'

function FlashcardViewer({ cards: initialCards = [] }) {
  const [cards, setCards] = useState(initialCards)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const cardRef = useRef(null)

  // Keep internal card list in sync if prop changes
  useEffect(() => {
    setCards(initialCards)
    setIndex(0)
    setFlipped(false)
  }, [initialCards])

  const cardCount = cards.length
  const currentCard = cards[index] || null

  const handleNext = useCallback(() => {
    if (cardCount === 0) return
    setFlipped(false)
    setIndex((prev) => (prev + 1) % cardCount)
  }, [cardCount])

  const handlePrev = useCallback(() => {
    if (cardCount === 0) return
    setFlipped(false)
    setIndex((prev) => (prev - 1 + cardCount) % cardCount)
  }, [cardCount])

  const handleFlip = useCallback(() => {
    setFlipped((prev) => !prev)
  }, [])

  const handleShuffle = useCallback(() => {
    if (cardCount <= 1) return
    setFlipped(false)
    setCards((prevCards) => {
      const shuffled = [...prevCards]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
      return shuffled
    })
    setIndex(0)
  }, [cardCount])

  // Mouse tilt effect calculation
  const handleMouseMove = (e) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left - rect.width / 2
    const y = e.clientY - rect.top - rect.height / 2
    // Limit tilt angle to max +/- 12 degrees
    const rotateX = (-y / (rect.height / 2)) * 10
    const rotateY = (x / (rect.width / 2)) * 10
    setTilt({ x: rotateX, y: rotateY })
  }

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 })
  }

  // Keyboard navigation listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowRight') handleNext()
      if (e.key === 'ArrowLeft') handlePrev()
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault()
        handleFlip()
      }
      if (e.key === 's' || e.key === 'S') handleShuffle()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleNext, handlePrev, handleFlip, handleShuffle])

  if (!cards || cardCount === 0 || !currentCard) {
    return (
      <div className="empty-viewer-state glass-panel">
        <p>No flashcards available in this deck.</p>
      </div>
    )
  }

  const progressPercent = Math.round(((index + 1) / cardCount) * 100)

  return (
    <div className="flashcard-viewer-wrapper">
      {/* Top Header Controls & Progress */}
      <div className="viewer-header-bar">
        <div className="progress-info">
          <span className="card-counter-text">
            Card <strong>{String(index + 1).padStart(2, '0')}</strong> of <strong>{String(cardCount).padStart(2, '0')}</strong>
          </span>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>

        <button className="btn-secondary shuffle-btn" onClick={handleShuffle} title="Shuffle Deck (Press S)">
          <Shuffle size={16} />
          <span>Shuffle</span>
        </button>
      </div>

      {/* 3D Physical Flashcard Stack */}
      <div className="viewer-3d-stage">
        {/* Background Stack Pseudo-Cards */}
        <div className="deck-stack-card stack-layer-2" />
        <div className="deck-stack-card stack-layer-1" />

        {/* Outer Mouse-Tilt Container */}
        <div
          ref={cardRef}
          className="card-tilt-container"
          style={{
            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleFlip}
        >
          {/* Inner 3D Flip Container */}
          <div className={`flip-card-inner ${flipped ? 'is-flipped' : ''}`}>
            {/* Front Surface (Question) */}
            <div className="card-face card-face-front">
              <div className="card-face-header">
                <span className="face-label question-label">
                  <HelpCircle size={14} /> QUESTION
                </span>
                <span className="flip-hint-badge">Click or press Space to flip</span>
              </div>
              <div className="card-content-body">
                <p className="card-text question-text">{currentCard.question}</p>
              </div>
              <div className="card-face-footer">
                <span className="flip-action-text">Touch / Click to reveal answer</span>
              </div>
            </div>

            {/* Back Surface (Answer) */}
            <div className="card-face card-face-back">
              <div className="card-face-header">
                <span className="face-label answer-label">
                  <CheckCircle2 size={14} /> ANSWER
                </span>
                <span className="flip-hint-badge">Answer Revealed</span>
              </div>
              <div className="card-content-body">
                <p className="card-text answer-text">{currentCard.answer}</p>
              </div>
              <div className="card-face-footer">
                <span className="flip-action-text">Touch / Click to return to question</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Controls Bar */}
      <div className="viewer-controls-bar">
        <button
          className="btn-secondary nav-arrow-btn"
          onClick={handlePrev}
          title="Previous Card (← Left Arrow)"
        >
          <ChevronLeft size={20} />
          <span>Prev</span>
        </button>

        <button className="btn-primary flip-trigger-btn" onClick={handleFlip}>
          <RotateCw size={18} className={flipped ? 'rotated-icon' : ''} />
          <span>{flipped ? 'Show Question' : 'Reveal Answer'}</span>
        </button>

        <button
          className="btn-secondary nav-arrow-btn"
          onClick={handleNext}
          title="Next Card (→ Right Arrow)"
        >
          <span>Next</span>
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  )
}

export default FlashcardViewer