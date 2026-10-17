import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Play,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Award,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Calendar,
  Layers,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import './QuizMode.css'

export default function QuizMode({
  noteId,
  noteTitle,
  userLevel = 'Medium',
  onQuizCompleted,
  onBackToDeck,
}) {
  const { getIdToken } = useAuth()

  // Views: 'intro' | 'loading' | 'active' | 'result'
  const [view, setView] = useState('intro')
  const [questions, setQuestions] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState(null)
  const [isAnswered, setIsAnswered] = useState(false)
  const [answers, setAnswers] = useState([])
  const [error, setError] = useState(null)

  // Quiz Options
  const [questionCount, setQuestionCount] = useState(10)
  const [isTimerEnabled, setIsTimerEnabled] = useState(false)
  const [timerSeconds, setTimerSeconds] = useState(30)

  // Past scores & auto-save state
  const [pastScores, setPastScores] = useState([])
  const [loadingScores, setLoadingScores] = useState(true)
  const [autoSaved, setAutoSaved] = useState(false)
  const [saveError, setSaveError] = useState(null)

  // Fetch past quiz scores for this deck
  const fetchPastScores = useCallback(async () => {
    if (!noteId) return
    setLoadingScores(true)
    try {
      const token = await getIdToken()
      const res = await fetch(`http://localhost:5000/notes/${noteId}/quiz-results`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error('Failed to load past quiz scores')
      const data = await res.json()
      setPastScores(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error loading past quiz scores:', err)
    } finally {
      setLoadingScores(false)
    }
  }, [noteId, getIdToken])

  useEffect(() => {
    fetchPastScores()
  }, [fetchPastScores])

  // Save quiz result automatically to Firestore
  const saveResult = useCallback(
    async (finalScore, totalQuestions, weakTopicsList) => {
      setAutoSaved(false)
      setSaveError(null)
      try {
        const token = await getIdToken()
        const res = await fetch(`http://localhost:5000/notes/${noteId}/quiz-results`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            score: finalScore,
            total: totalQuestions,
            weakTopics: weakTopicsList,
          }),
        })

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          throw new Error(errData.error || 'Failed to record quiz result.')
        }

        setAutoSaved(true)
        fetchPastScores()
        if (onQuizCompleted) onQuizCompleted()
      } catch (err) {
        console.error('Error auto-saving quiz result:', err)
        setSaveError(err.message || 'Could not save score automatically.')
      }
    },
    [noteId, getIdToken, fetchPastScores, onQuizCompleted]
  )

  // Start generating quiz questions
  const handleStartQuiz = async () => {
    setView('loading')
    setError(null)
    setQuestions([])
    setCurrentIndex(0)
    setAnswers([])
    setSelectedOption(null)
    setIsAnswered(false)
    setAutoSaved(false)
    setSaveError(null)

    try {
      const token = await getIdToken()
      const res = await fetch(`http://localhost:5000/notes/${noteId}/quiz`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ count: questionCount }),
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        if (res.status === 429) {
          throw new Error('Rate limit exceeded: You can generate up to 10 quizzes per minute. Please wait a moment.')
        } else if (res.status === 503) {
          throw new Error(errData.error || 'The AI service is busy, please try again in a moment')
        } else if (res.status === 403) {
          throw new Error('Access denied: You do not have permission to quiz this deck.')
        } else if (res.status === 404) {
          throw new Error('Study note was not found.')
        } else {
          throw new Error(errData.error || 'Failed to generate quiz. Please try again.')
        }
      }

      const data = await res.json()
      if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('No quiz questions could be generated from these notes. Please ensure the note has enough text.')
      }

      setQuestions(data.questions)
      setCurrentIndex(0)
      setTimerSeconds(30)
      setView('active')
    } catch (err) {
      console.error('Quiz generation error:', err)
      setError(err.message || 'Unable to generate quiz at this time.')
      setView('intro')
    }
  }

  // Timer countdown hook for active question
  useEffect(() => {
    if (view !== 'active' || !isTimerEnabled || isAnswered) return

    const timer = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          // Timeout occurred
          handleAnswerSelect(null, true)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [view, isTimerEnabled, isAnswered, currentIndex])

  // Handle option selection
  const handleAnswerSelect = (optionIdx, timedOut = false) => {
    if (isAnswered) return

    const currentQ = questions[currentIndex]
    if (!currentQ) return

    const isCorrect = !timedOut && optionIdx === currentQ.correctIndex

    setSelectedOption(timedOut ? -1 : optionIdx)
    setIsAnswered(true)

    const answerRecord = {
      questionIndex: currentIndex,
      question: currentQ.question,
      options: currentQ.options,
      correctIndex: currentQ.correctIndex,
      selectedOption: timedOut ? -1 : optionIdx,
      isCorrect,
      timedOut,
      topic: currentQ.topic || 'General',
      explanation: currentQ.explanation,
    }

    setAnswers((prev) => [...prev, answerRecord])
  }

  // Move to next question or show results
  const handleNextQuestion = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1)
      setSelectedOption(null)
      setIsAnswered(false)
      setTimerSeconds(30)
    } else {
      // Quiz complete!
      const totalScore = answers.filter((a) => a.isCorrect).length
      const totalQ = questions.length
      const weakTopics = Array.from(
        new Set(
          answers
            .filter((a) => !a.isCorrect)
            .map((a) => a.topic)
            .filter(Boolean)
        )
      )

      setView('result')
      saveResult(totalScore, totalQ, weakTopics)
    }
  }

  // Keyboard navigation: Enter or Space advances when answered
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (view === 'active' && isAnswered) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleNextQuestion()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [view, isAnswered, currentIndex, questions.length])

  // Current active question
  const currentQ = questions[currentIndex]
  const progressPercent = questions.length > 0 ? Math.round(((currentIndex + (isAnswered ? 1 : 0)) / questions.length) * 100) : 0

  // Final results metrics
  const finalScore = answers.filter((a) => a.isCorrect).length
  const totalCount = questions.length
  const finalPercentage = totalCount > 0 ? Math.round((finalScore / totalCount) * 100) : 0
  const wrongAnswers = answers.filter((a) => !a.isCorrect)

  return (
    <div className="quiz-mode-card glass-panel-3d">
      {/* ---------- 1. INTRO / START SCREEN ---------- */}
      {view === 'intro' && (
        <div className="quiz-intro-view">
          <div className="quiz-intro-header">
            <div className="quiz-header-badge">
              <Sparkles size={16} />
              <span>AI Quiz Engine</span>
            </div>
            <h2 className="quiz-intro-title">Quiz Mode: {noteTitle || 'Study Deck'}</h2>
            <p className="quiz-intro-subtitle">
              Test your knowledge with multiple-choice questions synthesized directly from your notes at the{' '}
              <strong className="level-highlight">{userLevel}</strong> difficulty level.
            </p>
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* Configuration Box */}
          <div className="quiz-settings-box">
            <div className="setting-control-group">
              <label htmlFor="question-count-select" className="setting-label">
                Number of Questions:
              </label>
              <div className="count-chips">
                {[5, 10, 15, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`count-chip ${questionCount === num ? 'active' : ''}`}
                    onClick={() => setQuestionCount(num)}
                  >
                    {num} Questions
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-control-group timer-toggle-group">
              <div className="timer-label-box">
                <Clock size={16} className="timer-icon" />
                <span className="setting-label">Timer Mode:</span>
                <span className="timer-desc">(30 seconds per question)</span>
              </div>
              <button
                type="button"
                className={`timer-toggle-btn ${isTimerEnabled ? 'active' : ''}`}
                onClick={() => setIsTimerEnabled((prev) => !prev)}
                aria-pressed={isTimerEnabled}
              >
                <span className="toggle-indicator" />
                <span>{isTimerEnabled ? 'Enabled' : 'Disabled'}</span>
              </button>
            </div>
          </div>

          {/* Start Button */}
          <div className="quiz-intro-actions">
            <button className="btn-primary start-quiz-hero-btn" onClick={handleStartQuiz}>
              <Play size={18} />
              <span>Start Quiz</span>
            </button>
            {onBackToDeck && (
              <button className="btn-secondary" onClick={onBackToDeck}>
                <Layers size={16} />
                <span>Return to Flashcards</span>
              </button>
            )}
          </div>

          {/* Past Scores History for this Deck */}
          <div className="quiz-history-section">
            <div className="history-header">
              <Calendar size={16} />
              <h3>Past Quiz Scores</h3>
            </div>

            {loadingScores ? (
              <p className="history-loading-text">Loading past quiz attempts...</p>
            ) : pastScores.length === 0 ? (
              <div className="history-empty-card">
                <p>No quiz attempts recorded for this deck yet. Press "Start Quiz" above to take your first test!</p>
              </div>
            ) : (
              <div className="history-scores-list">
                {pastScores.map((attempt) => {
                  const pct = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0
                  const isHigh = pct >= 80
                  const isMed = pct >= 60 && pct < 80

                  return (
                    <div key={attempt.id} className="history-score-item">
                      <div className="score-item-date">
                        <span className="date-text">
                          {attempt.createdAt
                            ? new Date(attempt.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Recent Attempt'}
                        </span>
                        {attempt.weakTopics && attempt.weakTopics.length > 0 && (
                          <div className="weak-topics-pills">
                            <span className="weak-label">Review:</span>
                            {attempt.weakTopics.slice(0, 3).map((topic, i) => (
                              <span key={i} className="weak-topic-tag">
                                {topic}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="score-badge-wrapper">
                        <span className={`score-badge ${isHigh ? 'badge-high' : isMed ? 'badge-med' : 'badge-low'}`}>
                          {attempt.score} / {attempt.total} ({pct}%)
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------- 2. LOADING STATE ---------- */}
      {view === 'loading' && (
        <div className="quiz-loading-view">
          <div className="quiz-spinner-box">
            <div className="quiz-spinner" />
            <Sparkles size={24} className="spinner-sparkle" />
          </div>
          <h3>Generating Your Quiz with Gemini...</h3>
          <p>
            Reading your deck’s notes and structuring {questionCount} multiple-choice questions tailored to your{' '}
            <strong>{userLevel}</strong> study level.
          </p>
        </div>
      )}

      {/* ---------- 3. ACTIVE QUIZ QUESTION ---------- */}
      {view === 'active' && currentQ && (
        <div className="quiz-active-view">
          {/* Top Progress & Timer Bar */}
          <div className="active-quiz-header">
            <div className="quiz-progress-meta">
              <span className="q-counter">
                Question <strong>{currentIndex + 1}</strong> of <strong>{questions.length}</strong>
              </span>
              {currentQ.topic && <span className="topic-pill">{currentQ.topic}</span>}
            </div>

            {isTimerEnabled && (
              <div className={`timer-clock-badge ${timerSeconds <= 5 ? 'timer-urgent' : ''}`}>
                <Clock size={16} />
                <span>{timerSeconds}s</span>
              </div>
            )}
          </div>

          <div className="quiz-progress-track">
            <div className="quiz-progress-bar" style={{ width: `${progressPercent}%` }} />
          </div>

          {/* Question Text */}
          <div className="quiz-question-box">
            <h3 className="question-text">{currentQ.question}</h3>
          </div>

          {/* Option Buttons */}
          <div className="quiz-options-grid">
            {currentQ.options.map((optionText, optIdx) => {
              const isSelected = selectedOption === optIdx
              const isCorrectAnswer = optIdx === currentQ.correctIndex

              let btnClass = 'quiz-option-btn'
              if (isAnswered) {
                if (isSelected && isCorrectAnswer) {
                  btnClass += ' option-correct'
                } else if (isSelected && !isCorrectAnswer) {
                  btnClass += ' option-incorrect'
                } else if (isCorrectAnswer) {
                  btnClass += ' option-revealed'
                } else {
                  btnClass += ' option-dimmed'
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  className={btnClass}
                  onClick={() => handleAnswerSelect(optIdx)}
                  disabled={isAnswered}
                >
                  <span className="option-letter">{String.fromCharCode(65 + optIdx)}</span>
                  <span className="option-text">{optionText}</span>
                  {isAnswered && isCorrectAnswer && <CheckCircle2 size={18} className="option-state-icon icon-check" />}
                  {isAnswered && isSelected && !isCorrectAnswer && (
                    <XCircle size={18} className="option-state-icon icon-cross" />
                  )}
                </button>
              )
            })}
          </div>

          {/* Explanation & Next Button Card */}
          {isAnswered && (
            <div className={`explanation-feedback-card ${selectedOption === currentQ.correctIndex ? 'feedback-correct' : 'feedback-incorrect'}`}>
              <div className="feedback-status-header">
                {selectedOption === currentQ.correctIndex ? (
                  <>
                    <CheckCircle2 size={20} className="status-icon" />
                    <h4>Correct!</h4>
                  </>
                ) : selectedOption === -1 ? (
                  <>
                    <Clock size={20} className="status-icon" />
                    <h4>Time’s Up!</h4>
                  </>
                ) : (
                  <>
                    <XCircle size={20} className="status-icon" />
                    <h4>Incorrect</h4>
                  </>
                )}
              </div>

              <p className="explanation-body-text">{currentQ.explanation}</p>

              <div className="feedback-actions">
                <button className="btn-primary next-question-btn" onClick={handleNextQuestion}>
                  <span>{currentIndex + 1 < questions.length ? 'Next Question' : 'View Results'}</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------- 4. RESULT SCREEN ---------- */}
      {view === 'result' && (
        <div className="quiz-result-view">
          <div className="result-header">
            <Award size={48} className="result-trophy-icon" />
            <h2 className="result-title">Quiz Completed!</h2>
            <p className="result-deck-name">{noteTitle || 'Study Deck'}</p>
          </div>

          {/* Hero Score Showcase */}
          <div className="score-hero-card">
            <div className="score-large-circle">
              <span className="score-number">
                {finalScore} <span className="score-slash">/</span> {totalCount}
              </span>
              <span className="score-percentage">{finalPercentage}%</span>
            </div>

            <div className="score-remarks">
              <h3>
                {finalPercentage >= 90
                  ? 'Mastery Achieved!'
                  : finalPercentage >= 75
                  ? 'Great Job!'
                  : finalPercentage >= 50
                  ? 'Good Effort!'
                  : 'Keep Practicing!'}
              </h3>
              <p>
                {finalPercentage >= 80
                  ? 'You demonstrated strong comprehension of these study notes.'
                  : 'Review the explanations below and flip through your flashcards to solidify these concepts.'}
              </p>
              {autoSaved && (
                <div className="auto-save-tag">
                  <CheckCircle2 size={14} />
                  <span>Score saved to progress history</span>
                </div>
              )}
              {saveError && <span className="auto-save-error">{saveError}</span>}
            </div>
          </div>

          {/* Questions Answered Wrongly Review */}
          <div className="wrong-answers-section">
            <h3 className="section-heading">
              {wrongAnswers.length === 0 ? 'Review' : `Review Missed Questions (${wrongAnswers.length})`}
            </h3>

            {wrongAnswers.length === 0 ? (
              <div className="perfect-score-card">
                <CheckCircle2 size={32} className="perfect-icon" />
                <h4>Flawless Quiz!</h4>
                <p>You answered all {totalCount} questions correctly. You have mastered this deck’s core concepts.</p>
              </div>
            ) : (
              <div className="wrong-items-list">
                {wrongAnswers.map((item, idx) => (
                  <div key={idx} className="wrong-item-card">
                    <div className="wrong-item-header">
                      <span className="wrong-item-q-index">Question {item.questionIndex + 1}</span>
                      {item.topic && <span className="wrong-item-topic">{item.topic}</span>}
                    </div>

                    <p className="wrong-item-question">{item.question}</p>

                    <div className="wrong-item-answers-box">
                      <div className="your-choice-row">
                        <span className="choice-label label-incorrect">Your Answer:</span>
                        <span className="choice-text text-incorrect">
                          {item.timedOut ? 'Timed out (No answer given)' : item.options[item.selectedOption] || 'None'}
                        </span>
                      </div>

                      <div className="correct-choice-row">
                        <span className="choice-label label-correct">Correct Answer:</span>
                        <span className="choice-text text-correct">{item.options[item.correctIndex]}</span>
                      </div>
                    </div>

                    <div className="wrong-item-explanation">
                      <span className="exp-label">Explanation:</span>
                      <p>{item.explanation}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="result-actions-bar">
            <button className="btn-primary" onClick={handleStartQuiz}>
              <RotateCcw size={16} />
              <span>Retry Quiz</span>
            </button>
            <button className="btn-secondary" onClick={() => setView('intro')}>
              <Calendar size={16} />
              <span>View Past Scores</span>
            </button>
            {onBackToDeck && (
              <button className="btn-secondary" onClick={onBackToDeck}>
                <ArrowLeft size={16} />
                <span>Back to Deck</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
