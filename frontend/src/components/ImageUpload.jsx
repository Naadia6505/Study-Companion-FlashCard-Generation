import { useState, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { UploadCloud, FileText, Cpu, Layers, Sparkles, CheckCircle2, AlertCircle, RefreshCw, X } from 'lucide-react'
import './ImageUpload.css'

function ImageUpload({ onResult, defaultDifficulty = 'Medium' }) {
  const { getIdToken } = useAuth()
  const [isDragging, setIsDragging] = useState(false)
  const [preview, setPreview] = useState(null)
  const [status, setStatus] = useState('idle') // idle | extracting | reviewing | generating | error
  const [errorMessage, setErrorMessage] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [level, setLevel] = useState(defaultDifficulty)
  const [extractedText, setExtractedText] = useState('')
  const [fileName, setFileName] = useState('')
  const fileInputRef = useRef(null)

  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const extractText = async (file) => {
    setStatus('extracting')
    setErrorMessage('')
    try {
      const token = await getIdToken()
      const formData = new FormData()
      formData.append('image', file)

      const res = await fetch('http://localhost:5000/notes/extract', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      })

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        const msg = errorData.error || (res.status === 503 ? 'The AI service is busy, please try again in a moment' : 'Failed to extract text from notes.')
        throw new Error(msg)
      }

      const data = await res.json()
      setExtractedText(data.extractedText || '')
      setFileName(file.name.replace(/\.[^/.]+$/, ''))
      setStatus('reviewing')
    } catch (err) {
      console.error(err)
      setErrorMessage(err.message || 'Error uploading file. Please try another file.')
      setStatus('error')
    }
  }

  const confirmAndGenerate = async () => {
    if (!extractedText.trim()) {
      setErrorMessage('Extracted text cannot be empty.')
      return
    }
    setStatus('generating')
    setErrorMessage('')
    try {
      const token = await getIdToken()
      const res = await fetch('http://localhost:5000/notes/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          extractedText,
          userLevel: level,
          title: fileName || 'Untitled Study Deck',
        }),
      })

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        const msg = errorData.error || (res.status === 503 ? 'The AI service is busy, please try again in a moment' : 'Failed to generate flashcards.')
        throw new Error(msg)
      }

      const data = await res.json()
      setStatus('idle')
      setExtractedText('')
      setPreview(null)
      setSelectedFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      if (onResult) onResult(data)
    } catch (err) {
      console.error(err)
      setErrorMessage(err.message || 'Error generating flashcards from AI.')
      setStatus('reviewing')
    }
  }

  const cancelReview = () => {
    setStatus('idle')
    setExtractedText('')
    setPreview(null)
    setSelectedFile(null)
    setErrorMessage('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf']
  const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

  const handleFile = (file) => {
    if (!file) return

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setErrorMessage('Only JPG, PNG, or PDF files are supported.')
      setStatus('error')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage('File size exceeds the 10MB limit. Please upload a smaller file.')
      setStatus('error')
      return
    }

    setSelectedFile({
      name: file.name,
      size: file.size,
      type: file.type,
    })

    if (file.type === 'application/pdf') {
      setPreview(null)
    } else {
      setPreview(URL.createObjectURL(file))
    }

    extractText(file)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0])
    }
  }

  const handleChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0])
    }
    if (e.target) {
      e.target.value = ''
    }
  }

  const getActivePipelineStep = () => {
    if (status === 'extracting') return 1
    if (status === 'reviewing' || status === 'generating') return 2
    return 0
  }
  const activeStep = getActivePipelineStep()

  return (
    <div className="upload-workspace-container">
      <header className="workspace-header">
        <h1 className="workspace-title">Turn your notes into knowledge.</h1>
        <p className="workspace-subtitle">
          Upload your handwritten notes or study guides and let AI transform them into 3D interactive flashcards.
        </p>
      </header>

      <div className="pipeline-container glass-panel">
        <div className={`pipeline-step ${activeStep >= 0 ? 'active' : ''}`}>
          <div className="step-icon-wrapper">
            <FileText size={20} />
          </div>
          <span className="step-label">1. Upload Notes</span>
        </div>

        <div className={`pipeline-connector ${activeStep >= 1 ? 'active' : ''}`} />

        <div className={`pipeline-step ${activeStep >= 1 ? 'active' : ''}`}>
          <div className="step-icon-wrapper">
            <Cpu size={20} className={status === 'extracting' ? 'spinning-icon' : ''} />
          </div>
          <span className="step-label">2. AI OCR Processing</span>
        </div>

        <div className={`pipeline-connector ${activeStep >= 2 ? 'active' : ''}`} />

        <div className={`pipeline-step ${activeStep >= 2 ? 'active' : ''}`}>
          <div className="step-icon-wrapper">
            <Layers size={20} className={status === 'generating' ? 'pulse-icon' : ''} />
          </div>
          <span className="step-label">3. Flashcard Deck</span>
        </div>
      </div>

      {status === 'reviewing' || status === 'generating' ? (
        <div className="review-workspace glass-panel">
          <div className="review-header">
            <div className="review-title-group">
              <Sparkles size={20} className="icon-glow" />
              <h3>Review Extracted Text & Select Difficulty</h3>
            </div>
            <button className="icon-btn-cancel" onClick={cancelReview} disabled={status === 'generating'} title="Cancel review">
              <X size={18} />
            </button>
          </div>

          <p className="review-instruction">
            Gemini has extracted text from your notes. You can edit the text below before generating flashcards:
          </p>

          <textarea
            className="review-textarea"
            value={extractedText}
            onChange={(e) => setExtractedText(e.target.value)}
            rows={9}
            disabled={status === 'generating'}
            placeholder="Extracted text will appear here..."
          />

          <div className="level-selection-group">
            <span className="level-select-label">Target Difficulty:</span>
            <div className="level-buttons-row">
              {['Easy', 'Medium', 'Difficult'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`level-pill-btn ${level === lvl ? 'selected' : ''}`}
                  onClick={() => setLevel(lvl)}
                  disabled={status === 'generating'}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {errorMessage && (
            <div className="upload-error-banner" style={{ marginBottom: '14px' }}>
              <AlertCircle size={20} />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="review-actions">
            <button className="btn-secondary" onClick={cancelReview} disabled={status === 'generating'}>
              Cancel
            </button>
            <button className="btn-primary confirm-gen-btn" onClick={confirmAndGenerate} disabled={status === 'generating'}>
              {status === 'generating' ? (
                <>
                  <RefreshCw size={18} className="spinning-icon" />
                  <span>Synthesizing Flashcards...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  <span>Looks good, generate flashcards</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`upload-dropzone glass-panel ${isDragging ? 'dragging' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            ref={fileInputRef}
            onChange={handleChange}
            style={{ display: 'none' }}
          />

          {status === 'extracting' ? (
            <div className="upload-state-box">
              <div className="ai-loader-circle">
                <Cpu size={32} className="spinning-icon icon-glow" />
              </div>
              <p className="state-main-text">Reading notes with Gemini 3.6...</p>
              <p className="state-sub-text">Extracting formulas, definitions, and concepts</p>
            </div>
          ) : selectedFile?.type === 'application/pdf' ? (
            <div className="upload-state-box">
              <div className="pdf-preview-card">
                <div className="pdf-icon-wrapper">
                  <FileText size={32} className="pdf-icon" />
                  <span className="pdf-badge">PDF</span>
                </div>
                <div className="pdf-info">
                  <p className="pdf-filename" title={selectedFile.name}>{selectedFile.name}</p>
                  <span className="pdf-filesize">{formatFileSize(selectedFile.size)}</span>
                </div>
              </div>
              <p className="state-sub-text">Click or drop to replace file</p>
            </div>
          ) : preview ? (
            <div className="upload-state-box">
              <img src={preview} alt="Selected note preview" className="file-preview-img" />
              <p className="state-sub-text">Click or drop to replace image</p>
            </div>
          ) : (
            <div className="upload-state-box">
              <div className="upload-icon-circle">
                <UploadCloud size={36} />
              </div>
              <p className="state-main-text">Drag & drop your notes here — JPG, PNG or PDF</p>
              <p className="state-sub-text">Supports JPG, PNG, or PDF study notes & guides (max 10MB)</p>
              <button type="button" className="btn-secondary select-file-btn">
                Browse Files
              </button>
            </div>
          )}
        </div>
      )}

      {status === 'error' && (
        <div className="upload-error-banner">
          <AlertCircle size={20} />
          <span>{errorMessage || 'Something went wrong processing your note. Please try again.'}</span>
        </div>
      )}
    </div>
  )
}

export default ImageUpload