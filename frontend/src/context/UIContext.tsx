/* oxlint-disable react/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { Theme, RightPanelMode, MenuView, Track, Playlist, ImportPlaylistModalData } from '../types';
import { api } from '../services/api';

export interface UIContextValue {
  theme: Theme;
  setTheme: React.Dispatch<React.SetStateAction<Theme>>;
  toggleTheme: () => void;
  sfxEnabled: boolean;
  setSfxEnabled: (enabled: boolean) => void;
  leftCollapsed: boolean;
  setLeftCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  rightCollapsed: boolean;
  setRightCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  rightPanelMode: RightPanelMode;
  setRightPanelMode: React.Dispatch<React.SetStateAction<RightPanelMode>>;
  handleRightToggle: (view: RightPanelMode) => void;
  showSearch: boolean;
  setShowSearch: React.Dispatch<React.SetStateAction<boolean>>;
  activeMenuId: number | null;
  setActiveMenuId: React.Dispatch<React.SetStateAction<number | null>>;
  menuView: MenuView;
  setMenuView: React.Dispatch<React.SetStateAction<MenuView>>;
  isModalOpen: boolean;
  setIsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  newPlaylistName: string;
  setNewPlaylistName: React.Dispatch<React.SetStateAction<string>>;
  importPlaylistModal: ImportPlaylistModalData | null;
  setImportPlaylistModal: React.Dispatch<React.SetStateAction<ImportPlaylistModalData | null>>;
  importing: boolean;
  setImporting: React.Dispatch<React.SetStateAction<boolean>>;
  deleteTrackModal: Track | null;
  setDeleteTrackModal: React.Dispatch<React.SetStateAction<Track | null>>;
  deletePlaylistModal: Playlist | null;
  setDeletePlaylistModal: React.Dispatch<React.SetStateAction<Playlist | null>>;
  editPlaylistModal: Playlist | null;
  setEditPlaylistModal: React.Dispatch<React.SetStateAction<Playlist | null>>;
  isSettingsOpen: boolean;
  setIsSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTutorialOpen: boolean;
  setIsTutorialOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tutorialExitToast: boolean;
  tutorialToastFading: boolean;
  dismissTutorialToast: () => void;
  openSettings: () => void;
  startTutorial: () => void;
  exitTutorial: (showNotice?: boolean) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export const useUI = (): UIContextValue => {
  const context = useContext(UIContext);
  if (!context) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
};

export const UIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('theme') as Theme) || 'forest';
  });
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(() => {
    const saved = localStorage.getItem('leftCollapsed');
    return saved ? JSON.parse(saved) : false;
  });
  const [rightCollapsed, setRightCollapsed] = useState<boolean>(() => {
    const saved = localStorage.getItem('rightCollapsed');
    return saved ? JSON.parse(saved) : false;
  });
  const [sfxEnabled, setSfxEnabledState] = useState<boolean>(() => {
    return localStorage.getItem('sfxEnabled') !== 'false';
  });
  const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>(() => {
    const savedMode = (localStorage.getItem('rightPanelMode') as RightPanelMode) || 'queue';
    const isSfxOn = localStorage.getItem('sfxEnabled') !== 'false';
    return !isSfxOn && savedMode === 'sfx' ? 'queue' : savedMode;
  });

  const [showSearch, setShowSearch] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [menuView, setMenuView] = useState<MenuView>('main');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [importPlaylistModal, setImportPlaylistModal] = useState<ImportPlaylistModalData | null>(null);
  const [importing, setImporting] = useState(false);
  const [deleteTrackModal, setDeleteTrackModal] = useState<Track | null>(null);
  const [deletePlaylistModal, setDeletePlaylistModal] = useState<Playlist | null>(null);
  const [editPlaylistModal, setEditPlaylistModal] = useState<Playlist | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(() => {
    return !localStorage.getItem('debit_tutorial_seen_v1');
  });
  const [tutorialExitToast, setTutorialExitToast] = useState<boolean>(false);
  const [tutorialToastFading, setTutorialToastFading] = useState<boolean>(false);
  const fadeTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const clearToastTimers = () => {
    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
  };

  const dismissTutorialToast = useCallback(() => {
    clearToastTimers();
    setTutorialToastFading(true);
    hideTimerRef.current = window.setTimeout(() => {
      setTutorialExitToast(false);
      setTutorialToastFading(false);
    }, 420);
  }, []);

  const openSettings = useCallback(() => {
    setIsTutorialOpen(false);
    setIsSettingsOpen(true);
  }, []);

  const startTutorial = useCallback(() => {
    clearToastTimers();
    setIsSettingsOpen(false);
    setTutorialExitToast(false);
    setTutorialToastFading(false);
    setLeftCollapsed(false);
    setRightCollapsed(false);
    setIsTutorialOpen(true);
  }, []);

  const exitTutorial = useCallback((showNotice = true) => {
    localStorage.setItem('debit_tutorial_seen_v1', 'true');
    setIsTutorialOpen(false);
    if (showNotice) {
      clearToastTimers();
      setTutorialToastFading(false);
      setTutorialExitToast(true);
      fadeTimerRef.current = window.setTimeout(() => {
        setTutorialToastFading(true);
      }, 3600);
      hideTimerRef.current = window.setTimeout(() => {
        setTutorialExitToast(false);
        setTutorialToastFading(false);
      }, 4050);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.body.classList.remove('theme-forest', 'theme-dark', 'theme-light');
    document.body.classList.add(`theme-${theme}`);
  }, [theme]);
  useEffect(() => { localStorage.setItem('leftCollapsed', JSON.stringify(leftCollapsed)); }, [leftCollapsed]);
  useEffect(() => { localStorage.setItem('rightCollapsed', JSON.stringify(rightCollapsed)); }, [rightCollapsed]);
  useEffect(() => { localStorage.setItem('rightPanelMode', rightPanelMode); }, [rightPanelMode]);

  const setSfxEnabled = useCallback((enabled: boolean) => {
    setSfxEnabledState(enabled);
    localStorage.setItem('sfxEnabled', String(enabled));
    if (!enabled) {
      setRightPanelMode((prev) => (prev === 'sfx' ? 'queue' : prev));
      api.action('stopAllSfxLoops').catch(() => {});
    }
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'forest' ? 'dark' : prev === 'dark' ? 'light' : 'forest'));
  };

  const handleRightToggle = (view: RightPanelMode) => {
    if (view === 'sfx' && !sfxEnabled) return;
    if (rightPanelMode === view && !rightCollapsed) {
      setRightCollapsed(true);
    } else {
      setRightPanelMode(view);
      setRightCollapsed(false);
    }
  };

  return (
    <UIContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        sfxEnabled,
        setSfxEnabled,
        leftCollapsed,
        setLeftCollapsed,
        rightCollapsed,
        setRightCollapsed,
        rightPanelMode,
        setRightPanelMode,
        handleRightToggle,
        showSearch,
        setShowSearch,
        activeMenuId,
        setActiveMenuId,
        menuView,
        setMenuView,
        isModalOpen,
        setIsModalOpen,
        newPlaylistName,
        setNewPlaylistName,
        importPlaylistModal,
        setImportPlaylistModal,
        importing,
        setImporting,
        deleteTrackModal,
        setDeleteTrackModal,
        deletePlaylistModal,
        setDeletePlaylistModal,
        editPlaylistModal,
        setEditPlaylistModal,
        isSettingsOpen,
        setIsSettingsOpen,
        isTutorialOpen,
        setIsTutorialOpen,
        tutorialExitToast,
        tutorialToastFading,
        dismissTutorialToast,
        openSettings,
        startTutorial,
        exitTutorial
      }}
    >
      {children}
    </UIContext.Provider>
  );
};
