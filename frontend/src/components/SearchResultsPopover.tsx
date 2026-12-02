import React, { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Music, Plus, Search, X } from 'lucide-react';
import type { SearchCandidate, SearchPlatform } from '../types';

interface SearchResultsPopoverProps {
  anchorRef: React.RefObject<HTMLElement | null>;
  isOpen: boolean;
  platform: SearchPlatform;
  onPlatformChange: (platform: SearchPlatform) => void;
  results: SearchCandidate[];
  loading: boolean;
  error: string | null;
  highlightedIndex: number;
  addingUrl: string | null;
  onHighlight: (index: number) => void;
  onSelect: (candidate: SearchCandidate) => void;
  onClose: () => void;
}

const PLATFORM_TABS: { id: SearchPlatform; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'soundcloud', label: 'SoundCloud' },
  { id: 'youtube', label: 'YouTube' }
];

function formatDuration(secs: number): string {
  if (!secs || secs <= 0) return '--:--';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const SearchResultsPopover: React.FC<SearchResultsPopoverProps> = ({
  anchorRef,
  isOpen,
  platform,
  onPlatformChange,
  results,
  loading,
  error,
  highlightedIndex,
  addingUrl,
  onHighlight,
  onSelect,
  onClose
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; maxHeight: number }>({
    top: 72,
    left: 24,
    maxHeight: 360
  });

  useLayoutEffect(() => {
    if (!isOpen) return;
    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const left = Math.max(16, Math.min(window.innerWidth - 400, rect.left + 16));
      const top = Math.max(12, rect.bottom - 4);
      const maxHeight = Math.max(200, Math.min(390, window.innerHeight - top - 20));
      setCoords({ top, left, maxHeight });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, anchorRef]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || anchorRef.current?.contains(target)) {
        return;
      }
      onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen, anchorRef, onClose]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !popoverRef.current) return;
    const row = popoverRef.current.querySelector(`[data-search-idx="${highlightedIndex}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex]);

  if (!isOpen) return null;

  return createPortal(
    <div
      ref={popoverRef}
      className="search-popover-root"
      style={{ top: `${coords.top}px`, left: `${coords.left}px`, maxHeight: `${coords.maxHeight}px` }}
      role="listbox"
      aria-label="Track search results"
    >
      <div className="search-popover-header">
        <div className="search-platform-tabs" role="tablist" aria-label="Search platform">
          {PLATFORM_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={platform === tab.id}
              className={`search-platform-tab ${platform === tab.id ? 'active' : ''}`}
              onClick={() => onPlatformChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="search-popover-close"
          onClick={onClose}
          title="Close search (Esc)"
          aria-label="Close search results"
        >
          <X size={14} />
        </button>
      </div>

      <div className="search-popover-body">
        {loading && (
          <div className="search-popover-state">
            <Loader2 size={18} className="search-spin" />
            <span>Searching tracks...</span>
          </div>
        )}

        {!loading && error && (
          <div className="search-popover-state is-error">
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && results.length === 0 && (
          <div className="search-popover-state">
            <Search size={16} />
            <span>No matching tracks found. Try another query or switch platform.</span>
          </div>
        )}

        {!loading && !error && results.length > 0 && (
          <div className="search-popover-list">
            {results.map((item, idx) => {
              const isAdding = addingUrl === item.url;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={`${item.platform}-${item.url}`}
                  type="button"
                  data-search-idx={idx}
                  role="option"
                  aria-selected={isHighlighted}
                  disabled={Boolean(addingUrl)}
                  className={`search-result-row ${isHighlighted ? 'highlighted' : ''}`}
                  onMouseEnter={() => onHighlight(idx)}
                  onClick={() => onSelect(item)}
                >
                  <div className="search-result-thumb">
                    {item.thumbnail ? (
                      <img src={item.thumbnail} alt="" loading="lazy" />
                    ) : (
                      <Music size={16} />
                    )}
                  </div>
                  <div className="search-result-meta">
                    <div className="search-result-title">{item.title}</div>
                    <div className="search-result-sub">
                      <span className="search-result-artist">{item.artist}</span>
                      <span className="search-result-dot">•</span>
                      <span className="search-result-duration">{formatDuration(item.duration)}</span>
                    </div>
                  </div>
                  <span className={`search-platform-badge ${item.platform === 'YouTube' ? 'yt' : 'sc'}`}>
                    {item.platform === 'YouTube' ? 'YT' : 'SC'}
                  </span>
                  <span className="search-result-add">
                    {isAdding ? <Loader2 size={15} className="search-spin" /> : <Plus size={15} />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
