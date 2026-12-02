import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { api, getApiErrorMessage, isRequestCanceled } from '../services/api';
import type { SearchCandidate, SearchPlatform } from '../types';
import { SearchResultsPopover } from './SearchResultsPopover';
import { Trash2, MoreVertical, Music, Home, Plus, Upload, Settings, LogOut, Palette, ChevronLeft, ChevronRight, Edit2 } from 'lucide-react';

function isDirectUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) || /^spotify:/i.test(trimmed);
}

export const LeftSidebar = () => {
  const [activePlaylistMenuId, setActivePlaylistMenuId] = useState<number | null>(null);
  const [searchPlatform, setSearchPlatform] = useState<SearchPlatform>('auto');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchCandidate[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [addingUrl, setAddingUrl] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLFormElement | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchPlatformRef = useRef<SearchPlatform>('auto');

  const {
    newTrackInput,
    setNewTrackInput,
    setEditPlaylistModal,
    setDeletePlaylistModal,
    playlists,
    setIsModalOpen,
    activePlaylistId,
    setActivePlaylistId,
    leftCollapsed,
    setLeftCollapsed,
    fetchTracks,
    handleAddTrack,
    handleAddSearchCandidate,
    handleFileUpload,
    toggleTheme,
    openSettings,
    user
  } = usePlayer();

  useEffect(() => {
    const handleClickOutside = () => {
      setActivePlaylistMenuId(null);
    };
    if (activePlaylistMenuId !== null) {
      document.addEventListener('click', handleClickOutside);
    }
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [activePlaylistMenuId]);

  const executeSearch = useCallback(async (queryText: string, platform: SearchPlatform) => {
    const trimmed = queryText.trim();
    if (trimmed.length < 2 || isDirectUrl(trimmed)) return;

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsSearchOpen(true);
    setSearchLoading(true);
    setSearchError(null);
    setHighlightedIdx(-1);

    try {
      const data = await api.searchTracks(trimmed, platform, 6, controller.signal);
      if (controller.signal.aborted) return;
      const items = Array.isArray(data?.results) ? data.results : [];
      setSearchResults(items);
      setHighlightedIdx(items.length > 0 ? 0 : -1);
    } catch (err) {
      if (isRequestCanceled(err) || controller.signal.aborted) return;
      setSearchResults([]);
      setSearchError(getApiErrorMessage(err, 'Search failed'));
    } finally {
      if (!controller.signal.aborted) {
        setSearchLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const trimmed = newTrackInput.trim();
    if (leftCollapsed || trimmed.length < 2 || isDirectUrl(trimmed)) {
      searchAbortRef.current?.abort();
      setIsSearchOpen(false);
      setSearchResults([]);
      setSearchError(null);
      setSearchLoading(false);
      setHighlightedIdx(-1);
      return;
    }

    const timer = window.setTimeout(() => {
      executeSearch(trimmed, searchPlatformRef.current);
    }, 650);

    return () => {
      window.clearTimeout(timer);
    };
  }, [newTrackInput, leftCollapsed, executeSearch]);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  const handlePlatformChange = (nextPlatform: SearchPlatform) => {
    setSearchPlatform(nextPlatform);
    searchPlatformRef.current = nextPlatform;
    const trimmed = newTrackInput.trim();
    if (trimmed.length >= 2 && !isDirectUrl(trimmed)) {
      executeSearch(trimmed, nextPlatform);
    }
  };

  const handleSelectCandidate = async (candidate: SearchCandidate) => {
    if (addingUrl) return;
    setAddingUrl(candidate.url);
    setSearchError(null);
    try {
      await handleAddSearchCandidate(candidate);
      searchAbortRef.current?.abort();
      setIsSearchOpen(false);
      setSearchResults([]);
      setHighlightedIdx(-1);
    } catch (err) {
      setSearchError(getApiErrorMessage(err, 'Failed to add track'));
    } finally {
      setAddingUrl(null);
    }
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    if (isDirectUrl(newTrackInput)) {
      handleAddTrack(e);
      return;
    }
    e.preventDefault();
    const trimmed = newTrackInput.trim();
    if (trimmed.length < 2) return;

    if (isSearchOpen && !searchLoading && highlightedIdx >= 0 && searchResults[highlightedIdx]) {
      handleSelectCandidate(searchResults[highlightedIdx]);
      return;
    }
    executeSearch(trimmed, searchPlatformRef.current);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      searchAbortRef.current?.abort();
      setIsSearchOpen(false);
      return;
    }
    if (!isSearchOpen || searchResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
    }
  };

  return (
    <>
      <aside className={`left-sidebar ${leftCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-inner">
            <form ref={searchContainerRef} onSubmit={handleSearchFormSubmit} className="search-bar-container">
              <button type="button" className="icon-btn toggle-btn" onClick={() => setLeftCollapsed(!leftCollapsed)}>
                {leftCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
              <input id="search-input" name="searchInput" type="text" className="search-input" 
                placeholder="url / name" 
                autoComplete="off"
                value={newTrackInput}
                onChange={(e) => setNewTrackInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => {
                  const trimmed = newTrackInput.trim();
                  if (!leftCollapsed && trimmed.length >= 2 && !isDirectUrl(trimmed) && (searchResults.length > 0 || searchError)) {
                    setIsSearchOpen(true);
                  }
                }}
              />
              <button type="submit" className="icon-btn"><Plus size={16} /></button>
              <label className="icon-btn" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Upload size={16} />
                <input id="fileUpload" name="fileUpload" type="file" accept=".mp3,.wav,.ogg" style={{ display: 'none' }} onChange={handleFileUpload} />
              </label>
            </form>
            <SearchResultsPopover
              anchorRef={searchContainerRef}
              isOpen={isSearchOpen && !leftCollapsed}
              platform={searchPlatform}
              onPlatformChange={handlePlatformChange}
              results={searchResults}
              loading={searchLoading}
              error={searchError}
              highlightedIndex={highlightedIdx}
              addingUrl={addingUrl}
              onHighlight={setHighlightedIdx}
              onSelect={handleSelectCandidate}
              onClose={() => {
                searchAbortRef.current?.abort();
                setIsSearchOpen(false);
              }}
            />
            
            <div className="nav-section">
              <div 
                className={`nav-item ${activePlaylistId === null ? "active" : ""}`}
                onClick={() => {
                  setActivePlaylistId(null);
                  fetchTracks(null);
                }}
              >
                <Home size={20} />
                <span>Home page</span>
              </div>
            </div>
            
            <div className="playlists-section">
              <div className="nav-item new-playlist" onClick={() => setIsModalOpen(true)}>
                <Plus size={20} />
                <span>New Playlist</span>
              </div>
              {playlists.map((pl: any) => (
                <div 
                  className={`nav-item ${activePlaylistId === pl.id ? 'active' : ''}`} 
                  key={pl.id}
                  data-playlist-id={pl.id}
                  data-playlist-name={pl.name}
                  onClick={() => {
                    setActivePlaylistId(pl.id);
                    fetchTracks(pl.id);
                  }}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', overflow: 'hidden' }}>
                    {pl.icon ? <img src={pl.icon} style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }} alt="cover" /> : <Music size={20} style={{ flexShrink: 0 }} />}
                    <span className="hide-on-collapse" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pl.name}</span>
                  </div>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <MoreVertical 
                      size={16} 
                      className="text-icon hide-on-collapse" 
                      style={{ flexShrink: 0, opacity: 0.7 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePlaylistMenuId(activePlaylistMenuId === pl.id ? null : pl.id);
                      }} 
                    />
                    {activePlaylistMenuId === pl.id && (
                      <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', zIndex: 10, background: 'var(--glass-bg)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-light)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', display: 'flex', flexDirection: 'column', minWidth: '150px', boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }} onClick={(e) => e.stopPropagation()}>
                        <div className="dropdown-item" onClick={(e) => { e.stopPropagation(); setEditPlaylistModal({ ...pl, editMode: 'rename' }); setActivePlaylistMenuId(null); }}>
                          <Edit2 size={14} /> Rename
                        </div>
                        <div className="dropdown-item" onClick={(e) => { e.stopPropagation(); setEditPlaylistModal({ ...pl, editMode: 'cover' }); setActivePlaylistMenuId(null); }}>
                          <Palette size={14} /> Edit Cover
                        </div>
                        <div className="dropdown-item danger" onClick={(e) => { e.stopPropagation(); setDeletePlaylistModal(pl); setActivePlaylistMenuId(null); }}>
                          <Trash2 size={14} /> Delete
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="user-section">
              <img src={user?.avatar || ""} className="user-avatar" style={{ backgroundColor: user?.avatar ? "transparent" : "#5865F2" }} alt="" />
              <span className="user-name">{user?.username || "Guest"}</span>
              <LogOut size={20} className="text-icon" onClick={async () => {
                await api.logout();
                window.location.href = '/';
              }} style={{ cursor: 'pointer' }} />
              <Palette size={20} className="text-icon palette-btn" onClick={toggleTheme} />
              <span
                className="text-icon"
                title="Settings"
                onClick={() => openSettings()}
                style={{ cursor: 'pointer', display: 'inline-flex' }}
              >
                <Settings size={20} />
              </span>
            </div>
          </div>
        </aside>
    </>
  );
};



