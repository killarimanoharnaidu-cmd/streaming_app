// Catalogue of demo titles.
//
// Licensing note: every catalogue entry is either
//  a) an original NovaPlay demo clip generated locally with ffmpeg (scripts/make-clips.sh), or
//  b) a Creative Commons open movie by the Blender Foundation streamed from a public sample host.
// No copyrighted commercial content is referenced anywhere in this app.

const clip = (n) => `/media/clips/clip-${String(n).padStart(2, '0')}.mp4`;

const clipQ = (n, q) => `/media/clips/clip-${String(n).padStart(2, '0')}-${q}.mp4`;

// MP4 quality ladder for the locally generated demo clips: 4K (2160p) for the
// flagship titles, 1080p for every clip, then the original 720p master.
const mp4Ladder = (n) => {
  const list = [
    { id: '1080', label: '1080p', quality: '1080p', kind: 'mp4', url: clipQ(n, '1080') },
    { id: '720', label: '720p', quality: '720p', kind: 'mp4', url: clip(n) },
  ];
  if (n <= 3) list.unshift({ id: '4k', label: '4K (2160p)', quality: '4K', kind: 'mp4', url: clipQ(n, '4k') });
  return list;
};

const LANGS = [
  { lang: 'en', label: 'English' },
  { lang: 'es', label: 'Español' },
  { lang: 'hi', label: 'हिन्दी' },
];

const subs = (id) =>
  LANGS.map((l) => ({
    lang: l.lang,
    label: `${l.label} (demo captions)`,
    url: `/api/subtitles/${id}/${l.lang}.vtt`,
    default: l.lang === 'en',
  }));

const gtv = (file) => `https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/${file}`;

export const NETWORK_PRESETS = [
  {
    id: 'mux-bbb-hls',
    name: 'Mux public test stream (HLS)',
    kind: 'hls',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    note: 'Public HLS test stream of Big Buck Bunny, published for player testing.',
  },
  {
    id: 'apple-bipbop',
    name: 'Apple BipBop example stream (HLS)',
    kind: 'hls',
    url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_4x3/bipbop_4x3_variant.m3u8',
    note: 'Apple developer HLS example stream.',
  },
  {
    id: 'akamai-bbb-dash',
    name: 'Big Buck Bunny (DASH)',
    kind: 'dash',
    url: 'https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd',
    note: 'Public MPEG-DASH test manifest.',
  },
  {
    id: 'nova-hls',
    name: 'NovaPlay demo ladder (HLS, local)',
    kind: 'hls',
    url: '/media/hls/master.m3u8',
    note: 'Locally generated adaptive bitrate ladder for the Nova Drift demo clip.',
  },
];

const movies = [
  {
    id: 'nova-drift',
    title: 'Nova Drift',
    type: 'movie',
    year: 2026,
    rating: 8.7,
    hue: 265,
    genres: ['Sci-Fi', 'Thriller'],
    kidSafe: false,
    duration: 12,
    addedAt: '2026-11-20',
    trending: true,
    recommended: true,
    director: 'NovaPlay Originals',
    cast: ['Procedural cast A', 'Procedural cast B'],
    synopsis:
      'An original NovaPlay demo short: a lone pilot rides a decaying orbit through a fracturing nebula. Generated in-house to showcase adaptive bitrate playback, gesture controls and the audio equalizer.',
    sources: [
      { id: 'hls', label: 'Auto (adaptive HLS)', quality: 'auto', kind: 'hls', url: '/media/hls/master.m3u8' },
      { id: '720', label: '720p', quality: '720p', kind: 'mp4', url: clip(1) },
    ],
  },
  {
    id: 'chroma-city',
    title: 'Chroma City',
    type: 'movie',
    year: 2025,
    rating: 8.1,
    hue: 320,
    genres: ['Animation', 'Music'],
    kidSafe: true,
    duration: 12,
    addedAt: '2026-11-12',
    trending: true,
    director: 'NovaPlay Originals',
    cast: ['Procedural cast C'],
    synopsis:
      'Colour fields collide in a generated animated short built for testing HDR-ish gradients, subtitle styling and playback speed changes.',
    sources: mp4Ladder(2),
  },
  {
    id: 'signal-lost',
    title: 'Signal Lost',
    type: 'movie',
    year: 2024,
    rating: 7.6,
    hue: 205,
    genres: ['Mystery', 'Drama'],
    kidSafe: false,
    duration: 12,
    addedAt: '2026-11-05',
    recommended: true,
    director: 'NovaPlay Originals',
    cast: ['Procedural cast D'],
    synopsis:
      'A transmission engineer chases a pattern that should not exist. Demo short used to exercise A-B repeat, frame stepping and screenshot capture.',
    sources: mp4Ladder(3),
  },
  {
    id: 'deep-field',
    title: 'Deep Field',
    type: 'movie',
    year: 2026,
    rating: 9.0,
    hue: 220,
    genres: ['Documentary', 'Space'],
    kidSafe: true,
    duration: 12,
    addedAt: '2026-11-22',
    trending: true,
    recommended: true,
    director: 'NovaPlay Originals',
    cast: ['Narrated by NovaPlay'],
    synopsis:
      'A quiet generated documentary about scale, built to demonstrate multi-language demo subtitles and subtitle synchronisation controls.',
    sources: mp4Ladder(4),
  },
  {
    id: 'pulse-arcade',
    title: 'Pulse Arcade',
    type: 'movie',
    year: 2025,
    rating: 7.9,
    hue: 300,
    genres: ['Action', 'Retro'],
    kidSafe: true,
    duration: 12,
    addedAt: '2026-10-28',
    director: 'NovaPlay Originals',
    cast: ['Procedural cast E'],
    synopsis:
      'Neon grid chases and a driving synthetic score — the reference clip for bass boost and equalizer testing.',
    sources: mp4Ladder(5),
  },
  {
    id: 'lunar-tide',
    title: 'Lunar Tide',
    type: 'movie',
    year: 2023,
    rating: 8.3,
    hue: 190,
    genres: ['Sci-Fi', 'Drama'],
    kidSafe: true,
    duration: 12,
    addedAt: '2026-10-14',
    recommended: true,
    director: 'NovaPlay Originals',
    cast: ['Procedural cast F'],
    synopsis:
      'A cellular automaton ocean rises over a silent moon base. A calm demo clip for aspect-ratio and sleep-timer testing.',
    sources: mp4Ladder(6),
  },
  {
    id: 'big-buck-bunny',
    title: 'Big Buck Bunny',
    type: 'movie',
    year: 2008,
    rating: 8.2,
    hue: 95,
    genres: ['Animation', 'Comedy'],
    kidSafe: true,
    duration: 596,
    addedAt: '2026-09-30',
    director: 'Sacha Goedegebure',
    cast: ['Blender Institute'],
    license: 'CC BY 3.0 — Blender Foundation',
    synopsis:
      'A large rabbit takes revenge on three bullying rodents. The Blender Foundation open movie, streamed from a public sample host as an authorised Creative Commons title.',
    sources: [
      { id: '720', label: '720p', quality: '720p', kind: 'mp4', url: gtv('BigBuckBunny.mp4') },
      { id: 'hls', label: 'HLS test stream', quality: 'auto', kind: 'hls', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
    ],
  },
  {
    id: 'sintel',
    title: 'Sintel',
    type: 'movie',
    year: 2010,
    rating: 8.9,
    hue: 30,
    genres: ['Fantasy', 'Adventure'],
    kidSafe: false,
    duration: 888,
    addedAt: '2026-09-28',
    trending: true,
    director: 'Colin Levy',
    cast: ['Blender Institute'],
    license: 'CC BY 3.0 — Blender Foundation',
    synopsis:
      'A lone warrior searches for the dragon she raised. Blender Foundation open movie, streamed from a public sample host under Creative Commons.',
    sources: [{ id: '720', label: '720p', quality: '720p', kind: 'mp4', url: gtv('Sintel.mp4') }],
  },
  {
    id: 'elephants-dream',
    title: 'Elephants Dream',
    type: 'movie',
    year: 2006,
    rating: 7.4,
    hue: 15,
    genres: ['Animation', 'Surreal'],
    kidSafe: false,
    duration: 653,
    addedAt: '2026-09-26',
    director: 'Bassam Kurdali',
    cast: ['Blender Institute'],
    license: 'CC BY 2.5 — Blender Foundation',
    synopsis:
      'Two characters explore a strange mechanical world. The first Blender Foundation open movie, streamed under Creative Commons.',
    sources: [{ id: '720', label: '720p', quality: '720p', kind: 'mp4', url: gtv('ElephantsDream.mp4') }],
  },
  {
    id: 'tears-of-steel',
    title: 'Tears of Steel',
    type: 'movie',
    year: 2012,
    rating: 7.8,
    hue: 45,
    genres: ['Sci-Fi', 'Action'],
    kidSafe: false,
    duration: 734,
    addedAt: '2026-09-24',
    director: 'Ian Hubert',
    cast: ['Blender Institute'],
    license: 'CC BY 3.0 — Blender Foundation',
    synopsis:
      'Live action and visual effects combine in a futuristic Amsterdam. Blender Foundation open movie, streamed under Creative Commons.',
    sources: [{ id: '720', label: '720p', quality: '720p', kind: 'mp4', url: gtv('TearsOfSteel.mp4') }],
  },
];

const series = [
  {
    id: 'orbit-diaries',
    title: 'Orbit Diaries',
    type: 'series',
    year: 2026,
    rating: 8.5,
    hue: 240,
    genres: ['Sci-Fi', 'Drama'],
    kidSafe: true,
    duration: 36,
    addedAt: '2026-11-24',
    trending: true,
    recommended: true,
    director: 'NovaPlay Originals',
    cast: ['Procedural cast G', 'Procedural cast H'],
    synopsis:
      'Three short episodes from a station at the edge of the solar system. An original NovaPlay demo series that exercises episode switching and auto-next playback.',
    episodes: [
      {
        id: 's1e1',
        title: 'S1 E1 · First Light',
        duration: 12,
        synopsis: 'The station wakes up.',
        sources: mp4Ladder(7),
      },
      {
        id: 's1e2',
        title: 'S1 E2 · Static Bloom',
        duration: 12,
        synopsis: 'A garden grows in the dark.',
        sources: mp4Ladder(8),
      },
      {
        id: 's1e3',
        title: 'S1 E3 · Long Night',
        duration: 12,
        synopsis: 'The station goes quiet.',
        sources: mp4Ladder(9),
      },
    ],
  },
];

const RAW = [...movies, ...series];

export const CATALOG = RAW.map((item) => ({
  ...item,
  poster: `/api/art/${item.id}.svg`,
  backdrop: `/api/art/${item.id}-backdrop.svg`,
  subtitles: subs(item.id),
  episodes: item.episodes?.map((ep) => ({
    ...ep,
    subtitles: subs(item.id),
  })),
}));

export function allItems() {
  return CATALOG;
}

export function findItem(id) {
  return CATALOG.find((item) => item.id === id) || null;
}

export function genres() {
  const set = new Set();
  for (const item of CATALOG) for (const g of item.genres) set.add(g);
  return [...set].sort();
}

/** Sources for an item or one of its episodes. */
export function sourcesFor(item, episodeId) {
  if (!item) return [];
  if (item.type === 'series') {
    const ep = item.episodes?.find((e) => e.id === episodeId) || item.episodes?.[0];
    return ep?.sources || [];
  }
  return item.sources || [];
}
