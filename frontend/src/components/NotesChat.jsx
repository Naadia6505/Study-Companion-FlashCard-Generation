import { useState, useEffect, useRef } from 'react'
import { Sparkles, Send, Bot, User, AlertCircle, RefreshCw } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { useAuth } from '../context/AuthContext'
import './NotesChat.css'

const SUGGESTED_CHIPS = [
  'Summarize these notes',
  'What are the key terms?',
  'Explain the main concepts',
]

export default function NotesChat({ noteId, noteTitle }) {
  const { getIdToken } = useAuth()
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [error, setError] = useState(null)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  // Reset chat history strictly in React state when noteId changes
  useEffect(() => {
    setMessages([])
    setInput('')
    setError(null)
    setIsThinking(false)
  }, [noteId])

  // Scroll to bottom when messages update or thinking state activates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isThinking])

  const handleSend = async (questionOverride) => {
    const rawQuestion = (typeof questionOverride === 'string' ? questionOverride : input).trim()
    if (!rawQuestion || isThinking) return

    // Cap at 500 characters
    const query = rawQuestion.slice(0, 500)
    setInput('')
    setError(null)

    // Append user message to React state
    const userMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: query,
    }

    // Capture current history for the API call (up to 6 previous messages)
    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }))

    setMessages((prev) => [...prev, userMessage])
    setIsThinking(true)

    try {
      const token = await getIdToken()
      const response = await fetch(`http://localhost:5000/notes/${noteId}/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          question: query,
          history: historyPayload,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        if (response.status === 429) {
          throw new Error(
            errorData.error ||
              'Rate limit reached: You can ask up to 20 questions per minute. Please pause for a moment.'
          )
        } else if (response.status === 503) {
          throw new Error(
            errorData.error || 'The AI service is busy, please try again in a moment'
          )
        } else if (response.status === 403) {
          throw new Error('Access denied: You do not have permission to view or query this deck.')
        } else if (response.status === 404) {
          throw new Error('This study deck could not be found.')
        } else {
          throw new Error(
            errorData.error || 'Failed to get an answer from your notes. Please try again.'
          )
        }
      }

      const data = await response.json()
      const modelMessage = {
        id: `model-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: data.answer || "I couldn't find that in your notes",
      }

      setMessages((prev) => [...prev, modelMessage])
    } catch (err) {
      console.error('NotesChat Error:', err)
      setError(err.message || 'An unexpected error occurred. Please try asking again.')
    } finally {
      setIsThinking(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="notes-chat-card">
      {/* Header */}
      <div className="notes-chat-header">
        <div className="chat-title-group">
          <div className="chat-icon-container">
            <Sparkles size={18} className="chat-sparkle-icon" />
          </div>
          <div>
            <h3 className="chat-main-title">Ask Your Notes</h3>
            <p className="chat-deck-subtitle">
              Answers are generated strictly using{' '}
              <span className="deck-name-highlight">
                {noteTitle ? `"${noteTitle}"` : 'this deck'}
              </span>
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            className="chat-clear-btn"
            onClick={() => setMessages([])}
            title="Reset in-memory chat"
          >
            <RefreshCw size={13} />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Suggested Question Chips */}
      <div className="chat-chips-section">
        <span className="chips-label">Suggestions:</span>
        <div className="chips-row">
          {SUGGESTED_CHIPS.map((chip, idx) => (
            <button
              key={idx}
              type="button"
              className="suggestion-chip"
              onClick={() => handleSend(chip)}
              disabled={isThinking}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Message List */}
      <div className="chat-message-list">
        {messages.length === 0 ? (
          <div className="chat-empty-view">
            <Bot size={34} className="empty-state-icon" />
            <h4 className="empty-state-heading">What would you like to know?</h4>
            <p className="empty-state-text">
              Ask anything about your notes. Gemini will answer using only this deck’s text, and will let you know if the answer isn’t in your notes.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-bubble-row ${msg.role === 'user' ? 'row-user' : 'row-model'}`}
            >
              <div className="bubble-avatar" aria-hidden="true">
                {msg.role === 'user' ? <User size={14} /> : <Bot size={14} />}
              </div>
              <div className="bubble-content">
                <span className="bubble-role-label">
                  {msg.role === 'user' ? 'You' : 'Notes Assistant'}
                </span>
                {msg.role === 'user' ? (
                  <p className="bubble-text">{msg.text}</p>
                ) : (
                  <div className="bubble-text markdown-content">
                    <ReactMarkdown
                      components={{
                        a: ({ node, ...props }) => (
                          <a {...props} target="_blank" rel="noopener noreferrer" />
                        ),
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {/* Thinking Indicator State */}
        {isThinking && (
          <div className="chat-bubble-row row-model">
            <div className="bubble-avatar" aria-hidden="true">
              <Bot size={14} />
            </div>
            <div className="bubble-content thinking-bubble">
              <span className="bubble-role-label">Notes Assistant</span>
              <div className="thinking-row">
                <span className="thinking-label">Thinking…</span>
                <div className="thinking-dots">
                  <span className="dot dot-1" />
                  <span className="dot dot-2" />
                  <span className="dot dot-3" />
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Friendly Error Message */}
      {error && (
        <div className="chat-error-alert" role="alert">
          <AlertCircle size={16} className="error-alert-icon" />
          <span className="error-alert-text">{error}</span>
          <button
            type="button"
            className="error-dismiss-btn"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Chat Input Bar */}
      <form
        className="chat-input-form"
        onSubmit={(e) => {
          e.preventDefault()
          handleSend()
        }}
      >
        <div className="input-box-wrapper">
          <input
            ref={inputRef}
            type="text"
            className="chat-text-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your notes... (max 500 chars)"
            maxLength={500}
            disabled={isThinking}
          />
          <span className="char-count-tag" aria-label={`${input.length} of 500 characters`}>
            {input.length}/500
          </span>
        </div>
        <button
          type="submit"
          className="chat-submit-btn"
          disabled={!input.trim() || isThinking}
          title="Send Question"
          aria-label="Send question"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  )
}
