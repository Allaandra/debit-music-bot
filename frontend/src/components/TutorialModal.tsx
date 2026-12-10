import React, { useState, useLayoutEffect, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useUI } from '../context/UIContext';
import {
  Sparkles, Terminal, Music, Upload, Swords, ChevronLeft, ChevronRight,
  CheckCircle2, X, Settings, Link2, Disc3, Folder, User, Palette, Radio,
  Search, Play, SlidersHorizontal, LayoutGrid, Volume2, Layers, Globe,
  Repeat, ListMusic, Info, Tag
} from 'lucide-react';
import {
  CHAT_COMMANDS, INTRO_STEPS_META, SPOTLIGHT_STEPS, type TutorialBulletIcon
} from './tutorial/tutorialSteps';
import { TutorialDragDemo } from './tutorial/TutorialDragDemo';

interface TargetRect { top: number; left: number; width: number; height: number; }

const INTRO_W = 540;
const INTRO_H = 420;

const BULLET_ICONS: Record<TutorialBulletIcon, React.ReactNode> = {
  link: <Link2 size={14} />, disc: <Disc3 size={14} />, upload: <Upload size={14} />,
  folder: <Folder size={14} />, user: <User size={14} />, palette: <Palette size={14} />,
  settings: <Settings size={14} />, radio: <Radio size={14} />, search: <Search size={14} />,
  play: <Play size={14} />, sliders: <SlidersHorizontal size={14} />, panels: <LayoutGrid size={14} />,
  volume: <Volume2 size={14} />, swords: <Swords size={14} />, layers: <Layers size={14} />,
  globe: <Globe size={14} />, repeat: <Repeat size={14} />, list: <ListMusic size={14} />,
  info: <Info size={14} />, tag: <Tag size={14} />
};

const TutorialDialog: React.FC = () => {
  const {
    sfxEnabled, leftCollapsed, rightCollapsed, rightPanelMode,
    exitTutorial, setLeftCollapsed, setRightCollapsed, setRightPanelMode
  } = useUI();

  const activeSpotlights = useMemo(
    () => (sfxEnabled ? SPOTLIGHT_STEPS : SPOTLIGHT_STEPS.filter((s) => s.id !== 'right-sfx')),
    [sfxEnabled]
  );
  const allStepLabels = useMemo(
    () => [...INTRO_STEPS_META.map((s) => s.shortTitle), ...activeSpotlights.map((s) => s.shortTitle)],
    [activeSpotlights]
  );
  const totalSteps = allStepLabels.length;

  const initialSidebarRef = useRef({ leftCollapsed, rightCollapsed, rightPanelMode });
  const [step, setStep] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));

  const introCount = INTRO_STEPS_META.length;
  const clampedStep = Math.min(step, totalSteps - 1);
  const isSpotlightPhase = clampedStep >= introCount;
  const currentSpotlight = isSpotlightPhase ? activeSpotlights[clampedStep - introCount] : null;

  const handleExit = useCallback(
    (showToast: boolean) => {
      const { leftCollapsed: prevLeft, rightCollapsed: prevRight, rightPanelMode: prevMode } =
        initialSidebarRef.current;
      setLeftCollapsed(prevLeft);
      setRightCollapsed(prevRight);
      setRightPanelMode(prevMode);
      exitTutorial(showToast);
    },
    [exitTutorial, setLeftCollapsed, setRightCollapsed, setRightPanelMode]
  );

  const measureTarget = useCallback((currentStep: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));

    if (currentStep < INTRO_STEPS_META.length) {
      setTargetRect(null);
      return;
    }

    const cfg = activeSpotlights[currentStep - INTRO_STEPS_META.length];
    if (!cfg) return;

    const elements = Array.from(document.querySelectorAll(cfg.selector));
    let minLeft = Infinity;
    let minTop = Infinity;
    let maxRight = -Infinity;
    let maxBottom = -Infinity;

    for (const el of elements) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) {
        minLeft = Math.min(minLeft, r.left);
        minTop = Math.min(minTop, r.top);
        maxRight = Math.max(maxRight, r.right);
        maxBottom = Math.max(maxBottom, r.bottom);
      }
    }

    if (!Number.isFinite(minLeft)) return;

    const pad = 5;
    const trimT = cfg.trimTop ?? 0;
    const trimB = cfg.trimBottom ?? 0;
    const trimL = cfg.trimLeft ?? 0;
    const trimR = cfg.trimRight ?? 0;

    const nextRect: TargetRect = {
      top: Math.max(4, minTop - pad + trimT),
      left: Math.max(4, minLeft - pad + trimL),
      width: Math.max(24, maxRight - minLeft + pad * 2 - trimL - trimR),
      height: Math.max(24, maxBottom - minTop + pad * 2 - trimT - trimB)
    };

    setTargetRect((prev) =>
      prev &&
      prev.top === nextRect.top &&
      prev.left === nextRect.left &&
      prev.width === nextRect.width &&
      prev.height === nextRect.height
        ? prev
        : nextRect
    );
  }, [activeSpotlights]);

  // Apply panel transitions required for the current spotlight step
  useLayoutEffect(() => {
    if (clampedStep < INTRO_STEPS_META.length) return;
    const action = activeSpotlights[clampedStep - INTRO_STEPS_META.length]?.panelAction;
    if (action === 'expandLeft') {
      setLeftCollapsed(false);
    } else if (action === 'openSfx') {
      setRightCollapsed(false);
      setRightPanelMode('sfx');
    } else if (action === 'openQueue') {
      setRightCollapsed(false);
      setRightPanelMode('queue');
    } else if (action === 'openInfo') {
      setRightCollapsed(false);
      setRightPanelMode('info');
    }
  }, [clampedStep, activeSpotlights, setLeftCollapsed, setRightCollapsed, setRightPanelMode]);

  // Measure synchronously before paint so the unified card moves without jumping
  useLayoutEffect(() => {
    measureTarget(clampedStep);
  }, [clampedStep, leftCollapsed, rightCollapsed, rightPanelMode, measureTarget]);

  useEffect(() => {
    const onResize = () => measureTarget(clampedStep);
    const t1 = window.setTimeout(onResize, 120);
    const t2 = window.setTimeout(onResize, 320);
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', onResize);
    };
  }, [clampedStep, leftCollapsed, rightCollapsed, rightPanelMode, measureTarget]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setStep((prev) => (prev < totalSteps - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowLeft') {
        setStep((prev) => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleExit(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleExit, totalSteps]);

  const getUnifiedCardStyle = (): React.CSSProperties => {
    if (!isSpotlightPhase || !targetRect || !currentSpotlight) {
      const w = Math.min(INTRO_W, viewport.w - 32);
      const h = Math.min(INTRO_H, viewport.h - 32);
      return {
        width: `${w}px`,
        height: `${h}px`,
        top: `${Math.max(16, Math.round((viewport.h - h) / 2))}px`,
        left: `${Math.max(16, Math.round((viewport.w - w) / 2))}px`
      };
    }

    const cardW = Math.min(currentSpotlight.cardWidth ?? 380, viewport.w - 32);
    const cardH = Math.min(currentSpotlight.cardHeight ?? 250, viewport.h - 32);
    const margin = 16;
    let top = targetRect.top;
    let left = targetRect.left;

    if (currentSpotlight.preferredSide === 'right') {
      left = targetRect.left + targetRect.width + margin;
      top = targetRect.top + Math.min(20, targetRect.height / 4);
    } else if (currentSpotlight.preferredSide === 'left') {
      left = targetRect.left - cardW - margin;
      top = targetRect.top + 24;
    } else if (currentSpotlight.preferredSide === 'top') {
      left = targetRect.left + (targetRect.width - cardW) / 2;
      top = targetRect.top - cardH - margin;
    } else {
      left = targetRect.left + (targetRect.width - cardW) / 2;
      top = targetRect.top + targetRect.height + margin;
    }

    left = Math.max(16, Math.min(viewport.w - cardW - 16, left));
    top = Math.max(16, Math.min(viewport.h - cardH - 16, top));

    return {
      width: `${cardW}px`,
      height: `${cardH}px`,
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`
    };
  };

  const badgeText =
    clampedStep === 0
      ? `Step 1 of ${totalSteps} • Welcome`
      : clampedStep === 1
      ? `Step 2 of ${totalSteps} • Commands`
      : (currentSpotlight?.badge || '').replace(/Step \d+ of \d+/, `Step ${clampedStep + 1} of ${totalSteps}`);

  return (
    <div className={`tutorial-backdrop-blocker ${isSpotlightPhase ? 'spotlight-mode' : 'intro-mode'}`}>
      {/* Visual Spotlight Highlight Box (non-interactive) */}
      {isSpotlightPhase && targetRect && (
        <div
          className="tutorial-spotlight-box"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height
          }}
        />
      )}

      {/* Single Unified Moving Modal Card across all 13 steps */}
      <div
        className={`modal-content tutorial-unified-card ${isSpotlightPhase ? 'is-compact' : 'is-intro'}`}
        style={getUnifiedCardStyle()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tutorial-modal-top">
          <span className="tutorial-step-badge">{badgeText}</span>
          <button
            type="button"
            className="tutorial-exit-pill"
            onClick={() => handleExit(true)}
            title="Exit tutorial (Esc)"
          >
            <span>Exit</span>
            <X size={14} />
          </button>
        </div>

        <div className="tutorial-fixed-body">
          {step === 0 && (
            <div className="tutorial-welcome-view">
              <div className="tutorial-welcome-hero">
                <div className="tutorial-welcome-emblem">
                  <Sparkles size={26} />
                </div>
                <div>
                  <h3 className="tutorial-fixed-title">
                    Welcome to De-Bit — Your Musical Companion
                  </h3>
                  <p className="tutorial-fixed-subtitle">
                    Control your TTRPG soundtrack, layer ambient loops, and trigger combat SFX in Discord with zero lag.
                  </p>
                </div>
              </div>

              <div className="tutorial-feature-pills">
                <div className="tutorial-feature-pill">
                  <Music size={18} className="tutorial-pill-icon" />
                  <div>
                    <strong>Stream &amp; Organize</strong>
                    <small>YouTube, SoundCloud, Spotify &amp; local files</small>
                  </div>
                </div>
                <div className="tutorial-feature-pill">
                  <Upload size={18} className="tutorial-pill-icon" />
                  <div>
                    <strong>3-Zone Drag &amp; Drop</strong>
                    <small>Drop audio directly into playlists or SFX</small>
                  </div>
                </div>
                <div className="tutorial-feature-pill">
                  <Swords size={18} className="tutorial-pill-icon" />
                  <div>
                    <strong>Live DM Soundboard</strong>
                    <small>One-click SFX &amp; seamless ambient loops</small>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="tutorial-commands-view">
              <div className="tutorial-welcome-hero">
                <div className="tutorial-welcome-emblem">
                  <Terminal size={24} />
                </div>
                <div>
                  <h3 className="tutorial-fixed-title">Discord Chat Commands</h3>
                  <p className="tutorial-fixed-subtitle">
                    Use either <code>/slash</code> or <code>!prefix</code> commands in Discord (run <code>/help</code> for the full list):
                  </p>
                </div>
              </div>

              <div className="tutorial-cmd-grid">
                {CHAT_COMMANDS.map((item) => (
                  <div key={item.cmd} className="tutorial-cmd-card">
                    <code className="tutorial-cmd-code">{item.cmd}</code>
                    <span>{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isSpotlightPhase && currentSpotlight && (
            <div className="tutorial-spotlight-content">
              <h4 className="tutorial-floating-title">{currentSpotlight.title}</h4>
              <p className="tutorial-floating-text">{currentSpotlight.text}</p>
              {currentSpotlight.hasDragDemo && <TutorialDragDemo />}
              {currentSpotlight.bullets && (
                <div className="tutorial-bullet-list">
                  {currentSpotlight.bullets.map((b) => (
                    <div key={b.label} className="tutorial-bullet-item">
                      <span className="tutorial-bullet-icon">{BULLET_ICONS[b.icon]}</span>
                      <span className="tutorial-bullet-copy">
                        <strong>{b.label}:</strong> {b.detail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="tutorial-footer-area">
          <div className="tutorial-progress-dots" role="tablist" aria-label="Tutorial steps">
            {allStepLabels.map((label, idx) => (
              <button
                key={label}
                type="button"
                className={`tutorial-progress-dot ${idx === clampedStep ? 'active' : idx < clampedStep ? 'visited' : ''}`}
                onClick={() => setStep(idx)}
                title={`${idx + 1}. ${label}`}
                aria-label={`Go to step ${idx + 1}: ${label}`}
                aria-current={idx === clampedStep ? 'step' : undefined}
              />
            ))}
          </div>

          <div className="tutorial-fixed-footer">
            {clampedStep > 0 ? (
              <button
                type="button"
                className={`modal-btn-secondary ${isSpotlightPhase ? 'tutorial-compact-btn' : 'tutorial-nav-btn'}`}
                onClick={() => setStep(clampedStep - 1)}
              >
                <ChevronLeft size={15} />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            {clampedStep < totalSteps - 1 ? (
              <button
                type="button"
                className={`modal-btn-primary ${isSpotlightPhase ? 'tutorial-compact-btn' : 'tutorial-nav-btn'}`}
                onClick={() => setStep(clampedStep + 1)}
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            ) : (
              <button
                type="button"
                className="modal-btn-primary tutorial-compact-btn"
                onClick={() => handleExit(false)}
              >
                <CheckCircle2 size={15} />
                <span>Finish</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const TutorialModal: React.FC = () => {
  const { isTutorialOpen, tutorialExitToast, tutorialToastFading, dismissTutorialToast } = useUI();

  return createPortal(
    <>
      {tutorialExitToast && (
        <div className={`tutorial-exit-toast ${tutorialToastFading ? 'fading-out' : ''}`} role="status">
          <div className="tutorial-exit-toast-icon"><Settings size={16} /></div>
          <span>You can replay the tutorial anytime from Settings.</span>
          <button type="button" className="tutorial-exit-toast-close" onClick={dismissTutorialToast} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </div>
      )}
      {isTutorialOpen && <TutorialDialog />}
    </>,
    document.body
  );
};
