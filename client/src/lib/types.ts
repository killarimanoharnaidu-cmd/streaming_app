export type ItemType = 'movie' | 'series';
export type SourceKind = 'mp4' | 'webm' | 'hls' | 'dash' | 'audio';

export interface MediaSource {
  id: string;
  label: string;
  quality: string;
  kind: SourceKind;
  url: string;
}

export interface SubtitleTrack {
  lang: string;
  label: string;
  url: string;
  default?: boolean;
}

export interface Episode {
  id: string;
  title: string;
  duration: number;
  synopsis: string;
  sources: MediaSource[];
  subtitles: SubtitleTrack[];
}

export interface MediaItem {
  id: string;
  title: string;
  type: ItemType;
  year: number;
  rating: number;
  hue: number;
  genres: string[];
  kidSafe: boolean;
  duration: number;
  addedAt: string;
  trending?: boolean;
  recommended?: boolean;
  director: string;
  cast: string[];
  synopsis: string;
  license?: string;
  poster: string;
  backdrop: string;
  subtitles: SubtitleTrack[];
  sources?: MediaSource[];
  episodes?: Episode[];
}

export interface NetworkStream {
  id: string;
  name: string;
  kind: SourceKind;
  url: string;
  note: string;
}

export interface HistoryEntry {
  itemId: string;
  episodeId?: string | null;
  position: number;
  duration: number;
  at: string;
}

export interface PlaylistEntry {
  itemId: string;
  episodeId?: string | null;
}

export interface Playlist {
  id: string;
  name: string;
  entries: PlaylistEntry[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
}

export interface DownloadRecord {
  id: string;
  itemId: string;
  episodeId?: string | null;
  title: string;
  quality: string;
  url: string;
  kind: SourceKind;
  status: 'queued' | 'downloading' | 'paused' | 'completed' | 'error';
  received: number;
  total: number;
  createdAt: string;
  error?: string;
}

export type SettingsValue = string | number | boolean;
export type Settings = Record<string, SettingsValue>;

export interface UserState {
  history: HistoryEntry[];
  continueWatching: HistoryEntry[];
  watchlist: string[];
  playlists: Playlist[];
  settings: Settings;
  notifications: AppNotification[];
  privateFolders: string[];
  downloads: DownloadRecord[];
}

export interface User {
  id: string;
  email: string;
  name: string;
  hue: number;
  kids: boolean;
  hasPin: boolean;
  createdAt?: string;
}

export interface LocalFile {
  id: string;
  name: string;
  size: number;
  type: string;
  folder: string;
  addedAt: string;
  kind: 'video' | 'audio' | 'subtitle' | 'unsupported';
  isPrivate: boolean;
  blob: Blob;
  /** Detected at import time for video files. */
  duration?: number;
  width?: number;
  height?: number;
  /** JPEG data URL captured from the file, used as poster/thumbnail. */
  poster?: string;
}
