// Shared constants for Dune Dash Grand Prix.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const TRACK_HALF_WIDTH = 92; // world units from centerline to kerb edge
export const KART_RADIUS = 17;

// The eight racers. Index 0 is always the human player.
export const RACERS = [
  { name: 'YOU', body: '#e63b2e', trim: '#ffd23f', skill: 1.0 },
  { name: 'SABLE', body: '#2e6fe6', trim: '#cfe6ff', skill: 0.985 },
  { name: 'JUNIPER', body: '#2fae5f', trim: '#eaffd0', skill: 0.972 },
  { name: 'VIOLET', body: '#8b46c7', trim: '#ffd6f2', skill: 0.965 },
  { name: 'COPPER', body: '#d97b29', trim: '#fff1d6', skill: 0.955 },
  { name: 'TEAL', body: '#17a2a8', trim: '#d8fffb', skill: 0.945 },
  { name: 'ROSA', body: '#e65a9a', trim: '#ffe3ef', skill: 0.935 },
  { name: 'SLATE', body: '#5a6577', trim: '#e8edf5', skill: 0.925 },
];

export const ITEMS = {
  chili: { label: 'TURBO CHILI', icon: '🌶', color: '#ff5a3c' },
  shield: { label: 'CACTUS SHIELD', icon: '🌵', color: '#3fbf5a' },
  weed: { label: 'TUMBLEWEED', icon: '🌀', color: '#c9a24d' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Palette for the canyon at golden hour.
export const PALETTE = {
  sand: '#e8c07a',
  sandDark: '#dcab5e',
  asphalt: '#4a4a52',
  asphaltEdge: '#3c3c44',
  kerbRed: '#c93b32',
  kerbWhite: '#f4ead8',
  mesa: '#b45a38',
  mesaDark: '#94452a',
  rock: '#8a6a52',
  cactus: '#2f7d4f',
  scrub: '#9a8a4a',
  ink: '#2b1a10',
  panel: 'rgba(43,26,16,0.72)',
  panelEdge: 'rgba(255,210,63,0.55)',
  cream: '#fff6e3',
  gold: '#ffd23f',
};
