import React from 'react';
import { useUI } from '../context/PlayerContext';
import { RightQueuePanel } from './RightQueuePanel';
import { RightInfoPanel } from './RightInfoPanel';
import { RightSfxPanel } from './RightSfxPanel';

export const RightSidebar = () => {
  const { rightCollapsed, rightPanelMode, sfxEnabled } = useUI();

  return (
    <>
      <aside className={`right-sidebar ${rightCollapsed ? 'collapsed' : ''}`}>
        <div className="right-sidebar-inner">
          <div className="right-sidebar-content">
            {rightPanelMode === 'sfx' && sfxEnabled ? (
              <RightSfxPanel />
            ) : rightPanelMode === 'info' ? (
              <RightInfoPanel />
            ) : (
              <RightQueuePanel />
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
