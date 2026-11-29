import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Hls from 'hls.js';
import { useApp } from '../lib/store';
import { Icon, IconName } from '../components/Icon';
import { Spinner } from '../components/ui';
import { activeCue, Cue, parseSubtitles } from '../lib/subtitles';
import { ASPECT_MODES, EQ_PRESETS, QUALITIES, SPEEDS } from '../lib/settings';
import type { MediaSource, SourceKind } from '../lib/types';
import { getBlob, resolutionLabel, saveBlobToDevice } from '../lib/local';
import { clamp, fmtTime } from '../lib/util';

type MenuTab = 'speed' | 'quality' | 'audio' | 'subs' | 'aspect' | 'tools' | 'info' | 'sleep' | 'eq';

interface Media {
  url: string;
  kind: SourceKind;
  title: string;
  subtitle: string;
  quality?: string;
  sameOrigin: boolean;
  audioOnly: boolean;
  itemId: string | null;
  episodeId: string | null;
}

const EQ_FREQS = [60, 230, 910, 3600, 14000];

function parseBands(value: unknown): number[] {
  const arr = String(value || '0,0,0,0,0')
    .split(',')
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n));
  while (arr.length < 5) arr.push(0);
  return arr.slice(0, 5);
}

export default function Player() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    settings,
    setSetting,
    catalog,
    state,
    recordProgress,
    localFiles,
    getLocalUrl,
    addToPlaylist,
    isInWatchlist,
    toggleWatchlist,
    toast,
  } = useApp();

  const isLocal = location.pathname.startsWith('/watch-local/');
  const isStream = location.pathname === '/watch-stream';
  const offlineId = params.get('dl');
  const streamUrl = params.get('url') || '';
  const streamKind = (params.get('kind') || 'mp4') as SourceKind;
  const streamName = params.get('name') || 'Network stream';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<{ reset: () => void } | null>(null);
  const audioRef = useRef<{ ctx: AudioContext; gain: GainNode; bands: BiquadFilterNode[]; bass: BiquadFilterNode; delay: DelayNode } | null>(null);
  const hideTimer = useRef<number | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const lastTapRef = useRef<{ at: number; side: 'left' | 'right' | 'mid' }>({ at: 0, side: 'mid' });

  const item = useMemo(() => catalog.find((c) => c.id === id) || null, [catalog, id]);
  const episodes = item?.episodes || [];
  const [episodeId, setEpisodeId] = useState<string | null>(params.get('ep') || null);
  const activeEpisode = episodes.find((e) => e.id === episodeId) || episodes[0] || null;
  const sourceList: MediaSource[] = activeEpisode?.sources || item?.sources || [];
  // Honour the preferred quality from Settings: pick the matching MP4 rendition,
  // otherwise the closest one at or below the requested height.
  const preferredSource = useMemo(() => {
    const pref = String(settings.preferredQuality || 'auto');
    if (pref === 'auto') return null;
    const wanted = pref === '4K' ? 2160 : Number(pref.replace(/\D/g, '')) || 0;
    if (!wanted) return null;
    const candidates = sourceList
      .filter((s) => s.kind !== 'hls' && s.kind !== 'dash')
      .map((s) => ({ source: s, height: s.quality === '4K' ? 2160 : Number(String(s.quality).replace(/\D/g, '')) || 0 }))
      .filter((c) => c.height > 0);
    if (!candidates.length) return null;
    const exact = candidates.find((c) => c.height === wanted);
    if (exact) return exact.source;
    const atOrBelow = candidates.filter((c) => c.height <= wanted).sort((a, b) => b.height - a.height)[0];
    return (atOrBelow || candidates.sort((a, b) => b.height - a.height)[0]).source;
  }, [sourceList, settings.preferredQuality]);
  const [sourceId, setSourceId] = useState<string>(params.get('source') || preferredSource?.id || '');
  const activeSource = sourceList.find((s) => s.id === sourceId) || preferredSource || sourceList[0] || null;

  const [media, setMedia] = useState<Media | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState('HTML5');
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(Number(settings.defaultSpeed) || 1);
  const [aspect, setAspect] = useState(String(settings.aspect || 'contain'));
  const [locked, setLocked] = useState(false);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState<MenuTab | null>(null);
  const [hud, setHud] = useState<string | null>(null);
  const [dbl, setDbl] = useState<{ side: 'left' | 'right'; amount: number } | null>(null);
  const [brightness, setBrightness] = useState(1);
  const [levels, setLevels] = useState<{ index: number; label: string; height: number }[]>([]);
  const [level, setLevel] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<string[]>([]);
  const [audioTrack, setAudioTrack] = useState(-1);
  const [subs, setSubs] = useState<{ id: string; label: string; lang: string; url?: string }[]>([]);
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [subNote, setSubNote] = useState<string | null>(null);
  const [ab, setAb] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepLeft, setSleepLeft] = useState(0);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState(8);
  const [eqBlocked, setEqBlocked] = useState(false);
  const [playlistId, setPlaylistId] = useState('');
  const [startAt, setStartAt] = useState<number | null>(params.get('t') ? Number(params.get('t')) : null);

  const startSeconds = useMemo(() => {
    if (startAt && Number.isFinite(startAt)) return startAt;
    if (settings.resumePlayback && item) {
      const entry = state.continueWatching.find((c) => c.itemId === item.id && (c.episodeId || null) === (activeEpisode?.id || null));
      if (entry && entry.duration > 0 && entry.position < entry.duration - 15) return entry.position;
    }
    return null;
  }, [startAt, settings.resumePlayback, item, state.continueWatching, activeEpisode?.id]);

  /* ---------- media resolution ---------- */
  useEffect(() => {
    let alive = true;
    const resolve = async () => {
      setError(null);
      setLoading(true);
      setEnded(false);
      setTime(0);
      setDuration(0);
      if (isLocal) {
        const file = localFiles.find((f) => f.id === id);
        if (!file) {
          if (alive) {
            setError('This local file is no longer in your library.');
            setLoading(false);
          }
          return;
        }
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        const url = getLocalUrl(file);
        blobUrlRef.current = url;
        if (!alive) return;
        setMedia({
          url,
          kind: file.kind === 'audio' ? 'audio' : 'mp4',
          title: file.name,
          subtitle: `Local file · ${file.folder}`,
          quality:
            file.width && file.height ? `${resolutionLabel(file.width, file.height)} · ${file.width}×${file.height}` : undefined,
          sameOrigin: true,
          audioOnly: file.kind === 'audio',
          itemId: null,
          episodeId: null,
        });
        return;
      }
      if (isStream) {
        if (!streamUrl) {
          setError('No stream URL was supplied.');
          setLoading(false);
          return;
        }
        let sameOrigin = false;
        try {
          sameOrigin = new URL(streamUrl, window.location.origin).origin === window.location.origin;
        } catch {
          sameOrigin = false;
        }
        setMedia({
          url: streamUrl,
          kind: streamKind,
          title: streamName,
          subtitle: `${streamKind.toUpperCase()} network stream`,
          sameOrigin,
          audioOnly: streamKind === 'audio',
          itemId: null,
          episodeId: null,
        });
        return;
      }
      if (offlineId) {
        const record = state.downloads.find((d) => d.id === offlineId);
        const blob = await getBlob(offlineId);
        if (!blob) {
          setError('That download is missing from this device. Re-download it from the Downloads page.');
          setLoading(false);
          return;
        }
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        const url = URL.createObjectURL(blob);
        blobUrlRef.current = url;
        if (!alive) return;
        setMedia({
          url,
          kind: 'mp4',
          title: record?.title || item?.title || 'Downloaded video',
          subtitle: `Offline copy${record?.quality ? ` · ${record.quality}` : ''}`,
          sameOrigin: true,
          audioOnly: false,
          itemId: item?.id || null,
          episodeId: activeEpisode?.id || null,
        });
        return;
      }
      if (!item) {
        setError('That title is not in the catalogue.');
        setLoading(false);
        return;
      }
      if (!activeSource) {
        setError('No playable source is attached to this title.');
        setLoading(false);
        return;
      }
      setMedia({
        url: activeSource.url,
        kind: activeSource.kind,
        title: item.title,
        subtitle: activeEpisode ? `${activeEpisode.title} · ${activeSource.quality}` : `${activeSource.quality} · ${activeSource.label}`,
        sameOrigin: activeSource.url.startsWith('/'),
        audioOnly: activeSource.kind === 'audio',
        itemId: item.id,
        episodeId: activeEpisode?.id || null,
      });
    };
    void resolve();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isLocal, isStream, streamUrl, streamKind, streamName, offlineId, activeSource?.url, item?.id, activeEpisode?.id, localFiles.length]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  /* ---------- attach engine ---------- */
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !media) return;
    let disposed = false;
    setEngine(media.kind === 'hls' ? 'hls.js' : media.kind === 'dash' ? 'dash.js' : 'HTML5 native');
    setLevels([]);
    setLevel(-1);
    setAudioTracks([]);
    setAudioTrack(-1);
    setSubNote(null);

    if (media.kind === 'hls') {
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true, lowLatencyMode: true, capLevelToPlayerSize: true, backBufferLength: 60 });
        hlsRef.current = hls;
        hls.attachMedia(video);
        hls.loadSource(media.url);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (disposed) return;
          setLevels(
            hls.levels.map((l, index) => ({
              index,
              height: l.height || 0,
              label: l.height ? `${l.height}p` : `${Math.round((l.bitrate || 0) / 1000)} kbps`,
            })),
          );
          const tracks = hls.audioTracks.map((t) => `${t.name || t.lang || 'Track'}${t.lang ? ` (${t.lang})` : ''}`);
          setAudioTracks(tracks);
          setAudioTrack(hls.audioTrack);
          setLoading(false);
          void video.play().catch(() => undefined);
        });
        hls.on(Hls.Events.LEVEL_SWITCHED, (_evt, data) => setLevel(data.level));
        hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_evt, data) => setAudioTrack(data.id));
        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            toast('Network hiccup on the HLS stream — retrying.', 'info');
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setError('This HLS stream could not be played. The source may be offline or blocked by CORS.');
            setLoading(false);
            hls.destroy();
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = media.url;
      } else {
        setError('This browser has no HLS playback support.');
        setLoading(false);
      }
    } else if (media.kind === 'dash') {
      let player: { reset: () => void; getBitrateInfoListFor?: (t: string) => { height?: number; bitrate?: number }[] } | null = null;
      void import('dashjs').then((mod) => {
        if (disposed || !videoRef.current) return;
        const factory = (mod as unknown as { default?: { MediaPlayer: () => { create: () => typeof player } } }).default ||
          (mod as unknown as { MediaPlayer: () => { create: () => typeof player } });
        if (!factory?.MediaPlayer) {
          setError('DASH engine failed to load.');
          setLoading(false);
          return;
        }
        player = factory.MediaPlayer().create();
        dashRef.current = player as { reset: () => void };
        const dash = player as unknown as {
          initialize: (v: HTMLVideoElement, url: string, auto: boolean) => void;
          getBitrateInfoListFor: (t: string) => { height?: number; bitrate?: number }[];
          updateSettings: (s: unknown) => void;
        };
        dash.initialize(video, media.url, true);
        dash.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: settings.adaptiveStreaming !== false } } },
        });
        const bitrates = dash.getBitrateInfoListFor('video') || [];
        setLevels(
          bitrates.map((b, index) => ({
            index,
            height: b.height || 0,
            label: b.height ? `${b.height}p` : `${Math.round((b.bitrate || 0) / 1000)} kbps`,
          })),
        );
        setLoading(false);
        void video.play().catch(() => undefined);
      });
    } else {
      // Progressive MP4/WebM: assign the source directly and start playback once
      // the browser can decode it. A rejected autoplay promise is not an error.
      setError(null);
      video.src = media.url;
      video.load();
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => undefined);
    }

    return () => {
      disposed = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (dashRef.current) {
        dashRef.current.reset();
        dashRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media?.url, media?.kind]);

  /* ---------- subtitle tracks ---------- */
  useEffect(() => {
    const tracks = activeEpisode?.subtitles?.length ? activeEpisode.subtitles : item?.subtitles || [];
    const list = tracks.map((t) => ({ id: t.url, label: t.label, lang: t.lang, url: t.url }));
    setSubs(list);
    const preferred = String(settings.subtitleLang || 'en');
    const auto = list.find((t) => t.lang === preferred) || list.find((t) => t.lang.startsWith(preferred));
    setActiveSub(auto ? auto.id : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, activeEpisode?.id]);

  useEffect(() => {
    const track = subs.find((s) => s.id === activeSub);
    if (!track?.url) {
      setCues([]);
      return;
    }
    let alive = true;
    void fetch(track.url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('missing'))))
      .then((text) => {
        if (!alive) return;
        const parsed = parseSubtitles(text);
        setCues(parsed);
        if (!parsed.length) setSubNote('That subtitle file contained no readable cues.');
      })
      .catch(() => {
        if (alive) {
          setCues([]);
          setSubNote('Subtitle file could not be loaded.');
        }
      });
    return () => {
      alive = false;
    };
  }, [activeSub, subs]);

  /* ---------- audio graph ---------- */
  const ensureAudio = useCallback(() => {
    const video = videoRef.current;
    if (!video) return null;
    if (audioRef.current) return audioRef.current;
    if (!media?.sameOrigin) {
      setEqBlocked(true);
      return null;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(video);
      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 80;
      const bands = EQ_FREQS.map((freq, index) => {
        const filter = ctx.createBiquadFilter();
        filter.type = index === 0 ? 'lowshelf' : index === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1;
        return filter;
      });
      const delay = ctx.createDelay(2);
      const gain = ctx.createGain();
      let node: AudioNode = source;
      node.connect(bass);
      node = bass;
      for (const band of bands) {
        node.connect(band);
        node = band;
      }
      node.connect(delay);
      delay.connect(gain);
      gain.connect(ctx.destination);
      audioRef.current = { ctx, gain, bands, bass, delay };
      applyAudioSettings(audioRef.current);
      return audioRef.current;
    } catch {
      setEqBlocked(true);
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media?.sameOrigin, settings.eqBands, settings.bassBoost, settings.audioBoost, settings.audioDelay]);

  const applyAudioSettings = (graph: NonNullable<typeof audioRef.current>) => {
    const bands = parseBands(settings.eqBands);
    graph.bands.forEach((filter, i) => {
      filter.gain.value = bands[i] ?? 0;
    });
    graph.bass.gain.value = Number(settings.bassBoost) || 0;
    graph.gain.gain.value = clamp(Number(settings.audioBoost) || 1, 0, 4);
    graph.delay.delayTime.value = clamp((Number(settings.audioDelay) || 0) / 1000, 0, 2);
  };

  useEffect(() => {
    if (audioRef.current) applyAudioSettings(audioRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.eqBands, settings.bassBoost, settings.audioBoost, settings.audioDelay]);

  /* ---------- playback helpers ---------- */
  const showControls = useCallback(() => {
    setControls(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!menu) setControls(false);
    }, 3200);
  }, [menu]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      ensureAudio();
      if (audioRef.current?.ctx.state === 'suspended') void audioRef.current.ctx.resume();
      void video.play().catch(() => toast('Playback was blocked — tap play again.', 'info'));
    } else {
      video.pause();
    }
    showControls();
  }, [ensureAudio, showControls, toast]);

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      video.currentTime = clamp(video.currentTime + delta, 0, video.duration);
      showControls();
    },
    [showControls],
  );

  const changeVolume = useCallback((next: number) => {
    const video = videoRef.current;
    if (!video) return;
    const value = clamp(next, 0, 1);
    video.volume = value;
    video.muted = value === 0;
    setVolume(value);
    setMuted(value === 0);
  }, []);

  const applySpeed = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = value;
    video.preservesPitch = true;
    setSpeed(value);
    setSetting('defaultSpeed', value);
    setHud(`${value}x speed`);
  };

  const toggleFullscreen = () => {
    const shell = shellRef.current;
    if (!shell) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shell.requestFullscreen?.().catch(() => toast('Fullscreen is not available here.', 'info'));
  };

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (document.pictureInPictureEnabled) await video.requestPictureInPicture();
      else toast('Picture-in-Picture is not supported by this browser.', 'info');
    } catch {
      toast('Picture-in-Picture could not start.', 'info');
    }
  };

  const takeScreenshot = () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) saveBlobToDevice(blob, `novaplay-${Date.now()}.png`);
        else toast('Screenshot failed — the frame is protected.', 'error');
      }, 'image/png');
      toast('Screenshot saved to your device.', 'success');
    } catch {
      toast('Screenshot blocked by the stream (cross-origin frame).', 'error');
    }
  };

  const startCast = async () => {
    const video = videoRef.current as (HTMLVideoElement & { remote?: { prompt: () => Promise<void>; state?: string } }) | null;
    if (!video?.remote) {
      toast('This browser does not expose the Remote Playback API, so casting is unavailable.', 'info');
      return;
    }
    try {
      await video.remote.prompt();
      toast('Choose a cast device in the browser prompt.', 'info');
    } catch {
      toast('No cast device was available.', 'info');
    }
  };

  const frameStep = (dir: 1 | -1) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = clamp(video.currentTime + dir / 24, 0, video.duration || 0);
    setHud(dir > 0 ? 'Frame +1' : 'Frame −1');
  };

  const setSleep = (minutes: number) => {
    if (!minutes) {
      setSleepEndsAt(null);
      setSleepLeft(0);
      toast('Sleep timer off.', 'info');
      return;
    }
    const ends = Date.now() + minutes * 60_000;
    setSleepEndsAt(ends);
    setSleepLeft(minutes * 60);
    toast(`Sleep timer set for ${minutes} minutes.`, 'success');
  };

  /* ---------- progress + sleep timer ---------- */
  useEffect(() => {
    if (!media?.itemId || !playing) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      recordProgress({
        itemId: media.itemId as string,
        episodeId: media.episodeId,
        position: video.currentTime,
        duration: video.duration,
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [media?.itemId, media?.episodeId, playing, recordProgress]);

  useEffect(() => {
    if (!sleepEndsAt) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((sleepEndsAt - Date.now()) / 1000));
      setSleepLeft(left);
      if (left === 0) {
        videoRef.current?.pause();
        setSleepEndsAt(null);
        toast('Sleep timer finished — playback paused.', 'info');
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepEndsAt, toast]);

  useEffect(() => {
    if (Number(settings.sleepTimerMinutes) > 0) setSleep(Number(settings.sleepTimerMinutes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const step = Number(settings.seekStep) || 10;
      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'arrowright':
          seekBy(step);
          break;
        case 'arrowleft':
          seekBy(-step);
          break;
        case 'arrowup':
          e.preventDefault();
          changeVolume((videoRef.current?.volume ?? 1) + 0.1);
          setHud(`Volume ${Math.round(((videoRef.current?.volume ?? 1) + 0.1) * 100)}%`);
          break;
        case 'arrowdown':
          e.preventDefault();
          changeVolume((videoRef.current?.volume ?? 1) - 0.1);
          setHud(`Volume ${Math.round(((videoRef.current?.volume ?? 1) - 0.1) * 100)}%`);
          break;
        case 'm':
          changeVolume((videoRef.current?.volume ?? 1) === 0 ? 1 : 0);
          break;
        case 'f':
          toggleFullscreen();
          break;
        case 'p':
          void togglePip();
          break;
        case 's':
          takeScreenshot();
          break;
        case 'l':
          setLocked((v) => !v);
          setHud(locked ? 'Screen unlocked' : 'Screen locked');
          break;
        case 'c':
          setActiveSub((current) => (current ? null : subs[0]?.id || null));
          break;
        case 'escape':
          if (menu) setMenu(null);
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.seekStep, togglePlay, seekBy, changeVolume, menu, locked, subs, time]);

  /* ---------- media session ---------- */
  useEffect(() => {
    if (!('mediaSession' in navigator) || !media) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: media.title,
        artist: media.subtitle,
        album: 'NovaPlay',
        artwork: item ? [{ src: item.poster, sizes: '512x768', type: 'image/svg+xml' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => videoRef.current?.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-(Number(settings.seekStep) || 10)));
      navigator.mediaSession.setActionHandler('seekforward', () => seekBy(Number(settings.seekStep) || 10));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime != null && videoRef.current) videoRef.current.currentTime = details.seekTime;
      });
    } catch {
      /* Media Session is best-effort */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media?.url, item?.poster, settings.seekStep]);

  /* ---------- gestures ---------- */
  const gesture = useRef<{
    active: boolean;
    x: number;
    y: number;
    at: number;
    axis: 'none' | 'x' | 'y';
    side: 'left' | 'right' | 'mid';
    startVolume: number;
    startBrightness: number;
    startTime: number;
    moved: boolean;
  }>({ active: false, x: 0, y: 0, at: 0, axis: 'none', side: 'mid', startVolume: 1, startBrightness: 1, startTime: 0, moved: false });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / rect.width;
    const side: 'left' | 'right' | 'mid' = rel < 0.33 ? 'left' : rel > 0.67 ? 'right' : 'mid';
    gesture.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      at: Date.now(),
      axis: 'none',
      side,
      startVolume: videoRef.current?.volume ?? 1,
      startBrightness: brightness,
      startTime: videoRef.current?.currentTime ?? 0,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g.active || locked) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.axis === 'none' && Math.hypot(dx, dy) > 14) {
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      g.moved = true;
    }
    const sensitivity = Number(settings.swipeSensitivity) || 1;
    if (g.axis === 'x' && settings.gestureSeek !== false) {
      const span = e.currentTarget.getBoundingClientRect().width || 1;
      const delta = (dx / span) * 180 * sensitivity;
      const target = clamp(g.startTime + delta, 0, duration || 0);
      setHud(`${delta >= 0 ? '+' : ''}${Math.round(delta)}s → ${fmtTime(target)}`);
    } else if (g.axis === 'y') {
      const span = e.currentTarget.getBoundingClientRect().height || 1;
      const delta = (-dy / span) * 1.8 * sensitivity;
      if (g.side === 'left' && settings.gestureBrightness !== false) {
        const next = clamp(g.startBrightness + delta, 0.2, 1.8);
        setBrightness(next);
        setHud(`Brightness ${Math.round((next / 1.8) * 100)}%`);
      } else if (g.side === 'right' && settings.gestureVolume !== false) {
        const next = clamp(g.startVolume + delta, 0, 1);
        changeVolume(next);
        setHud(`Volume ${Math.round(next * 100)}%`);
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    g.active = false;
    if (locked) return;
    const dx = e.clientX - g.x;
    if (g.axis === 'x' && g.moved && settings.gestureSeek !== false) {
      const span = e.currentTarget.getBoundingClientRect().width || 1;
      const delta = (dx / span) * 180 * (Number(settings.swipeSensitivity) || 1);
      seekBy(delta);
      setHud(null);
      return;
    }
    if (g.axis === 'y' && g.moved) {
      setHud(null);
      return;
    }
    // tap / double tap
    const now = Date.now();
    const doubleTapMs = Number(settings.doubleTapSeek) || 10;
    if (now - lastTapRef.current.at < 300 && lastTapRef.current.side === g.side) {
      if (g.side !== 'mid') {
        const amount = g.side === 'right' ? doubleTapMs : -doubleTapMs;
        seekBy(amount);
        setDbl({ side: g.side, amount });
        window.setTimeout(() => setDbl(null), 650);
      }
      lastTapRef.current = { at: 0, side: 'mid' };
      return;
    }
    lastTapRef.current = { at: now, side: g.side };
    if (menu) {
      setMenu(null);
      return;
    }
    setControls((v) => !v);
  };

  /* ---------- ended / next ---------- */
  const nextTarget = useMemo(() => {
    if (!item) return null;
    if (episodes.length && activeEpisode) {
      const idx = episodes.findIndex((e) => e.id === activeEpisode.id);
      if (idx >= 0 && idx < episodes.length - 1) {
        return { kind: 'episode' as const, id: episodes[idx + 1].id, label: episodes[idx + 1].title };
      }
    }
    const sameType = catalog.filter((c) => c.type === item.type && c.id !== item.id && (!settings.kidsMode || c.kidSafe));
    const next = sameType[Math.floor(Math.random() * Math.max(1, sameType.length))];
    return next ? { kind: 'title' as const, id: next.id, label: next.title } : null;
  }, [item, episodes, activeEpisode, catalog, settings.kidsMode]);

  useEffect(() => {
    if (!ended || !nextTarget || settings.autoplayNext === false) return;
    setCountdown(8);
    const timer = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          window.clearInterval(timer);
          if (nextTarget.kind === 'episode' && item) navigate(`/watch/${item.id}?ep=${nextTarget.id}`);
          else navigate(`/watch/${nextTarget.id}`);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended, nextTarget?.id, settings.autoplayNext]);

  const currentCue = useMemo(() => {
    if (!cues.length) return null;
    const offset = Number(settings.subtitleOffset) || 0;
    return activeCue(cues, time - offset);
  }, [cues, time, settings.subtitleOffset]);

  const aspectStyle: React.CSSProperties = {
    objectFit: aspect === 'cover' || aspect === 'zoom' ? 'cover' : aspect === 'fill' ? 'fill' : 'contain',
    transform: aspect === 'zoom' ? 'scale(1.25)' : undefined,
    filter: brightness !== 1 ? `brightness(${brightness})` : undefined,
  };

  const videoInfo = useMemo(() => {
    const video = videoRef.current;
    const quality = video?.getVideoPlaybackQuality?.();
    return [
      ['Engine', engine],
      ['Source kind', media?.kind?.toUpperCase() || '—'],
      ['Resolution', video?.videoWidth ? `${video.videoWidth} × ${video.videoHeight}` : '—'],
      ['Duration', duration ? fmtTime(duration) : '—'],
      ['Aspect ratio', aspect],
      ['Playback rate', `${speed}x`],
      ['Volume', `${Math.round(volume * 100)}%${muted ? ' (muted)' : ''}`],
      ['Buffered', `${fmtTime(buffered)} ahead`],
      ['Audio tracks', audioTracks.length ? audioTracks.join(', ') : media?.audioOnly ? 'Single audio stream' : 'Not exposed by this browser'],
      ['Subtitle tracks', `${subs.length} available${activeSub ? ', 1 active' : ''}`],
      ['Rendered frames', quality ? String(quality.totalVideoFrames) : 'Not exposed'],
      ['Dropped frames', quality ? String(quality.droppedVideoFrames) : 'Not exposed'],
      ['Equalizer', eqBlocked ? 'Blocked (cross-origin audio)' : audioRef.current ? 'Active (Web Audio)' : 'Idle'],
      ['Decoder', 'Browser media pipeline (hardware-accelerated when available)'],
    ];
  }, [engine, media?.kind, media?.audioOnly, duration, aspect, speed, volume, muted, buffered, audioTracks, subs.length, activeSub, eqBlocked]);

  return (
    <div className={`player ${locked ? 'locked' : ''}`} ref={shellRef}>
      <div className="player-stage">
        {media ? (
          <video
            ref={videoRef}
            className="player-video"
            style={aspectStyle}
            playsInline
            crossOrigin={media.sameOrigin && !media.url.startsWith('blob:') ? 'anonymous' : undefined}
            loop={settings.loopVideo === true}
            poster={item?.backdrop}
            onClick={() => (locked ? setControls((v) => !v) : togglePlay())}
            onLoadedMetadata={(e) => {
              const video = e.currentTarget;
              setDuration(Number.isFinite(video.duration) ? video.duration : 0);
              if (startSeconds != null) {
                video.currentTime = clamp(startSeconds, 0, Math.max(0, (video.duration || 0) - 1));
                setStartAt(null);
              }
              video.volume = volume;
              video.playbackRate = speed;
            }}
            onTimeUpdate={(e) => {
              const video = e.currentTarget;
              setTime(video.currentTime);
              if (ab.a != null && ab.b != null && video.currentTime >= ab.b) {
                video.currentTime = ab.a;
              }
            }}
            onProgress={(e) => {
              const video = e.currentTarget;
              if (video.buffered.length) setBuffered(video.buffered.end(video.buffered.length - 1));
            }}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
              showControls();
            }}
            onPause={() => {
              setPlaying(false);
              setControls(true);
              if (media.itemId) {
                const video = videoRef.current;
                if (video && Number.isFinite(video.duration)) {
                  recordProgress({ itemId: media.itemId, episodeId: media.episodeId, position: video.currentTime, duration: video.duration });
                }
              }
            }}
            onWaiting={() => setLoading(true)}
            onPlaying={() => setLoading(false)}
            onCanPlay={() => setLoading(false)}
            onEnded={() => {
              setPlaying(false);
              setEnded(true);
              setControls(true);
            }}
            onVolumeChange={(e) => {
              setVolume(e.currentTarget.volume);
              setMuted(e.currentTarget.muted);
            }}
            onError={() => {
              if (media.kind === 'hls' || media.kind === 'dash') return;
              setLoading(false);
              setError(
                `This ${media.kind.toUpperCase()} file could not be decoded by your browser. The container or codec may be unsupported — try another source or convert it to MP4 (H.264/AAC).`,
              );
            }}
          />
        ) : null}

        {loading && !error ? (
          <div className="player-spinner">
            <Spinner size={54} />
          </div>
        ) : null}

        {error ? (
          <div className="player-error">
            <Icon name="info" size={30} />
            <h2>Cannot play this media</h2>
            <p>{error}</p>
            <div className="row-actions">
              <button type="button" className="btn btn-primary" onClick={() => navigate(-1)}>
                <Icon name="chevronLeft" size={15} /> Go back
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
                <Icon name="rotate" size={15} /> Retry
              </button>
            </div>
          </div>
        ) : null}

        {!locked ? (
          <div
            className="gesture-layer"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (gesture.current.active = false)}
            onDoubleClick={(e) => e.preventDefault()}
          >
            <div className="gesture-zone left" aria-hidden="true" />
            <div className="gesture-zone mid" aria-hidden="true" />
            <div className="gesture-zone right" aria-hidden="true" />
          </div>
        ) : null}

        {dbl ? (
          <div className={`dbl-hint ${dbl.side}`}>
            <Icon name={dbl.side === 'right' ? 'forward' : 'rewind'} size={22} />
            <span>
              {dbl.amount > 0 ? '+' : ''}
              {dbl.amount}s
            </span>
          </div>
        ) : null}

        {hud ? (
          <div className="gesture-hud">
            <span>{hud}</span>
          </div>
        ) : null}

        {currentCue && !locked ? (
          <div className="sub-overlay" aria-live="off">
            <p
              className="sub"
              style={{
                fontSize: `${(Number(settings.subtitleSize) || 100) * 0.22}vmin`,
                color: String(settings.subtitleColor || '#fff'),
                background: `rgba(0,0,0,${Number(settings.subtitleBackground) || 0.45})`,
                fontWeight: settings.subtitleBold ? 700 : 500,
              }}
            >
              {currentCue.text}
            </p>
          </div>
        ) : null}

        <div
          className="player-overlay"
          style={{ opacity: controls || menu ? 1 : 0, pointerEvents: controls || menu ? 'auto' : 'none', transition: 'opacity .22s ease' }}
        >
          <div className="player-top">
            <div className="player-top-bar">
              <button type="button" className="icon-btn" aria-label="Back" onClick={() => navigate(-1)}>
                <Icon name="chevronLeft" size={20} />
              </button>
              <div className="title-block">
                <strong>{media?.title || item?.title || 'Player'}</strong>
                <span className="tiny muted">{media?.subtitle || ''}</span>
              </div>
              <div className="spacer" />
              {sleepEndsAt ? <span className="badge">{fmtTime(sleepLeft)}</span> : null}
              <button type="button" className="icon-btn" aria-label="Lock screen" onClick={() => { setLocked(true); setControls(false); }}>
                <Icon name="lock" size={18} />
              </button>
              <button type="button" className="icon-btn" aria-label="Cast" onClick={() => void startCast()}>
                <Icon name="cast" size={18} />
              </button>
              <button type="button" className="icon-btn" aria-label="Picture in picture" onClick={() => void togglePip()}>
                <Icon name="pip" size={18} />
              </button>
              <button type="button" className="icon-btn" aria-label="Fullscreen" onClick={toggleFullscreen}>
                <Icon name="fullscreen" size={18} />
              </button>
            </div>
          </div>

          <div className="player-bottom">
            <div className="player-actions">
              <button type="button" className="icon-btn" aria-label="Rewind" onClick={() => seekBy(-(Number(settings.seekStep) || 10))}>
                <Icon name="rewind" size={22} />
              </button>
              <button type="button" className="icon-btn big" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
                <Icon name={playing ? 'pause' : 'play'} size={30} />
              </button>
              <button type="button" className="icon-btn" aria-label="Forward" onClick={() => seekBy(Number(settings.seekStep) || 10)}>
                <Icon name="forward" size={22} />
              </button>
              <button type="button" className="icon-btn" aria-label="Frame back" onClick={() => frameStep(-1)}>
                <Icon name="skipBack" size={18} />
              </button>
              <button type="button" className="icon-btn" aria-label="Frame forward" onClick={() => frameStep(1)}>
                <Icon name="skipForward" size={18} />
              </button>
              <div className="spacer" />
              <button type="button" className="icon-btn" aria-label="Mute" onClick={() => changeVolume(muted || volume === 0 ? 1 : 0)}>
                <Icon name={muted || volume === 0 ? 'volumeMute' : 'volume'} size={18} />
              </button>
              <input
                className="volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => changeVolume(Number(e.target.value))}
                aria-label="Volume"
              />
              <button type="button" className={`icon-btn ${menu === 'subs' ? 'active' : ''}`} aria-label="Subtitles" onClick={() => setMenu(menu === 'subs' ? null : 'subs')}>
                <Icon name="subtitles" size={18} />
              </button>
              <button type="button" className={`icon-btn ${menu === 'speed' ? 'active' : ''}`} aria-label="Playback speed" onClick={() => setMenu(menu === 'speed' ? null : 'speed')}>
                <span className="tiny" style={{ fontWeight: 700 }}>{speed}x</span>
              </button>
              <button type="button" className={`icon-btn ${menu ? 'active' : ''}`} aria-label="Player menu" onClick={() => setMenu(menu ? null : 'quality')}>
                <Icon name="settings" size={18} />
              </button>
            </div>

            <div className="seek">
              <div className="seek-bar">
                <div className="seek-buffer" style={{ width: `${duration ? (buffered / duration) * 100 : 0}%` }} />
                <div className="seek-played" style={{ width: `${duration ? (time / duration) * 100 : 0}%` }} />
                {ab.a != null ? <span className="ab-marker a" style={{ left: `${duration ? (ab.a / duration) * 100 : 0}%` }} /> : null}
                {ab.b != null ? <span className="ab-marker b" style={{ left: `${duration ? (ab.b / duration) * 100 : 0}%` }} /> : null}
                <span className="seek-thumb" style={{ left: `${duration ? (time / duration) * 100 : 0}%` }} />
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={time}
                  aria-label="Seek"
                  onChange={(e) => {
                    const video = videoRef.current;
                    if (video) video.currentTime = Number(e.target.value);
                    setTime(Number(e.target.value));
                  }}
                />
              </div>
              <div className="time-row">
                <span>{fmtTime(time)}</span>
                <span className="tiny muted">{media?.subtitle}</span>
                <span>{fmtTime(duration)}</span>
              </div>
            </div>
          </div>
        </div>

        {locked ? (
          <button type="button" className="unlock-fab" aria-label="Unlock screen" onClick={() => { setLocked(false); setControls(true); }}>
            <Icon name="unlock" size={20} />
          </button>
        ) : null}

        {menu ? (
          <div className="player-menu" role="dialog" aria-label="Player settings">
            <div className="menu-tabs">
              {([
                ['quality', 'Quality', 'settings'],
                ['speed', 'Speed', 'speed'],
                ['subs', 'Subtitles', 'subtitles'],
                ['audio', 'Audio', 'equalizer'],
                ['aspect', 'Aspect', 'aspect'],
                ['sleep', 'Sleep', 'clock'],
                ['tools', 'Tools', 'tool'],
                ['info', 'Info', 'info'],
              ] as [MenuTab, string, IconName][]).map(([id2, label, icon]) => (
                <button key={id2} type="button" className={`menu-tab ${menu === id2 ? 'active' : ''}`} onClick={() => setMenu(id2)}>
                  <Icon name={icon} size={15} /> {label}
                </button>
              ))}
            </div>

            <div className="menu-panel">
              {menu === 'quality' ? (
                <>
                  {media?.kind === 'hls' || media?.kind === 'dash' ? (
                    <div className="quality-list">
                      <button
                        type="button"
                        className={`menu-row ${level === -1 ? 'active' : ''}`}
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.currentLevel = -1;
                          setLevel(-1);
                        }}
                      >
                        Auto (adaptive) <span className="tiny muted">current: {levels.find((l) => l.index === level)?.label || 'auto'}</span>
                      </button>
                      {levels.map((l) => (
                        <button
                          key={l.index}
                          type="button"
                          className={`menu-row ${level === l.index ? 'active' : ''}`}
                          onClick={() => {
                            if (hlsRef.current) hlsRef.current.currentLevel = l.index;
                            const dash = dashRef.current as unknown as { setQualityFor?: (t: string, i: number) => void } | null;
                            dash?.setQualityFor?.('video', l.index);
                            setLevel(l.index);
                          }}
                        >
                          {l.label}
                        </button>
                      ))}
                      {!levels.length ? <p className="tiny muted">This stream has not published a rendition list yet.</p> : null}
                    </div>
                  ) : (
                    <div className="quality-list">
                      {sourceList.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`menu-row ${activeSource?.id === s.id ? 'active' : ''}`}
                          onClick={() => {
                            setSourceId(s.id);
                            setStartAt(null);
                            setMenu(null);
                          }}
                        >
                          {s.quality} <span className="tiny muted">{s.kind.toUpperCase()} · {s.label}</span>
                        </button>
                      ))}
                      {!sourceList.length ? (
                        <p className="tiny muted">
                          {media?.quality
                            ? `Playing at the file's native resolution: ${media.quality}.`
                            : 'This media plays at its original quality with no alternative renditions.'}
                        </p>
                      ) : null}
                    </div>
                  )}
                  <p className="tiny muted">Preferred quality in Settings: {String(settings.preferredQuality)}</p>
                </>
              ) : null}

              {menu === 'speed' ? (
                <div className="speed-grid">
                  {SPEEDS.map((s) => (
                    <button key={s} type="button" className={`chip ${speed === s ? 'active' : ''}`} onClick={() => applySpeed(s)}>
                      {s}x
                    </button>
                  ))}
                </div>
              ) : null}

              {menu === 'subs' ? (
                <>
                  <div className="quality-list">
                    <button type="button" className={`menu-row ${!activeSub ? 'active' : ''}`} onClick={() => setActiveSub(null)}>
                      Off
                    </button>
                    {subs.map((s) => (
                      <button key={s.id} type="button" className={`menu-row ${activeSub === s.id ? 'active' : ''}`} onClick={() => setActiveSub(s.id)}>
                        {s.label} <span className="tiny muted">{s.lang}</span>
                      </button>
                    ))}
                  </div>
                  {subNote ? <p className="tiny muted">{subNote}</p> : null}
                  <div className="input-row mt">
                    <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                      <Icon name="upload" size={15} /> Load file
                      <input
                        type="file"
                        accept=".srt,.vtt,.txt,.ass,.ssa"
                        hidden
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const text = await file.text();
                          const parsed = parseSubtitles(text);
                          if (!parsed.length) {
                            setSubNote('No cues found in that file.');
                            return;
                          }
                          const id2 = `local-${Date.now()}`;
                          setSubs((prev) => [...prev, { id: id2, label: file.name, lang: 'local' }]);
                          setCues(parsed);
                          setActiveSub(id2);
                          setSubNote(`${parsed.length} cues loaded from ${file.name}.`);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        const url = window.prompt('Subtitle URL (.vtt or .srt)');
                        if (!url) return;
                        const id2 = `url-${Date.now()}`;
                        setSubs((prev) => [...prev, { id: id2, label: 'Remote subtitle', lang: 'remote', url }]);
                        setActiveSub(id2);
                      }}
                    >
                      <Icon name="link" size={15} /> From URL
                    </button>
                  </div>
                  <div className="row-between mt">
                    <span className="small">Sync offset</span>
                    <span className="small muted">{(Number(settings.subtitleOffset) || 0).toFixed(1)}s</span>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSetting('subtitleOffset', Number((Number(settings.subtitleOffset) - 0.5).toFixed(1)))}>
                      −0.5s
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSetting('subtitleOffset', 0)}>
                      Reset
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSetting('subtitleOffset', Number((Number(settings.subtitleOffset) + 0.5).toFixed(1)))}>
                      +0.5s
                    </button>
                  </div>
                  <p className="tiny muted">Style (size, colour, background, bold) is configurable in Settings → Subtitles.</p>
                </>
              ) : null}

              {menu === 'audio' ? (
                <>
                  {audioTracks.length > 1 ? (
                    <div className="quality-list">
                      {audioTracks.map((t, index) => (
                        <button
                          key={`${t}-${index}`}
                          type="button"
                          className={`menu-row ${audioTrack === index ? 'active' : ''}`}
                          onClick={() => {
                            if (hlsRef.current) hlsRef.current.audioTrack = index;
                            const video = videoRef.current as (HTMLVideoElement & { audioTracks?: { length: number } }) | null;
                            if (video?.audioTracks && index < video.audioTracks.length) {
                              for (let i = 0; i < video.audioTracks.length; i += 1) {
                                (video.audioTracks as unknown as { [k: number]: { enabled: boolean } })[i].enabled = i === index;
                              }
                            }
                            setAudioTrack(index);
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="tiny muted">This media exposes a single audio track. Multi-track selection needs an HLS/DASH source with alternate audio renditions.</p>
                  )}
                  {eqBlocked ? (
                    <p className="tiny muted">Equalizer unavailable: this stream is cross-origin without CORS headers, so the browser blocks Web Audio processing.</p>
                  ) : (
                    <>
                      <div className="row-between mt">
                        <span className="small">Equalizer</span>
                        <select className="select" value={String(settings.eqPreset)} onChange={(e) => {
                          setSetting('eqPreset', e.target.value);
                          if (EQ_PRESETS[e.target.value]) setSetting('eqBands', EQ_PRESETS[e.target.value].join(','));
                          ensureAudio();
                        }} aria-label="Equalizer preset">
                          {Object.keys(EQ_PRESETS).map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                          <option value="custom">custom</option>
                        </select>
                      </div>
                      <div className="eq-sliders">
                        {parseBands(settings.eqBands).map((gain, index) => (
                          <div key={EQ_FREQS[index]} className="eq-slider">
                            <input
                              type="range"
                              min={-12}
                              max={12}
                              step={1}
                              value={gain}
                              aria-label={`${EQ_FREQS[index]} Hz`}
                              onChange={(e) => {
                                ensureAudio();
                                const next = parseBands(settings.eqBands);
                                next[index] = Number(e.target.value);
                                setSetting('eqBands', next.join(','));
                                setSetting('eqPreset', 'custom');
                              }}
                            />
                            <span className="tiny muted">{EQ_FREQS[index] >= 1000 ? `${EQ_FREQS[index] / 1000}k` : EQ_FREQS[index]}</span>
                          </div>
                        ))}
                      </div>
                      <div className="row-between">
                        <span className="small">Bass boost</span>
                        <span className="small muted">+{Number(settings.bassBoost)} dB</span>
                      </div>
                      <input type="range" min={0} max={12} step={1} value={Number(settings.bassBoost)} aria-label="Bass boost" onChange={(e) => { ensureAudio(); setSetting('bassBoost', Number(e.target.value)); }} />
                      <div className="row-between">
                        <span className="small">Audio delay</span>
                        <span className="small muted">{Number(settings.audioDelay)} ms</span>
                      </div>
                      <input type="range" min={0} max={2000} step={50} value={Number(settings.audioDelay)} aria-label="Audio delay" onChange={(e) => { ensureAudio(); setSetting('audioDelay', Number(e.target.value)); }} />
                    </>
                  )}
                </>
              ) : null}

              {menu === 'aspect' ? (
                <div className="aspect-row">
                  {ASPECT_MODES.map((mode) => (
                    <button key={mode} type="button" className={`chip ${aspect === mode ? 'active' : ''}`} onClick={() => { setAspect(mode); setSetting('aspect', mode); }}>
                      {mode}
                    </button>
                  ))}
                </div>
              ) : null}

              {menu === 'sleep' ? (
                <div className="sleep-row">
                  {[0, 15, 30, 45, 60].map((m) => (
                    <button key={m} type="button" className="chip" onClick={() => setSleep(m)}>
                      {m === 0 ? 'Off' : `${m} min`}
                    </button>
                  ))}
                  <button type="button" className="chip" onClick={() => setSleep(Math.max(1, Math.round((duration - time) / 60)))}>
                    End of video
                  </button>
                  {sleepEndsAt ? <p className="tiny muted">Pausing in {fmtTime(sleepLeft)}</p> : null}
                </div>
              ) : null}

              {menu === 'tools' ? (
                <div className="stack-sm">
                  <button type="button" className="menu-row" onClick={() => setAb({ a: time, b: ab.b })}>
                    <Icon name="repeat" size={16} /> Set A-B start at {fmtTime(time)}
                  </button>
                  <button type="button" className="menu-row" onClick={() => setAb({ a: ab.a, b: time })}>
                    <Icon name="repeat" size={16} /> Set A-B end at {fmtTime(time)}
                  </button>
                  <button type="button" className="menu-row" onClick={() => { setAb({ a: null, b: null }); toast('A-B repeat cleared.', 'info'); }}>
                    <Icon name="close" size={16} /> Clear A-B repeat
                  </button>
                  <button type="button" className="menu-row" onClick={takeScreenshot}>
                    <Icon name="camera" size={16} /> Capture screenshot
                  </button>
                  <button type="button" className="menu-row" onClick={() => void togglePip()}>
                    <Icon name="pip" size={16} /> Picture in Picture
                  </button>
                  <button type="button" className="menu-row" onClick={() => void startCast()}>
                    <Icon name="cast" size={16} /> Cast to device
                  </button>
                  {item ? (
                    <button type="button" className="menu-row" onClick={() => toggleWatchlist(item.id)}>
                      <Icon name="heart" size={16} /> {isInWatchlist(item.id) ? 'Remove from watchlist' : 'Add to watchlist'}
                    </button>
                  ) : null}
                  {item && state.playlists.length ? (
                    <div className="input-row">
                      <select className="select grow" value={playlistId} onChange={(e) => setPlaylistId(e.target.value)} aria-label="Playlist">
                        <option value="">Choose playlist…</option>
                        {state.playlists.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!playlistId}
                        onClick={() => {
                          if (!playlistId || !item) return;
                          addToPlaylist(playlistId, { itemId: item.id, episodeId: activeEpisode?.id || null });
                          toast('Added to playlist.', 'success');
                        }}
                      >
                        Add
                      </button>
                    </div>
                  ) : null}
                  {episodes.length ? (
                    <div className="input-row">
                      <select className="select grow" value={activeEpisode?.id || ''} onChange={(e) => { setEpisodeId(e.target.value); setStartAt(null); setMenu(null); }} aria-label="Episode">
                        {episodes.map((ep) => (
                          <option key={ep.id} value={ep.id}>
                            {ep.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {menu === 'info' ? (
                <div className="info-grid">
                  {videoInfo.map(([label, value]) => (
                    <div key={label} className="info-cell">
                      <span className="tiny muted">{label}</span>
                      <strong className="small">{value}</strong>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {ended ? (
          <div className="end-card">
            <div className="up-next">
              <span className="tiny muted">{nextTarget ? 'Up next' : 'Finished'}</span>
              <strong>{nextTarget ? nextTarget.label : media?.title}</strong>
              {nextTarget && settings.autoplayNext !== false ? <span className="tiny muted">Starting in {countdown}s</span> : null}
            </div>
            <div className="row-actions">
              {nextTarget ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (nextTarget.kind === 'episode' && item) navigate(`/watch/${item.id}?ep=${nextTarget.id}`);
                    else navigate(`/watch/${nextTarget.id}`);
                  }}
                >
                  <Icon name="play" size={16} /> Play next
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  const video = videoRef.current;
                  if (video) {
                    video.currentTime = 0;
                    void video.play();
                  }
                  setEnded(false);
                }}
              >
                <Icon name="rotate" size={16} /> Replay
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>
                Back to home
              </button>
            </div>
          </div>
        ) : null}

        {media?.audioOnly ? (
          <div className="player-audio-badge">
            <Icon name="music" size={16} /> Audio only
          </div>
        ) : null}
      </div>
    </div>
  );
}
