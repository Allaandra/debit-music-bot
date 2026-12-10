import React, { useState, useEffect, useCallback } from 'react';
import {
  Cookie, Plus, Trash2, Play, RotateCcw, Upload, CheckCircle2,
  AlertTriangle, Loader2, Power, ShieldCheck
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import type { CookiePoolSummary, CookieSlotInfo } from '../../types';

const STATUS_LABELS: Record<CookieSlotInfo['status'], string> = {
  active: 'Active',
  expiring: 'Expiring Soon',
  cooldown: 'Cooldown',
  expired: 'Expired',
  disabled: 'Disabled'
};

function formatDateShort(iso: string | null): string {
  if (!iso) return 'Session / Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const CookiesSettingsSection: React.FC = () => {
  const [summary, setSummary] = useState<CookiePoolSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newText, setNewText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busySlotId, setBusySlotId] = useState<string | null>(null);

  const loadPool = useCallback(async () => {
    try {
      setError(null);
      const data = await api.fetchCookiesPool();
      setSummary(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load YouTube cookie pool'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPool();
  }, [loadPool]);

  const notify = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = selectedFile || newText.trim();
    if (!payload) {
      notify(false, 'Upload a cookies .txt file or paste Netscape cookie text.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.uploadCookieSlot(newLabel, payload);
      setSummary(res.summary);
      setNewLabel('');
      setNewText('');
      setSelectedFile(null);
      setShowAddForm(false);
      notify(true, `Added cookie slot "${res.slot.label}" (${res.slot.authKeysActive}/${res.slot.authKeysTotal} auth keys).`);
    } catch (err) {
      notify(false, getApiErrorMessage(err, 'Failed to add cookie slot'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEnabled = async (slot: CookieSlotInfo) => {
    setBusySlotId(slot.id);
    try {
      const res = await api.updateCookieSlot(slot.id, { enabled: !slot.enabled });
      setSummary(res.summary);
    } catch (err) {
      notify(false, getApiErrorMessage(err, 'Failed to update slot'));
    } finally {
      setBusySlotId(null);
    }
  };

  const handleClearCooldown = async (slot: CookieSlotInfo) => {
    setBusySlotId(slot.id);
    try {
      const res = await api.updateCookieSlot(slot.id, { clearCooldown: true });
      setSummary(res.summary);
      notify(true, `Cleared cooldown for "${slot.label}".`);
    } catch (err) {
      notify(false, getApiErrorMessage(err, 'Failed to reset cooldown'));
    } finally {
      setBusySlotId(null);
    }
  };

  const handleTest = async (slot: CookieSlotInfo) => {
    setBusySlotId(slot.id);
    try {
      const res = await api.testCookieSlot(slot.id);
      setSummary(res.summary);
      notify(res.ok, res.ok ? `"${slot.label}": ${res.message}` : `"${slot.label}" failed: ${res.message}`);
    } catch (err) {
      notify(false, getApiErrorMessage(err, 'Failed to test cookie slot'));
    } finally {
      setBusySlotId(null);
    }
  };

  const handleDelete = async (slot: CookieSlotInfo) => {
    setBusySlotId(slot.id);
    try {
      const res = await api.deleteCookieSlot(slot.id);
      setSummary(res.summary);
      notify(true, slot.isLegacy ? 'Disabled and hid legacy cookies.txt.' : `Removed "${slot.label}".`);
    } catch (err) {
      notify(false, getApiErrorMessage(err, 'Failed to remove slot'));
    } finally {
      setBusySlotId(null);
    }
  };

  return (
    <section className="settings-section">
      <div className="settings-section-header-row">
        <div className="settings-section-header">
          <Cookie size={16} className="settings-section-icon" />
          <span>YouTube Cookies Pool</span>
          <span className="cookies-admin-pill">
            <ShieldCheck size={11} />
            <span>Admin</span>
          </span>
        </div>
        <button
          type="button"
          className="settings-inline-link"
          onClick={() => setShowAddForm((prev) => !prev)}
        >
          <Plus size={13} />
          <span>{showAddForm ? 'Cancel' : 'Add Cookie Slot'}</span>
        </button>
      </div>

      <div className="settings-control-card cookies-panel-card">
        {summary && (
          <div className="cookies-summary-bar">
            <span className={`cookies-pool-stat ${summary.activeSlots > 0 ? 'ok' : 'warn'}`}>
              Active: {summary.activeSlots} / {summary.totalSlots}
            </span>
            {summary.cooldownSlots > 0 && (
              <span className="cookies-pool-stat cooldown">Cooldown: {summary.cooldownSlots}</span>
            )}
            {summary.expiredSlots > 0 && (
              <span className="cookies-pool-stat err">Expired: {summary.expiredSlots}</span>
            )}
            <small className="cookies-failover-hint">Auto-failover &amp; 30m cooldown on bot blocks</small>
          </div>
        )}

        {feedback && (
          <div className={`cookies-feedback ${feedback.ok ? 'ok' : 'err'}`}>
            {feedback.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            <span>{feedback.text}</span>
          </div>
        )}

        {showAddForm && (
          <form className="cookies-add-form" onSubmit={handleAddSubmit}>
            <input
              type="text"
              className="cookies-input"
              placeholder="Slot name (e.g. YouTube Main)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
            <div className="cookies-upload-row">
              <label className="cookies-file-picker">
                <Upload size={14} />
                <span>{selectedFile ? selectedFile.name : 'Choose cookies.txt'}</span>
                <input
                  type="file"
                  accept=".txt"
                  style={{ display: 'none' }}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </label>
              {selectedFile && (
                <button type="button" className="settings-inline-link" onClick={() => setSelectedFile(null)}>
                  Clear file
                </button>
              )}
            </div>
            {!selectedFile && (
              <textarea
                className="cookies-textarea"
                rows={4}
                placeholder="...or paste Netscape HTTP Cookie File contents (unrelated domains are stripped automatically)"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
              />
            )}
            <div className="cookies-add-actions">
              <button type="submit" className="cookies-submit-btn" disabled={submitting}>
                {submitting ? <Loader2 size={14} className="cookies-spin" /> : <Plus size={14} />}
                <span>{submitting ? 'Validating...' : 'Save Cookie Slot'}</span>
              </button>
            </div>
          </form>
        )}

        {loading && (
          <div className="cookies-empty-state">
            <Loader2 size={16} className="cookies-spin" />
            <span>Loading cookie pool...</span>
          </div>
        )}

        {!loading && error && <div className="cookies-feedback err">{error}</div>}

        {!loading && !error && summary && summary.slots.length === 0 && (
          <div className="cookies-empty-state">
            <span>No YouTube cookie slots configured. Add one above to prevent bot-check errors.</span>
          </div>
        )}

        {!loading && !error && summary && summary.slots.length > 0 && (
          <div className="cookies-slot-list">
            {summary.slots.map((slot) => {
              const isBusy = busySlotId === slot.id;
              return (
                <div key={slot.id} className={`cookies-slot-item status-${slot.status}`}>
                  <div className="cookies-slot-main">
                    <div className="cookies-slot-title-row">
                      <strong className="cookies-slot-name">{slot.label}</strong>
                      <span className={`cookies-status-badge status-${slot.status}`}>
                        {STATUS_LABELS[slot.status]}
                      </span>
                    </div>
                    <div className="cookies-slot-meta">
                      <span>Auth keys: {slot.authKeysActive}/{slot.authKeysTotal}</span>
                      <span>•</span>
                      <span>Cookies: {slot.cookieCount}</span>
                      <span>•</span>
                      <span>Exp: {formatDateShort(slot.earliestExpiry)}</span>
                    </div>
                    {slot.lastError && (
                      <div className="cookies-slot-err" title={slot.lastError}>
                        {slot.lastError}
                      </div>
                    )}
                  </div>

                  <div className="cookies-slot-actions">
                    <button
                      type="button"
                      className={`cookies-icon-btn ${slot.enabled ? 'is-on' : ''}`}
                      disabled={isBusy}
                      onClick={() => handleToggleEnabled(slot)}
                      title={slot.enabled ? 'Disable slot' : 'Enable slot'}
                    >
                      <Power size={13} />
                    </button>
                    <button
                      type="button"
                      className="cookies-icon-btn"
                      disabled={isBusy}
                      onClick={() => handleTest(slot)}
                      title="Test live against YouTube (yt-dlp)"
                    >
                      {isBusy ? <Loader2 size={13} className="cookies-spin" /> : <Play size={13} />}
                    </button>
                    {slot.status === 'cooldown' && (
                      <button
                        type="button"
                        className="cookies-icon-btn"
                        disabled={isBusy}
                        onClick={() => handleClearCooldown(slot)}
                        title="Reset cooldown"
                      >
                        <RotateCcw size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="cookies-icon-btn danger"
                      disabled={isBusy}
                      onClick={() => handleDelete(slot)}
                      title={slot.isLegacy ? 'Hide legacy cookies.txt' : 'Delete cookie slot'}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
