import React from 'react';
import { FileAudio, FolderPlus, Music, Swords } from 'lucide-react';

/** Compact animated mini-diagram illustrating the 3 global Drag & Drop zones. */
export const TutorialDragDemo: React.FC = () => {
  return (
    <div className="tutorial-drag-demo" aria-label="Drag and drop zones preview">
      <div className="tutorial-drag-demo-header">
        <span>Drag &amp; drop audio files onto any zone</span>
        <span className="tutorial-drag-file-chip">
          <FileAudio size={12} />
          <span>tavern.mp3</span>
        </span>
      </div>
      <div className="tutorial-drag-zones">
        <div className="tutorial-drag-zone zone-left">
          <FolderPlus size={15} />
          <strong>Left</strong>
          <small>Playlist</small>
        </div>
        <div className="tutorial-drag-zone zone-center">
          <Music size={15} />
          <strong>Center</strong>
          <small>Library</small>
        </div>
        <div className="tutorial-drag-zone zone-right">
          <Swords size={15} />
          <strong>Right</strong>
          <small>SFX</small>
        </div>
      </div>
    </div>
  );
};
