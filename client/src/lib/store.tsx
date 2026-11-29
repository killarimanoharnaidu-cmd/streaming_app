import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from './api';
import { mergeSettings } from './settings';
import {
  deleteBlob,
  deleteLocalFile,
  getBlob,
  listLocalFiles,
  putBlob,
  putLocalFile,
  saveBlobToDevice,
  storageEstimate,
  probeVideoFile,
} from './local';
import type {
  DownloadRecord,
  LocalFile,
  MediaItem,
  MediaSource,
  NetworkStream,
  Settings,
  SettingsValue,
  User,
  UserState,
} from './types';
import { kindForExtension, uid } from './util';

const GUEST_KEY = 'novaplay.guest.state';

const blankState = (): UserState => ({
  history: [],
  continueWatching: [],
  watchlist: [],
  playlists: [],
  settings: {},
  notifications: [],
  privateFolders: [],
  downloads: [],
});

function loadGuest(): UserState {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return blankState();
    const parsed = JSON.parse(raw) as Partial<UserState>;
    return { ...blankState(), ...parsed };
  } catch {
    return blankState();
  }
}

function saveGuest(state: UserState) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(state));
  } catch {
    /* storage full — ignore */
  }
}

export interface Toast {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'error';
}

export interface DownloadProgress {
  received: number;
  total: number;
  status: DownloadRecord['status'];
  error?: string;
}

interface AppApi {
  ready: boolean;
  user: User | null;
  state: UserState;
  settings: Settings;
  catalog: MediaItem[];
  streams: NetworkStream[];
  genres: string[];
  licensing: string;
  kidsMode: boolean;
  toasts: Toast[];
  localFiles: LocalFile[];
  localReady: boolean;
  downloadProgress: Record<string, DownloadProgress>;
  storage: { usage: number; quota: number };
  toast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: string) => void;
  setSetting: (key: string, value: SettingsValue) => void;
  patchState: (patch: Partial<UserState>) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateAccount: (patch: { name?: string; hue?: number; kids?: boolean }) => Promise<void>;
  setPin: (pin: string) => Promise<void>;
  removePin: () => Promise<void>;
  verifyPin: (pin: string) => Promise<boolean>;
  deleteAccount: () => Promise<void>;
  toggleWatchlist: (itemId: string) => void;
  isInWatchlist: (itemId: string) => boolean;
  recordProgress: (entry: { itemId: string; episodeId?: string | null; position: number; duration: number }) => void;
  removeContinue: (itemId: string, episodeId?: string | null) => void;
  createPlaylist: (name: string, entry?: { itemId: string; episodeId?: string | null }) => string;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, entry: { itemId: string; episodeId?: string | null }) => void;
  removeFromPlaylist: (id: string, index: number) => void;
  refreshLocal: () => Promise<void>;
  importLocalFiles: (files: File[]) => Promise<{ added: number; unsupported: number }>;
  removeLocalFile: (id: string) => Promise<void>;
  toggleLocalPrivate: (id: string) => Promise<void>;
  getLocalUrl: (file: LocalFile) => string;
  startDownload: (item: MediaItem, episodeId: string | null, source: MediaSource) => Promise<void>;
  pauseDownload: (id: string) => void;
  resumeDownload: (id: string) => Promise<void>;
  removeDownload: (id: string) => Promise<void>;
  saveDownload: (id: string, filename: string) => Promise<void>;
  clearCache: () => Promise<void>;
  resetSettings: () => void;
  refreshStorage: () => Promise<void>;
}

const Ctx = createContext<AppApi | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<UserState>(blankState);
  const [catalog, setCatalog] = useState<MediaItem[]>([]);
  const [streams, setStreams] = useState<NetworkStream[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [licensing, setLicensing] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [localFiles, setLocalFiles] = useState<LocalFile[]>([]);
  const [localReady, setLocalReady] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, DownloadProgress>>({});
  const [storage, setStorage] = useState({ usage: 0, quota: 0 });
  const stateRef = useRef(state);
  stateRef.current = state;
  const userRef = useRef(user);
  userRef.current = user;
  const controllers = useRef<Record<string, AbortController>>({});
  const saveTimer = useRef<number | null>(null);

  const settings = useMemo(() => mergeSettings(state.settings), [state.settings]);
  const kidsMode = settings.kidsMode === true;

  const toast = useCallback((message: string, kind: Toast['kind'] = 'info') => {
    const id = uid();
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const refreshStorage = useCallback(async () => {
    try {
      setStorage(await storageEstimate());
    } catch {
      /* ignore */
    }
  }, []);

  const refreshLocal = useCallback(async () => {
    try {
      const files = await listLocalFiles();
      setLocalFiles(files);
    } catch {
      setLocalFiles([]);
    } finally {
      setLocalReady(true);
    }
  }, []);

  // Initial load: catalogue + session.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.catalog();
        if (cancelled) return;
        setCatalog(data.items);
        setGenres(data.genres);
        setStreams(data.streams);
        setLicensing(data.licensing);
      } catch {
        if (!cancelled) toast('Could not load the catalogue. Check your connection.', 'error');
      }
      try {
        const me = await api.me();
        if (cancelled) return;
        if (me.user) {
          setUser(me.user);
          setState({ ...blankState(), ...(me.state || {}) });
        } else {
          setState(loadGuest());
        }
      } catch {
        if (!cancelled) setState(loadGuest());
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    refreshLocal();
    refreshStorage();
    return () => {
      cancelled = true;
    };
  }, [refreshLocal, refreshStorage, toast]);

  // Guest persistence.
  useEffect(() => {
    if (!ready || user) return;
    saveGuest(state);
  }, [state, ready, user]);

  // Theme + accent application.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = String(settings.theme || 'dark');
    root.dataset.accent = String(settings.accent || 'aurora');
    root.dataset.motion = settings.reduceMotion ? 'reduced' : 'full';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', settings.theme === 'light' ? '#f6f7fb' : '#05060a');
  }, [settings.theme, settings.accent, settings.reduceMotion]);

  const persistPatch = useCallback(
    (patch: Partial<UserState>) => {
      if (!userRef.current) return;
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        api.saveState(patch).catch(() => toast('Could not sync your library to the cloud.', 'error'));
      }, 350);
    },
    [toast],
  );

  const patchState = useCallback(
    (patch: Partial<UserState>) => {
      setState((prev) => ({ ...prev, ...patch }));
      persistPatch(patch);
    },
    [persistPatch],
  );

  const setSetting = useCallback(
    (key: string, value: SettingsValue) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, [key]: value };
        if (userRef.current) {
          if (saveTimer.current) window.clearTimeout(saveTimer.current);
          saveTimer.current = window.setTimeout(() => {
            api.saveSettings(nextSettings).catch(() => toast('Could not save that setting.', 'error'));
          }, 350);
        }
        return { ...prev, settings: nextSettings };
      });
    },
    [toast],
  );

  const applyAuth = useCallback((nextUser: User, nextState: UserState | null) => {
    setUser(nextUser);
    setState({ ...blankState(), ...(nextState || {}) });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      applyAuth(res.user, res.state);
      toast(`Welcome back, ${res.user.name}`, 'success');
    },
    [applyAuth, toast],
  );

  const register = useCallback(
    async (email: string, name: string, password: string) => {
      const res = await api.register({ email, name, password });
      applyAuth(res.user, res.state);
      toast('Account created. Your library now syncs.', 'success');
    },
    [applyAuth, toast],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    setUser(null);
    setState(loadGuest());
    toast('Signed out. Guest library is active.', 'info');
  }, [toast]);

  const updateAccount = useCallback(
    async (patch: { name?: string; hue?: number; kids?: boolean }) => {
      const res = await api.updateAccount(patch);
      setUser(res.user);
    },
    [],
  );

  const setPin = useCallback(
    async (pin: string) => {
      await api.setPin(pin);
      setUser((prev) => (prev ? { ...prev, hasPin: true } : prev));
      toast('PIN protection enabled.', 'success');
    },
    [toast],
  );

  const removePin = useCallback(async () => {
    await api.removePin();
    setUser((prev) => (prev ? { ...prev, hasPin: false } : prev));
    toast('PIN protection removed.', 'info');
  }, [toast]);

  const verifyPin = useCallback(async (pin: string) => {
    try {
      const res = await api.verifyPin(pin);
      return res.ok;
    } catch {
      return false;
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    await api.deleteAccount();
    setUser(null);
    setState(blankState());
    toast('Account deleted.', 'info');
  }, [toast]);

  const toggleWatchlist = useCallback(
    (itemId: string) => {
      const current = stateRef.current.watchlist;
      const exists = current.includes(itemId);
      patchState({ watchlist: exists ? current.filter((id) => id !== itemId) : [itemId, ...current] });
      toast(exists ? 'Removed from watchlist' : 'Added to watchlist', 'success');
    },
    [patchState, toast],
  );

  const isInWatchlist = useCallback((itemId: string) => state.watchlist.includes(itemId), [state.watchlist]);

  const recordProgress = useCallback(
    (entry: { itemId: string; episodeId?: string | null; position: number; duration: number }) => {
      const at = new Date().toISOString();
      const key = `${entry.itemId}:${entry.episodeId || ''}`;
      const record = {
        itemId: entry.itemId,
        episodeId: entry.episodeId || null,
        position: Math.max(0, Math.round(entry.position)),
        duration: Math.max(0, Math.round(entry.duration)),
        at,
      };
      setState((prev) => {
        const rest = prev.continueWatching.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key);
        const history = [record, ...prev.history.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key)].slice(0, 200);
        const continueWatching = record.position > 5 ? [record, ...rest].slice(0, 40) : rest;
        return { ...prev, continueWatching, history };
      });
      if (userRef.current) {
        api.progress(entry).catch(() => undefined);
      }
    },
    [],
  );

  const removeContinue = useCallback(
    (itemId: string, episodeId?: string | null) => {
      const key = `${itemId}:${episodeId || ''}`;
      patchState({ continueWatching: stateRef.current.continueWatching.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key) });
    },
    [patchState],
  );

  const createPlaylist = useCallback(
    (name: string, entry?: { itemId: string; episodeId?: string | null }) => {
      const id = uid();
      const playlist = {
        id,
        name: name.trim() || 'New playlist',
        entries: entry ? [{ itemId: entry.itemId, episodeId: entry.episodeId || null }] : [],
        createdAt: new Date().toISOString(),
      };
      patchState({ playlists: [...stateRef.current.playlists, playlist] });
      return id;
    },
    [patchState],
  );

  const renamePlaylist = useCallback(
    (id: string, name: string) => {
      patchState({
        playlists: stateRef.current.playlists.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p)),
      });
    },
    [patchState],
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      patchState({ playlists: stateRef.current.playlists.filter((p) => p.id !== id) });
      toast('Playlist deleted', 'info');
    },
    [patchState, toast],
  );

  const addToPlaylist = useCallback(
    (id: string, entry: { itemId: string; episodeId?: string | null }) => {
      patchState({
        playlists: stateRef.current.playlists.map((p) =>
          p.id === id ? { ...p, entries: [...p.entries, { itemId: entry.itemId, episodeId: entry.episodeId || null }] } : p,
        ),
      });
      toast('Added to playlist', 'success');
    },
    [patchState, toast],
  );

  const removeFromPlaylist = useCallback(
    (id: string, index: number) => {
      patchState({
        playlists: stateRef.current.playlists.map((p) =>
          p.id === id ? { ...p, entries: p.entries.filter((_, i) => i !== index) } : p,
        ),
      });
    },
    [patchState],
  );

  const importLocalFiles = useCallback(
    async (files: File[]) => {
      let added = 0;
      let unsupported = 0;
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        const kind = kindForExtension(ext);
        if (kind === 'unsupported') {
          unsupported += 1;
          continue;
        }
        const folder = (file as File & { webkitRelativePath?: string }).webkitRelativePath?.split('/').slice(0, -1).join('/') || 'Local files';
        let probe: { duration: number; width: number; height: number; poster?: string } | null = null;
        if (kind === 'video') {
          try {
            probe = await probeVideoFile(file);
          } catch {
            probe = null;
          }
        }
        const record: LocalFile = {
          id: uid(),
          name: file.name,
          size: file.size,
          type: file.type,
          folder,
          addedAt: new Date().toISOString(),
          kind,
          isPrivate: false,
          blob: file,
          duration: probe?.duration || undefined,
          width: probe?.width || undefined,
          height: probe?.height || undefined,
          poster: probe?.poster,
        };
        await putLocalFile(record);
        added += 1;
      }
      await refreshLocal();
      await refreshStorage();
      if (added) toast(`${added} file${added === 1 ? '' : 's'} added to your library`, 'success');
      if (unsupported) toast(`${unsupported} file(s) skipped: this browser build cannot decode that container.`, 'error');
      return { added, unsupported };
    },
    [refreshLocal, refreshStorage, toast],
  );

  const removeLocalFile = useCallback(
    async (id: string) => {
      await deleteLocalFile(id);
      await refreshLocal();
      await refreshStorage();
      toast('Removed from library', 'info');
    },
    [refreshLocal, refreshStorage, toast],
  );

  const toggleLocalPrivate = useCallback(
    async (id: string) => {
      const file = localFiles.find((f) => f.id === id);
      if (!file) return;
      await putLocalFile({ ...file, isPrivate: !file.isPrivate });
      await refreshLocal();
      toast(file.isPrivate ? 'Folder made visible' : 'Marked private — hidden behind your PIN', 'success');
    },
    [localFiles, refreshLocal, toast],
  );

  const getLocalUrl = useCallback((file: LocalFile) => URL.createObjectURL(file.blob), []);

  const updateDownload = useCallback(
    (id: string, patch: Partial<DownloadRecord>) => {
      setState((prev) => ({
        ...prev,
        downloads: prev.downloads.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
    },
    [],
  );

  const persistDownloads = useCallback(
    (next: DownloadRecord[]) => {
      setState((prev) => ({ ...prev, downloads: next }));
      if (userRef.current) api.saveState({ downloads: next }).catch(() => undefined);
    },
    [],
  );

  const runDownload = useCallback(
    async (record: DownloadRecord) => {
      const controller = new AbortController();
      controllers.current[record.id] = controller;
      setDownloadProgress((prev) => ({
        ...prev,
        [record.id]: { received: record.received, total: record.total, status: 'downloading' },
      }));
      updateDownload(record.id, { status: 'downloading', error: undefined });
      try {
        const headers: Record<string, string> = {};
        const startAt = record.received > 0 ? record.received : 0;
        if (startAt > 0) headers.Range = `bytes=${startAt}-`;
        const res = await fetch(record.url, { headers, signal: controller.signal });
        if (!res.ok) throw new Error(`Server responded ${res.status}`);
        const ranged = res.status === 206;
        const length = Number(res.headers.get('content-length') || 0);
        const total = length + (ranged ? startAt : 0);
        const reader = res.body?.getReader();
        if (!reader) throw new Error('Streaming download is not supported by this browser.');
        let received = ranged ? startAt : 0;
        const chunks: BlobPart[] = [];
        let lastTick = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const now = Date.now();
            if (now - lastTick > 400) {
              lastTick = now;
              setDownloadProgress((prev) => ({ ...prev, [record.id]: { received, total, status: 'downloading' } }));
            }
          }
        }
        const blob = new Blob(chunks, { type: res.headers.get('content-type') || 'video/mp4' });
        await putBlob(record.id, blob);
        setDownloadProgress((prev) => ({ ...prev, [record.id]: { received: blob.size, total: blob.size, status: 'completed' } }));
        updateDownload(record.id, { status: 'completed', received: blob.size, total: blob.size });
        const latest = stateRef.current.downloads.map((d) =>
          d.id === record.id ? { ...d, status: 'completed' as const, received: blob.size, total: blob.size } : d,
        );
        persistDownloads(latest);
        toast(`Download complete: ${record.title}`, 'success');
      } catch (error) {
        const aborted = error instanceof DOMException && error.name === 'AbortError';
        const message = aborted ? 'Paused' : error instanceof Error ? error.message : 'Download failed';
        setDownloadProgress((prev) => ({
          ...prev,
          [record.id]: { received: prev[record.id]?.received || 0, total: prev[record.id]?.total || 0, status: aborted ? 'paused' : 'error', error: message },
        }));
        updateDownload(record.id, { status: aborted ? 'paused' : 'error', error: aborted ? undefined : message });
        if (!aborted) toast(`Download failed: ${message}`, 'error');
      } finally {
        delete controllers.current[record.id];
      }
    },
    [persistDownloads, toast, updateDownload],
  );

  const startDownload = useCallback(
    async (item: MediaItem, episodeId: string | null, source: MediaSource) => {
      if (source.kind === 'hls' || source.kind === 'dash') {
        toast('Adaptive HLS/DASH streams cannot be saved offline. Choose a progressive MP4 source.', 'error');
        return;
      }
      const record: DownloadRecord = {
        id: uid(),
        itemId: item.id,
        episodeId,
        title: item.title,
        quality: source.quality,
        url: source.url,
        kind: source.kind,
        status: 'downloading',
        received: 0,
        total: 0,
        createdAt: new Date().toISOString(),
      };
      persistDownloads([record, ...stateRef.current.downloads]);
      await runDownload(record);
    },
    [persistDownloads, runDownload, toast],
  );

  const pauseDownload = useCallback((id: string) => {
    controllers.current[id]?.abort();
  }, []);

  const resumeDownload = useCallback(
    async (id: string) => {
      const record = stateRef.current.downloads.find((d) => d.id === id);
      if (!record) return;
      const progress = downloadProgress[id];
      const resumed = { ...record, received: progress?.received || record.received };
      await runDownload(resumed);
    },
    [downloadProgress, runDownload],
  );

  const removeDownload = useCallback(
    async (id: string) => {
      controllers.current[id]?.abort();
      await deleteBlob(id).catch(() => undefined);
      persistDownloads(stateRef.current.downloads.filter((d) => d.id !== id));
      setDownloadProgress((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await refreshStorage();
      toast('Download removed', 'info');
    },
    [persistDownloads, refreshStorage, toast],
  );

  const saveDownload = useCallback(
    async (id: string, filename: string) => {
      const blob = await getBlob(id);
      if (!blob) {
        toast('The downloaded file is no longer in browser storage.', 'error');
        return;
      }
      saveBlobToDevice(blob, filename);
    },
    [toast],
  );

  const clearCache = useCallback(async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    toast('Cached assets cleared. Reload for a fresh bundle.', 'success');
  }, [toast]);

  const resetSettings = useCallback(() => {
    setState((prev) => ({ ...prev, settings: {} }));
    if (userRef.current) api.saveSettings({}).catch(() => undefined);
    toast('Settings restored to defaults.', 'success');
  }, [toast]);

  const apiValue: AppApi = {
    ready,
    user,
    state,
    settings,
    catalog,
    streams,
    genres,
    licensing,
    kidsMode,
    toasts,
    localFiles,
    localReady,
    downloadProgress,
    storage,
    toast,
    dismissToast,
    setSetting,
    patchState,
    login,
    register,
    logout,
    updateAccount,
    setPin,
    removePin,
    verifyPin,
    deleteAccount,
    toggleWatchlist,
    isInWatchlist,
    recordProgress,
    removeContinue,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    refreshLocal,
    importLocalFiles,
    removeLocalFile,
    toggleLocalPrivate,
    getLocalUrl,
    startDownload,
    pauseDownload,
    resumeDownload,
    removeDownload,
    saveDownload,
    clearCache,
    resetSettings,
    refreshStorage,
  };

  return <Ctx.Provider value={apiValue}>{children}</Ctx.Provider>;
}

export function useApp(): AppApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { ApiError };
