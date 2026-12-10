import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useUI } from '../context/UIContext';
import { usePlayback } from '../context/PlaybackContext';
import { useAuth } from '../context/AuthContext';
import type { Theme, RightPanelMode } from '../types';
import { CookiesSettingsSection } from './settings/CookiesSettingsSection';
import {
  Settings, BookOpen, X, Palette, Volume2, Swords, LayoutList, LayoutGrid,
  ListMusic, Info, RotateCcw, LogOut, CheckCircle2, Play
} from 'lucide-react';

const THEME_OPTIONS: { id: Theme; name: string; sub: string; swatch: string; accent: string }[] = [
  { id: 'forest', name: 'Forest', sub: 'Emerald Tavern', swatch: '#405944', accent: '#86e59c' },
  { id: 'dark', name: 'Dark', sub: 'Deep Onyx', swatch: '#181818', accent: '#86e59c' },
  { id: 'light', name: 'Light', sub: 'Daylight Scroll', swatch: '#e6ece7', accent: '#1e7e34' }
];

export const SettingsModal: React.FC = () => {
  const {
    theme, setTheme, sfxEnabled, setSfxEnabled, leftCollapsed, setLeftCollapsed,
    rightCollapsed, setRightCollapsed, rightPanelMode, setRightPanelMode,
    isSettingsOpen, setIsSettingsOpen, startTutorial
  } = useUI();
  const { status, musicVolume, handleVolumeChange, sfxVolume, setSfxVolume } = usePlayback();
  const { user, logout } = useAuth();

  const [sfxViewMode, setSfxViewMode] = useState<'single' | 'double'>(() => {
    return (localStorage.getItem('sfx_view_mode') as 'single' | 'double') || 'single';
  });
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    const syncSfxView = () => {
      setSfxViewMode((localStorage.getItem('sfx_view_mode') as 'single' | 'double') || 'single');
    };
    window.addEventListener('sfx-view-mode-change', syncSfxView);
    return () => window.removeEventListener('sfx-view-mode-change', syncSfxView);
  }, []);

  if (!isSettingsOpen) return null;

  const handleClose = () => setIsSettingsOpen(false);

  const handleSfxLayoutChange = (mode: 'single' | 'double') => {
    setSfxViewMode(mode);
    localStorage.setItem('sfx_view_mode', mode);
    window.dispatchEvent(new CustomEvent('sfx-view-mode-change', { detail: mode }));
  };

  const handleResetAudioBalance = () => {
    handleVolumeChange(0.8, true);
    setSfxVolume(0.8);
    setResetMessage('Audio balance reset to 80% / 80%');
    setTimeout(() => setResetMessage(null), 2500);
  };

  const handleResetWorkspace = () => {
    setTheme('forest');
    setSfxEnabled(true);
    setLeftCollapsed(false);
    setRightCollapsed(false);
    setRightPanelMode('queue');
    handleSfxLayoutChange('single');
    handleVolumeChange(0.8, true);
    setSfxVolume(0.8);
    setResetMessage('All workspace and audio settings restored to default');
    setTimeout(() => setResetMessage(null), 2500);
  };

  const musicPercent = Math.round((musicVolume ?? 0.8) * 100);
  const sfxPercent = Math.round((sfxVolume ?? 0.8) * 100);

  return createPortal(
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content settings-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="settings-modal-header">
          <div className="settings-header-title">
            <Settings size={18} className="settings-section-icon" />
            <span>Settings</span>
          </div>
          <button type="button" className="settings-close-btn" onClick={handleClose} title="Close (Esc)" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="settings-modal-body">
          {resetMessage && (
            <div className="settings-toast-banner">
              <CheckCircle2 size={15} />
              <span>{resetMessage}</span>
            </div>
          )}

          {/* Interactive Tutorial Launch Banner */}
          <div className="settings-tutorial-banner">
            <div className="settings-tutorial-banner-info">
              <div className="settings-tutorial-banner-icon">
                <BookOpen size={18} />
              </div>
              <div>
                <strong>Web Panel Interactive Guide</strong>
                <small>Take a quick interactive tour of De-Bit controls and chat commands</small>
              </div>
            </div>
            <button type="button" className="settings-tutorial-launch-btn" onClick={startTutorial}>
              <Play size={13} fill="currentColor" />
              <span>Start Tutorial</span>
            </button>
          </div>

          <section className="settings-section">
            <div className="settings-section-header">
              <Palette size={16} className="settings-section-icon" />
              <span>Appearance Theme</span>
            </div>
            <div className="settings-theme-grid">
              {THEME_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`settings-theme-card ${theme === item.id ? 'active' : ''}`}
                  onClick={() => setTheme(item.id)}
                >
                  <span className="settings-theme-swatch" style={{ backgroundColor: item.swatch, borderColor: item.accent }}>
                    <span className="settings-theme-dot" style={{ backgroundColor: item.accent }} />
                  </span>
                  <span className="settings-theme-info">
                    <strong>{item.name}</strong>
                    <small>{item.sub}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="settings-section">
            <div className="settings-section-header-row">
              <div className="settings-section-header">
                <Volume2 size={16} className="settings-section-icon" />
                <span>Audio &amp; Mixer Balance</span>
              </div>
              <button type="button" className="settings-inline-link" onClick={handleResetAudioBalance}>
                <RotateCcw size={13} />
                <span>Reset 80% / 80%</span>
              </button>
            </div>
            <div className="settings-control-card">
              <div className="settings-slider-row">
                <div className="settings-slider-label">
                  <span>Music Volume</span>
                  <strong className="settings-num-badge">{musicPercent}%</strong>
                </div>
                <input type="range" min="0" max="100" value={musicPercent} onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)} className="settings-range-input" />
              </div>
              {sfxEnabled && (
                <div className="settings-slider-row">
                  <div className="settings-slider-label">
                    <span>SFX Volume (Boost up to 200%)</span>
                    <strong className="settings-num-badge">{sfxPercent}%</strong>
                  </div>
                  <input type="range" min="0" max="200" value={sfxPercent} onChange={(e) => setSfxVolume(Number(e.target.value) / 100)} className="settings-range-input" />
                </div>
              )}
            </div>
          </section>

          <section className="settings-section">
            <div className="settings-section-header">
              <LayoutGrid size={16} className="settings-section-icon" />
              <span>Workspace &amp; Panels</span>
            </div>
            <div className="settings-control-card">
              <div className="settings-option-row">
                <div className="settings-option-text">
                  <strong>DM Soundboard (SFX Module)</strong>
                  <small>Hide SFX controls, sidebar tab, and drop zone when playing music only</small>
                </div>
                <div className="settings-segmented-group">
                  <button type="button" className={`settings-seg-btn ${sfxEnabled ? 'active' : ''}`} onClick={() => setSfxEnabled(true)}>
                    <Swords size={14} />
                    <span>Enabled</span>
                  </button>
                  <button type="button" className={`settings-seg-btn ${!sfxEnabled ? 'active' : ''}`} onClick={() => setSfxEnabled(false)}>
                    <span>Hidden</span>
                  </button>
                </div>
              </div>

              {sfxEnabled && (
                <div className="settings-option-row">
                  <div className="settings-option-text">
                    <strong>SFX Soundboard Layout</strong>
                    <small>Choose single-column list or compact 2-column grid</small>
                  </div>
                  <div className="settings-segmented-group">
                    <button type="button" className={`settings-seg-btn ${sfxViewMode === 'single' ? 'active' : ''}`} onClick={() => handleSfxLayoutChange('single')}>
                      <LayoutList size={14} />
                      <span>1 Column</span>
                    </button>
                    <button type="button" className={`settings-seg-btn ${sfxViewMode === 'double' ? 'active' : ''}`} onClick={() => handleSfxLayoutChange('double')}>
                      <LayoutGrid size={14} />
                      <span>2 Columns</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="settings-option-row">
                <div className="settings-option-text">
                  <strong>Active Right Sidebar Mode</strong>
                  <small>{sfxEnabled ? 'Switch between Queue, Track Info, and SFX' : 'Switch between Queue and Track Info'}</small>
                </div>
                <div className="settings-segmented-group">
                  {([
                    { mode: 'queue', label: 'Queue', icon: <ListMusic size={14} /> },
                    { mode: 'info', label: 'Info', icon: <Info size={14} /> },
                    ...(sfxEnabled ? [{ mode: 'sfx' as RightPanelMode, label: 'SFX', icon: <Swords size={14} /> }] : [])
                  ] as { mode: RightPanelMode; label: string; icon: React.ReactNode }[]).map((tab) => (
                    <button
                      key={tab.mode}
                      type="button"
                      className={`settings-seg-btn ${rightPanelMode === tab.mode && !rightCollapsed ? 'active' : ''}`}
                      onClick={() => { setRightPanelMode(tab.mode); setRightCollapsed(false); }}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-option-row">
                <div className="settings-option-text">
                  <strong>Sidebars Visibility</strong>
                  <small>Expand or collapse left and right sidebars</small>
                </div>
                <div className="settings-segmented-group">
                  <button type="button" className={`settings-seg-btn ${!leftCollapsed ? 'active' : ''}`} onClick={() => setLeftCollapsed(!leftCollapsed)}>
                    <span>Left: {leftCollapsed ? 'Hidden' : 'Open'}</span>
                  </button>
                  <button type="button" className={`settings-seg-btn ${!rightCollapsed ? 'active' : ''}`} onClick={() => setRightCollapsed(!rightCollapsed)}>
                    <span>Right: {rightCollapsed ? 'Hidden' : 'Open'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {user?.canManageCookies && <CookiesSettingsSection />}

          <section className="settings-section">
            <div className="settings-profile-strip">
              <div className="settings-profile-user">
                <img src={user?.avatar || '/debit_avatar_d20.svg'} alt={user?.username || 'User'} className="settings-profile-avatar" />
                <div className="settings-profile-meta">
                  <strong>{user?.username || 'Dungeon Master'}</strong>
                  <span className={`settings-voice-pill ${status.guildId ? 'connected' : ''}`}>
                    {status.guildId ? '● Voice Channel Active' : '○ Waiting for !join in Discord'}
                  </span>
                </div>
              </div>
              <div className="settings-profile-actions">
                <button type="button" className="settings-action-chip" onClick={handleResetWorkspace} title="Restore default local settings">
                  <RotateCcw size={14} />
                  <span>Reset Defaults</span>
                </button>
                <button type="button" className="settings-action-chip danger" onClick={logout} title="Log out of Discord account">
                  <LogOut size={14} />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>,
    document.body
  );
};
