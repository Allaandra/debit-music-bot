export type TutorialBulletIcon =
  | 'link'
  | 'disc'
  | 'upload'
  | 'folder'
  | 'user'
  | 'palette'
  | 'settings'
  | 'radio'
  | 'search'
  | 'play'
  | 'sliders'
  | 'panels'
  | 'volume'
  | 'swords'
  | 'layers'
  | 'globe'
  | 'repeat'
  | 'list'
  | 'info'
  | 'tag';

export interface TutorialBullet {
  label: string;
  detail: string;
  icon: TutorialBulletIcon;
}

export interface SpotlightStep {
  id: string;
  shortTitle: string;
  selector: string;
  badge: string;
  title: string;
  text: string;
  bullets?: TutorialBullet[];
  hasDragDemo?: boolean;
  preferredSide: 'right' | 'left' | 'top' | 'bottom';
  cardWidth?: number;
  cardHeight?: number;
  trimTop?: number;
  trimBottom?: number;
  trimLeft?: number;
  trimRight?: number;
  panelAction?: 'expandLeft' | 'openSfx' | 'openQueue' | 'openInfo';
}

export const CHAT_COMMANDS = [
  { cmd: '/join • !join', desc: 'Summon De-Bit to your current Discord voice channel' },
  { cmd: '/leave • !leave', desc: 'Disconnect the bot (auto-leaves empty channels after 5 min)' },
  { cmd: '/np • !np', desc: 'Show the currently playing track and progress bar' },
  { cmd: '/panel • !panel', desc: 'Send a quick access link to this web dashboard' }
];

export const INTRO_STEPS_META = [
  { shortTitle: 'Welcome' },
  { shortTitle: 'Chat Commands' }
];

export const SPOTLIGHT_STEPS: SpotlightStep[] = [
  {
    id: 'search-upload',
    shortTitle: 'Search & Upload',
    selector: '.search-bar-container',
    trimRight: 25,
    badge: 'Step 3 of 13 • Search & Upload',
    title: 'Interactive Search, Links & Upload',
    text: 'Find music or add tracks directly into your library or active playlist:',
    bullets: [
      {
        icon: 'search',
        label: 'Interactive Search & Links',
        detail: 'Type a song name to pick from the Auto / SoundCloud / YouTube dropdown, or paste a direct track URL.'
      },
      {
        icon: 'disc',
        label: 'Spotify Playlists',
        detail: 'Paste full Spotify playlist links to import up to 100 songs max.'
      },
      {
        icon: 'upload',
        label: 'Local Audio',
        detail: 'Click the Upload button to add .mp3, .wav, or .ogg audio files.'
      }
    ],
    preferredSide: 'right',
    cardWidth: 415,
    cardHeight: 350,
    panelAction: 'expandLeft'
  },
  {
    id: 'playlists',
    shortTitle: 'Playlists',
    selector: '.playlists-section',
    trimRight: 25,
    badge: 'Step 4 of 13 • Playlists',
    title: 'Scene Playlists & Drag-and-Drop',
    text: 'Create dedicated playlists for Tavern, Exploration, or Boss Fights. Use ⋮ to rename, set a cover, or delete.',
    hasDragDemo: true,
    preferredSide: 'right',
    cardWidth: 420,
    cardHeight: 360,
    panelAction: 'expandLeft'
  },
  {
    id: 'profile',
    shortTitle: 'Profile',
    selector: '.user-section',
    trimRight: 25,
    badge: 'Step 5 of 13 • Profile',
    title: 'Profile, Themes & Settings',
    text: 'Manage your session and dashboard appearance directly from the bottom-left bar:',
    bullets: [
      {
        icon: 'user',
        label: 'Account',
        detail: 'Shows your Discord avatar, username, and a quick Log Out button.'
      },
      {
        icon: 'palette',
        label: 'Theme Switcher',
        detail: 'Cycle instantly between Forest, Dark, and Light themes.'
      },
      {
        icon: 'settings',
        label: 'Settings',
        detail: 'Configure mixer defaults, workspace layout, or replay this tutorial anytime.'
      }
    ],
    preferredSide: 'right',
    cardWidth: 415,
    cardHeight: 345,
    panelAction: 'expandLeft'
  },
  {
    id: 'library-banner',
    shortTitle: 'Library Banner',
    selector: '.center-header',
    badge: 'Step 6 of 13 • Library Banner',
    title: 'Playlist & Library Banner',
    text: 'The top header banner displays your active playlist title, total track count, and context pill (Home or playlist creation date).',
    preferredSide: 'bottom',
    cardWidth: 395,
    cardHeight: 245
  },
  {
    id: 'track-list',
    shortTitle: 'Track List',
    selector: '.center-content',
    trimTop: 14,
    trimBottom: 14,
    trimLeft: 14,
    trimRight: 14,
    badge: 'Step 7 of 13 • Track List',
    title: 'Track List & Quick Actions',
    text: 'Browse, filter, and launch tracks from your central library:',
    bullets: [
      {
        icon: 'play',
        label: 'Playback & Sorting',
        detail: 'Start playback, toggle Shuffle/Repeat, or sort by Title, Author, and Duration.'
      },
      {
        icon: 'search',
        label: 'Search & Local Sync',
        detail: 'Filter the track list live or force-rescan your local sounds folder.'
      },
      {
        icon: 'info',
        label: 'Click vs. Double-Click',
        detail: 'Single-click a row to view Track Info; double-click or press Play to stream.'
      }
    ],
    preferredSide: 'left',
    cardWidth: 415,
    cardHeight: 350
  },
  {
    id: 'player-timeline',
    shortTitle: 'Timeline & Controls',
    selector: '.player-controls-center',
    trimTop: -4,
    trimBottom: -4,
    badge: 'Step 8 of 13 • Player Controls',
    title: 'Playback Controls & Timeline',
    text: 'Control live Discord audio playback from the center dock:',
    bullets: [
      {
        icon: 'play',
        label: 'Transport Bar',
        detail: 'Shuffle, Previous/Next, Play/Pause, and Repeat (off, playlist, or single track).'
      },
      {
        icon: 'sliders',
        label: 'Seek Timeline',
        detail: 'Drag or click anywhere on the progress bar to jump to a timestamp in Discord.'
      }
    ],
    preferredSide: 'top',
    cardWidth: 405,
    cardHeight: 300
  },
  {
    id: 'panel-switchers',
    shortTitle: 'Panel Switchers',
    selector: '.right-controls > button',
    trimTop: -6,
    trimBottom: -6,
    trimLeft: -4,
    trimRight: -4,
    badge: 'Step 9 of 13 • Right Switchers',
    title: 'Right Sidebar Mode Switchers',
    text: 'Toggle the right sidebar between the SFX Soundboard (swords), Song Queue (list), and Track Info (info). Click an active icon again to collapse the panel.',
    preferredSide: 'top',
    cardWidth: 395,
    cardHeight: 255
  },
  {
    id: 'audio-mixer',
    shortTitle: 'Audio Mixer',
    selector: '.right-controls > .volume-control-group',
    trimTop: -6,
    trimBottom: -6,
    trimLeft: -4,
    trimRight: -4,
    badge: 'Step 10 of 13 • Audio Mixer',
    title: 'Dual Music & SFX Mixer',
    text: 'Balance background music against sound effects in real time:',
    bullets: [
      {
        icon: 'volume',
        label: 'Independent Sliders',
        detail: 'Adjust SFX (boost up to 200%) and Music (0–100%) independently.'
      },
      {
        icon: 'sliders',
        label: 'Instant Mute',
        detail: 'Click the speaker icon next to the Music slider to mute or restore audio.'
      }
    ],
    preferredSide: 'top',
    cardWidth: 405,
    cardHeight: 300
  },
  {
    id: 'right-sfx',
    shortTitle: 'SFX Soundboard',
    selector: '.right-sidebar',
    trimLeft: 24,
    badge: 'Step 11 of 13 • SFX Soundboard',
    title: 'DM Soundboard & Ambient Loops',
    text: 'Layer combat effects and ambient beds (you can turn off the SFX module anytime in Settings):',
    bullets: [
      {
        icon: 'upload',
        label: 'Upload & Categories',
        detail: 'Upload new SFX files or create custom categories from the top header.'
      },
      {
        icon: 'layers',
        label: 'SFX Playlists',
        detail: 'Switch between themed SFX categories in the horizontal card strip.'
      },
      {
        icon: 'list',
        label: 'Sound List',
        detail: 'Toggle between a 1-column list and a compact 2-column sound grid.'
      },
      {
        icon: 'repeat',
        label: 'Play, Loop & Preview',
        detail: 'Click to fire in Discord, loop seamlessly, or preview locally via ⋮.'
      },
      {
        icon: 'globe',
        label: 'Share with Others',
        detail: 'Mark any sound as Global in the ⋮ menu so other users can trigger it too.'
      }
    ],
    preferredSide: 'left',
    cardWidth: 430,
    cardHeight: 440,
    panelAction: 'openSfx'
  },
  {
    id: 'right-queue',
    shortTitle: 'Song Queue',
    selector: '.right-sidebar',
    trimLeft: 24,
    badge: 'Step 12 of 13 • Song Queue',
    title: 'Live Playback Queue',
    text: 'Keep track of the active playlist and upcoming music order:',
    bullets: [
      {
        icon: 'folder',
        label: 'Active Playlist',
        detail: 'Header shows which playlist or library is currently feeding the queue.'
      },
      {
        icon: 'play',
        label: 'Now Playing',
        detail: 'Displays the track currently streaming in your Discord voice channel.'
      },
      {
        icon: 'list',
        label: 'Next in Queue',
        detail: 'Lists upcoming tracks queued right behind the active song.'
      }
    ],
    preferredSide: 'left',
    cardWidth: 405,
    cardHeight: 340,
    panelAction: 'openQueue'
  },
  {
    id: 'right-info',
    shortTitle: 'Track Info',
    selector: '.right-sidebar',
    trimLeft: 24,
    badge: 'Step 13 of 13 • Track Info',
    title: 'Track Metadata & Sources',
    text: 'Inspect full details for whichever track you selected in the list:',
    bullets: [
      {
        icon: 'disc',
        label: 'Cover, Name & Author',
        detail: 'Shows high-res artwork, track title, and credited artist.'
      },
      {
        icon: 'link',
        label: 'Source & Streaming',
        detail: 'Displays the origin platform, clickable source URL, and streaming platform.'
      },
      {
        icon: 'tag',
        label: 'Playlist Membership',
        detail: 'Lists every playlist this track is currently part of.'
      }
    ],
    preferredSide: 'left',
    cardWidth: 415,
    cardHeight: 345,
    panelAction: 'openInfo'
  }
];

export const TOTAL_STEPS = INTRO_STEPS_META.length + SPOTLIGHT_STEPS.length;
