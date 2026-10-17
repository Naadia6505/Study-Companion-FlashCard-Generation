import { LayoutDashboard, Layers, UploadCloud, Sliders, Sparkles, X, LogOut, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import './Sidebar.css'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'decks', label: 'My Decks', icon: Layers },
  { id: 'upload', label: 'Upload Notes', icon: UploadCloud },
  { id: 'settings', label: 'AI Study Settings', icon: Sliders },
]

function Sidebar({ activeTab, onTabChange, isMobileOpen, setIsMobileOpen, deckCount = 0 }) {
  const { currentUser, logout } = useAuth()

  const handleNavClick = (id) => {
    onTabChange(id)
    if (setIsMobileOpen) setIsMobileOpen(false)
  }

  const handleLogout = async () => {
    try {
      await logout()
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  // Determine user display info
  const displayName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User'
  const email = currentUser?.email || ''
  const avatarUrl = currentUser?.photoURL
  const avatarInitial = displayName.charAt(0).toUpperCase()

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div className="sidebar-backdrop" onClick={() => setIsMobileOpen(false)} />
      )}

      <aside className={`sidebar ${isMobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-logo">
            <div className="brand-icon-wrapper">
              <Sparkles className="brand-icon" size={20} />
            </div>
            <div className="brand-text">
              <span className="brand-title">Intelligent Study</span>
              <span className="brand-subtitle">AI Learning Platform</span>
            </div>
          </div>
          {isMobileOpen && (
            <button className="mobile-close-btn" onClick={() => setIsMobileOpen(false)} aria-label="Close menu">
              <X size={20} />
            </button>
          )}
        </div>

        <div className="sidebar-section-label">NAVIGATION</div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleNavClick(item.id)}
              >
                <div className="nav-icon-container">
                  <Icon size={18} />
                </div>
                <span className="nav-label">{item.label}</span>
                {item.id === 'decks' && deckCount > 0 && (
                  <span className="nav-badge">{deckCount}</span>
                )}
                {isActive && <div className="nav-active-pill" />}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          {/* User Profile Card */}
          {currentUser && (
            <div className="user-profile-card">
              <div className="user-info-row">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="user-avatar-img" />
                ) : (
                  <div className="user-avatar-fallback">
                    <span>{avatarInitial}</span>
                  </div>
                )}
                <div className="user-details-text">
                  <span className="user-display-name">{displayName}</span>
                  <span className="user-email-text" title={email}>{email}</span>
                </div>
              </div>
              <button className="user-logout-btn" onClick={handleLogout} title="Log Out">
                <LogOut size={16} />
                <span>Log Out</span>
              </button>
            </div>
          )}

          <div className="ai-status-card">
            <div className="status-indicator">
              <span className="pulse-dot" />
              <span className="status-text">Gemini 3.6 Flash Active</span>
            </div>
            <p className="status-subtext">OCR & Synthesis engine operational</p>
          </div>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
