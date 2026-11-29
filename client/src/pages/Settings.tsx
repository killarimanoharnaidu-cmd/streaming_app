import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/store';
import { Modal, RangeRow, Segmented, Toggle } from '../components/ui';
import { Icon, IconName } from '../components/Icon';
import { ACCENTS, EQ_PRESETS, QUALITIES, SPEEDS, ASPECT_MODES } from '../lib/settings';
import { fmtBytes } from '../lib/util';

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'general', label: 'General', icon: 'settings' },
  { id: 'player', label: 'Player', icon: 'play' },
  { id: 'video', label: 'Video', icon: 'film' },
  { id: 'audio', label: 'Audio', icon: 'equalizer' },
  { id: 'subtitles', label: 'Subtitles', icon: 'subtitles' },
  { id: 'streaming', label: 'Streaming', icon: 'cloud' },
  { id: 'network', label: 'Network', icon: 'network' },
  { id: 'privacy', label: 'Privacy & security', icon: 'shield' },
  { id: 'downloads', label: 'Downloads', icon: 'download' },
  { id: 'storage', label: 'Storage', icon: 'storage' },
  { id: 'notifications', label: 'Notifications', icon: 'bell' },
  { id: 'about', label: 'About', icon: 'info' },
];

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'pt', label: 'Português' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'ar', label: 'العربية' },
  { value: 'ja', label: '日本語' },
];

export default function SettingsPage() {
  const {
    settings,
    setSetting,
    user,
    logout,
    setPin,
    removePin,
    deleteAccount,
    resetSettings,
    clearCache,
    refreshStorage,
    storage,
    state,
    patchState,
    toast,
    kidsMode,
    localFiles,
  } = useApp();
  const [tab, setTab] = useState('general');
  const [pinModal, setPinModal] = useState<null | 'set' | 'remove'>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [busy, setBusy] = useState(false);

  const eqBands = useMemo(() => String(settings.eqBands || '0,0,0,0,0').split(',').map((n) => Number(n) || 0), [settings.eqBands]);
  const pct = storage.quota > 0 ? Math.min(100, (storage.usage / storage.quota) * 100) : 0;
  const connection = (navigator as unknown as { connection?: { effectiveType?: string; downlink?: number } }).connection;

  const setBand = (index: number, value: number) => {
    const next = eqBands.slice();
    next[index] = value;
    setSetting('eqBands', next.join(','));
    setSetting('eqPreset', 'custom');
  };

  const applyPreset = (preset: string) => {
    setSetting('eqPreset', preset);
    if (EQ_PRESETS[preset]) setSetting('eqBands', EQ_PRESETS[preset].join(','));
  };

  const submitPin = async () => {
    if (!/^\d{4,8}$/.test(pinValue)) {
      setPinError('Use 4 to 8 digits.');
      return;
    }
    setBusy(true);
    try {
      if (pinModal === 'set') {
        await setPin(pinValue);
        toast('PIN saved. Private files and kids lock now use it.', 'success');
      } else {
        await removePin();
        toast('PIN removed.', 'info');
      }
      setPinModal(null);
      setPinValue('');
      setPinError('');
    } catch (error) {
      setPinError(error instanceof Error ? error.message : 'Could not update PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="small muted">Every control here changes real player, catalogue and privacy behaviour.</p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            resetSettings();
            toast('Settings restored to defaults.', 'info');
          }}
        >
          <Icon name="rotate" size={15} /> Reset settings
        </button>
      </div>

      <div className="settings-nav" role="tablist" aria-label="Settings sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <Icon name={t.icon} size={15} /> {t.label}
          </button>
        ))}
      </div>

      <div className="settings-panel">
        {tab === 'general' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Theme</strong>
                <span className="tiny muted">Dark is the default premium look; light mode keeps the glass surfaces.</span>
              </div>
              <div className="setting-control">
                <Segmented
                  ariaLabel="Theme"
                  value={String(settings.theme)}
                  onChange={(v) => setSetting('theme', v)}
                  options={[
                    { value: 'dark', label: 'Dark' },
                    { value: 'light', label: 'Light' },
                  ]}
                />
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Accent colour</strong>
                <span className="tiny muted">Applied to buttons, rails, seek bar and highlights.</span>
              </div>
              <div className="setting-control">
                <div className="accent-swatches">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`accent-swatch ${settings.accent === a.id ? 'active' : ''}`}
                      style={{ background: `linear-gradient(135deg, ${a.from}, ${a.to})` }}
                      onClick={() => setSetting('accent', a.id)}
                      aria-label={`${a.name} accent`}
                      title={a.name}
                    />
                  ))}
                </div>
              </div>
            </div>
            <Toggle checked={settings.reduceMotion === true} onChange={(v) => setSetting('reduceMotion', v)} label="Reduce motion and animations" />
            <div className="setting-row">
              <div className="setting-text">
                <strong>Preferred language</strong>
                <span className="tiny muted">Used for audio/subtitle preference and date formatting.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.language)} onChange={(e) => setSetting('language', e.target.value)} aria-label="Preferred language">
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        ) : null}

        {tab === 'player' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Default playback speed</strong>
                <span className="tiny muted">All ten speeds are available live in the player.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.defaultSpeed)} onChange={(e) => setSetting('defaultSpeed', Number(e.target.value))} aria-label="Default speed">
                  {SPEEDS.map((s) => (
                    <option key={s} value={s}>
                      {s}x
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <RangeRow label="Skip / rewind step" hint="Used by the ±10s buttons and arrow keys." value={Number(settings.seekStep)} min={5} max={60} step={5} onChange={(v) => setSetting('seekStep', v)} format={(v) => `${v}s`} />
            <RangeRow label="Double-tap seek" hint="Double-tap the left or right side of the video." value={Number(settings.doubleTapSeek)} min={5} max={60} step={5} onChange={(v) => setSetting('doubleTapSeek', v)} format={(v) => `${v}s`} />
            <RangeRow label="Gesture sensitivity" hint="Higher values need a shorter swipe for the same change." value={Number(settings.swipeSensitivity)} min={0.5} max={2} step={0.1} onChange={(v) => setSetting('swipeSensitivity', v)} format={(v) => `${v.toFixed(1)}x`} />
            <Toggle checked={settings.gestureBrightness === true} onChange={(v) => setSetting('gestureBrightness', v)} label="Swipe up/down on the left for brightness" />
            <Toggle checked={settings.gestureVolume === true} onChange={(v) => setSetting('gestureVolume', v)} label="Swipe up/down on the right for volume" />
            <Toggle checked={settings.gestureSeek === true} onChange={(v) => setSetting('gestureSeek', v)} label="Swipe horizontally to seek" />
            <Toggle checked={settings.autoplayNext === true} onChange={(v) => setSetting('autoplayNext', v)} label="Auto-play the next episode or title" />
            <Toggle checked={settings.resumePlayback === true} onChange={(v) => setSetting('resumePlayback', v)} label="Resume from last position" />
            <Toggle checked={settings.backgroundPlayback === true} onChange={(v) => setSetting('backgroundPlayback', v)} label="Keep audio playing in the background" />
            <Toggle checked={settings.loopVideo === true} onChange={(v) => setSetting('loopVideo', v)} label="Loop the current video" />
            <div className="setting-row">
              <div className="setting-text">
                <strong>Default sleep timer</strong>
                <span className="tiny muted">The player counts down and pauses automatically.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.sleepTimerMinutes)} onChange={(e) => setSetting('sleepTimerMinutes', Number(e.target.value))} aria-label="Default sleep timer">
                  {[0, 15, 30, 45, 60, 90].map((m) => (
                    <option key={m} value={m}>
                      {m === 0 ? 'Off' : `${m} min`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        ) : null}

        {tab === 'video' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Default aspect ratio</strong>
                <span className="tiny muted">Also switchable live from the player.</span>
              </div>
              <div className="setting-control">
                <Segmented ariaLabel="Aspect ratio" value={String(settings.aspect)} onChange={(v) => setSetting('aspect', v)} options={ASPECT_MODES.map((m) => ({ value: m, label: m }))} />
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Preferred quality</strong>
                <span className="tiny muted">Auto uses adaptive bitrate on HLS/DASH streams.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.preferredQuality)} onChange={(e) => setSetting('preferredQuality', e.target.value)} aria-label="Preferred quality">
                  {QUALITIES.map((q) => (
                    <option key={q} value={q}>
                      {q === 'auto' ? 'Auto (adaptive)' : q}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Toggle checked={settings.adaptiveStreaming === true} onChange={(v) => setSetting('adaptiveStreaming', v)} label="Adaptive bitrate streaming (HLS/DASH)" />
            <Toggle checked={settings.dataSaver === true} onChange={(v) => setSetting('dataSaver', v)} label="Data saver — prefer lower bitrate renditions" />
            <div className="notice">
              <Icon name="info" size={16} /> Decoding is done by the browser engine (hardware-accelerated where the device allows). NovaPlay reports
              the active engine and codec on the player's Info panel; multi-core/software decoder toggles are Android-only APIs and are not
              exposed to web apps.
            </div>
          </>
        ) : null}

        {tab === 'audio' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Equalizer preset</strong>
                <span className="tiny muted">Applied through a real Web Audio 5-band filter chain.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.eqPreset)} onChange={(e) => applyPreset(e.target.value)} aria-label="Equalizer preset">
                  {Object.keys(EQ_PRESETS).map((p) => (
                    <option key={p} value={p}>
                      {p[0].toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                  <option value="custom">Custom</option>
                </select>
              </div>
            </div>
            <div className="eq-sliders">
              {[60, 230, 910, 3600, 14000].map((freq, i) => (
                <div key={freq} className="eq-slider">
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={eqBands[i] ?? 0}
                    onChange={(e) => setBand(i, Number(e.target.value))}
                    aria-label={`${freq} Hz gain`}
                  />
                  <span className="tiny muted">{freq >= 1000 ? `${freq / 1000}k` : freq}</span>
                  <span className="tiny">{eqBands[i] > 0 ? `+${eqBands[i]}` : eqBands[i]} dB</span>
                </div>
              ))}
            </div>
            <RangeRow label="Bass boost" hint="Low-shelf boost at 80 Hz." value={Number(settings.bassBoost)} min={0} max={12} step={1} onChange={(v) => setSetting('bassBoost', v)} format={(v) => `+${v} dB`} />
            <RangeRow label="Volume boost" hint="Output gain above unity for quiet tracks." value={Number(settings.audioBoost)} min={1} max={2} step={0.1} onChange={(v) => setSetting('audioBoost', v)} format={(v) => `${v.toFixed(1)}x`} />
            <RangeRow label="Audio delay" hint="Positive delays audio; negative advances the video clock on the next start." value={Number(settings.audioDelay)} min={-2000} max={2000} step={50} onChange={(v) => setSetting('audioDelay', v)} format={(v) => `${v} ms`} />
            <div className="notice">
              <Icon name="info" size={16} /> Audio processing needs same-origin media (or a CORS-enabled stream). NovaPlay tells you when a
              cross-origin stream blocks the equalizer instead of pretending it applied.
            </div>
          </>
        ) : null}

        {tab === 'subtitles' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Preferred subtitle language</strong>
                <span className="tiny muted">Auto-selects a matching track when a title offers one.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.subtitleLang)} onChange={(e) => setSetting('subtitleLang', e.target.value)} aria-label="Subtitle language">
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <RangeRow label="Subtitle size" hint="Live preview in the player." value={Number(settings.subtitleSize)} min={70} max={200} step={5} onChange={(v) => setSetting('subtitleSize', v)} format={(v) => `${v}%`} />
            <div className="setting-row">
              <div className="setting-text">
                <strong>Subtitle colour</strong>
                <span className="tiny muted">Text colour of the caption overlay.</span>
              </div>
              <div className="setting-control">
                <input type="color" value={String(settings.subtitleColor)} onChange={(e) => setSetting('subtitleColor', e.target.value)} aria-label="Subtitle colour" />
              </div>
            </div>
            <RangeRow label="Caption background" hint="Opacity of the caption backdrop." value={Number(settings.subtitleBackground)} min={0} max={1} step={0.05} onChange={(v) => setSetting('subtitleBackground', v)} format={(v) => `${Math.round(v * 100)}%`} />
            <RangeRow label="Subtitle sync offset" hint="Shifts captions earlier (negative) or later (positive)." value={Number(settings.subtitleOffset)} min={-10} max={10} step={0.1} onChange={(v) => setSetting('subtitleOffset', v)} format={(v) => `${v.toFixed(1)}s`} />
            <Toggle checked={settings.subtitleBold === true} onChange={(v) => setSetting('subtitleBold', v)} label="Bold captions" />
            <p className="tiny muted">
              Supported formats: WebVTT (.vtt) and SubRip (.srt) — both parsed locally in the browser. .ass/.ssa styling is not supported by web
              engines; those files are listed but rendered as plain text.
            </p>
          </>
        ) : null}

        {tab === 'streaming' ? (
          <>
            <Toggle checked={settings.autoplayStreams === true} onChange={(v) => setSetting('autoplayStreams', v)} label="Auto-play when opening a stream or title" />
            <Toggle checked={settings.adaptiveStreaming === true} onChange={(v) => setSetting('adaptiveStreaming', v)} label="Adaptive bitrate (HLS/DASH)" />
            <div className="setting-row">
              <div className="setting-text">
                <strong>Default quality</strong>
                <span className="tiny muted">Falls back to the nearest available rendition.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.preferredQuality)} onChange={(e) => setSetting('preferredQuality', e.target.value)} aria-label="Streaming quality">
                  {QUALITIES.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="notice">
              <Icon name="info" size={16} /> Stream only content you own, have permission to distribute, or are legally authorised to access.
              NovaPlay ships an original demo catalogue plus Creative Commons open movies — no copyrighted commercial sources.
            </div>
            <Link className="btn btn-ghost btn-sm" to="/browse?tab=streams">
              <Icon name="network" size={15} /> Open network stream input
            </Link>
          </>
        ) : null}

        {tab === 'network' ? (
          <>
            <div className="list">
              <div className="list-row">
                <Icon name="wifi" size={16} />
                <div className="row-main">
                  <strong>Connection</strong>
                  <span className="tiny muted">
                    {navigator.onLine ? 'Online' : 'Offline'}
                    {connection?.effectiveType ? ` · ${connection.effectiveType}` : ''}
                    {connection?.downlink ? ` · ~${connection.downlink} Mbps` : ''}
                  </span>
                </div>
              </div>
              <div className="list-row">
                <Icon name="network" size={16} />
                <div className="row-main">
                  <strong>Stream protocols</strong>
                  <span className="tiny muted">HTTP progressive, HTTPS, HLS (hls.js) and DASH (dash.js) are supported in-app.</span>
                </div>
              </div>
            </div>
            <p className="tiny muted">
              Browsers do not expose proxy or bandwidth configuration to web apps. Network settings therefore cover protocol selection, data
              saver and quality caps, which are applied by the player.
            </p>
            <Link className="btn btn-ghost btn-sm" to="/browse?tab=streams">
              <Icon name="link" size={15} /> Stream a URL
            </Link>
          </>
        ) : null}

        {tab === 'privacy' ? (
          <>
            <Toggle checked={kidsMode} onChange={(v) => setSetting('kidsMode', v)} label="Kids mode — hide non kid-safe catalogue titles" />
            <Toggle checked={settings.hidePrivate === true} onChange={(v) => setSetting('hidePrivate', v)} label="Hide private local files behind my PIN" />
            <Toggle checked={settings.lockOnBackground === true} onChange={(v) => setSetting('lockOnBackground', v)} label="Lock the player when the app loses focus" />
            <div className="setting-row">
              <div className="setting-text">
                <strong>App PIN</strong>
                <span className="tiny muted">
                  {user?.hasPin ? 'A PIN is set. It unlocks private files and kids lock.' : user ? 'No PIN set yet — add one to protect private files.' : 'Sign in to enable PIN protection.'}
                </span>
              </div>
              <div className="setting-control">
                {user?.hasPin ? (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setPinModal('remove')}>
                    Remove PIN
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" disabled={!user} onClick={() => setPinModal('set')}>
                    Set PIN
                  </button>
                )}
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Session</strong>
                <span className="tiny muted">{user ? `Signed in as ${user.email}` : 'Browsing as a guest — progress stays on this device.'}</span>
              </div>
              <div className="setting-control">
                {user ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void logout()}>
                    <Icon name="logout" size={15} /> Sign out
                  </button>
                ) : (
                  <Link className="btn btn-primary btn-sm" to="/profile">
                    Sign in
                  </Link>
                )}
              </div>
            </div>
            {user ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  if (window.confirm('Delete your account and all synced data? This cannot be undone.')) void deleteAccount();
                }}
              >
                <Icon name="trash" size={15} /> Delete account
              </button>
            ) : null}
            <p className="tiny muted">
              Passwords are hashed with scrypt and sessions use signed, HttpOnly cookies. Local files and downloads never leave this device.
            </p>
          </>
        ) : null}

        {tab === 'downloads' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>Download quality</strong>
                <span className="tiny muted">Chosen source must be progressive MP4.</span>
              </div>
              <div className="setting-control">
                <select className="select" value={String(settings.downloadQuality)} onChange={(e) => setSetting('downloadQuality', e.target.value)} aria-label="Download quality">
                  {QUALITIES.filter((q) => q !== 'auto').map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Toggle checked={settings.downloadWifiOnly === true} onChange={(v) => setSetting('downloadWifiOnly', v)} label="Warn when downloading on mobile data" />
            <div className="setting-row">
              <div className="setting-text">
                <strong>Storage location</strong>
                <span className="tiny muted">Downloads live in this browser's IndexedDB. Use “Save to device” for a real file.</span>
              </div>
              <div className="setting-control">
                <span className="tag">Browser storage</span>
              </div>
            </div>
            <Link className="btn btn-ghost btn-sm" to="/downloads">
              <Icon name="download" size={15} /> Open download manager
            </Link>
          </>
        ) : null}

        {tab === 'storage' ? (
          <>
            <div className="list-row">
              <Icon name="storage" size={16} />
              <div className="row-main">
                <strong>
                  {fmtBytes(storage.usage)} used of {fmtBytes(storage.quota)}
                </strong>
                <div className="storage-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </div>
                <span className="tiny muted">
                  {localFiles.length} local file(s) · {state.downloads.length} download(s)
                </span>
              </div>
            </div>
            <div className="row-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refreshStorage()}>
                <Icon name="rotate" size={15} /> Recalculate
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  void clearCache();
                }}
              >
                <Icon name="trash" size={15} /> Clear cache
              </button>
              <Link className="btn btn-ghost btn-sm" to="/library">
                <Icon name="folder" size={15} /> Manage local library
              </Link>
            </div>
            <p className="tiny muted">Clearing the cache removes cached artwork/stream data; downloaded videos are managed from the Downloads page.</p>
          </>
        ) : null}

        {tab === 'notifications' ? (
          <>
            <Toggle checked={settings.notificationsEnabled === true} onChange={(v) => setSetting('notificationsEnabled', v)} label="In-app notifications" />
            <Toggle checked={settings.notifyNewContent === true} onChange={(v) => setSetting('notifyNewContent', v)} label="Notify me about newly added titles" />
            <Toggle checked={settings.notifyDownloads === true} onChange={(v) => setSetting('notifyDownloads', v)} label="Notify me when downloads finish" />
            <div className="section-head">
              <h2>Recent</h2>
              {state.notifications.length ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => patchState({ notifications: [] })}>
                  Clear all
                </button>
              ) : null}
            </div>
            <div className="list">
              {state.notifications.length === 0 ? (
                <p className="small muted">Nothing yet. Playback, downloads and account events appear here.</p>
              ) : (
                state.notifications.slice(0, 12).map((n) => (
                  <div key={n.id} className="list-row">
                    <Icon name="bell" size={16} />
                    <div className="row-main">
                      <strong>{n.title}</strong>
                      <span className="tiny muted">
                        {n.body} · {new Date(n.at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="tiny muted">
              Push notifications need a service worker with a push server; NovaPlay keeps notifications in-app and inside the browser tab.
            </p>
          </>
        ) : null}

        {tab === 'about' ? (
          <>
            <div className="setting-row">
              <div className="setting-text">
                <strong>NovaPlay</strong>
                <span className="tiny muted">Version 1.0.0 · all-in-one streaming &amp; media player</span>
              </div>
              <div className="setting-control">
                <span className="tag">Web app</span>
              </div>
            </div>
            <p className="small muted">
              NovaPlay combines an MX Player-style gesture player with VLC-style network streaming: local library browsing, HLS/DASH adaptive
              streaming, subtitles with sync, a real 5-band equalizer, playlists, downloads and a full settings dashboard.
            </p>
            <div className="list">
              <div className="list-row">
                <Icon name="film" size={16} />
                <div className="row-main">
                  <strong>Playback engines</strong>
                  <span className="tiny muted">Native HTML5 video, hls.js for HLS, dash.js for DASH</span>
                </div>
              </div>
              <div className="list-row">
                <Icon name="shield" size={16} />
                <div className="row-main">
                  <strong>Content licensing</strong>
                  <span className="tiny muted">Original ffmpeg-generated demo clips + Creative Commons Blender open movies only.</span>
                </div>
              </div>
              <div className="list-row">
                <Icon name="storage" size={16} />
                <div className="row-main">
                  <strong>Where your data lives</strong>
                  <span className="tiny muted">Account data on the NovaPlay server; local media and downloads only in this browser.</span>
                </div>
              </div>
            </div>
            <p className="tiny muted">
              Android-only capabilities (system-wide PiP of a native activity, casting to Chromecast via the Cast SDK, hardware/software decoder
              toggles, external SD-card scanning) are not available to web apps. NovaPlay uses the browser equivalents — document
              picture-in-picture, Remote Playback API where the browser exposes it, and folder import — and states clearly when a capability is
              missing.
            </p>
          </>
        ) : null}
      </div>

      <Modal open={pinModal !== null} onClose={() => setPinModal(null)} labelledBy="pin-modal-title">
        <h3 id="pin-modal-title">{pinModal === 'set' ? 'Set an app PIN' : 'Remove your PIN'}</h3>
        {pinModal === 'set' ? (
          <>
            <p className="small muted">4–8 digits. Stored as a scrypt hash on the server; used for private files and kids lock.</p>
            <div className="input-row mt">
              <input
                className="input grow"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                aria-label="New PIN"
              />
              <button type="button" className="btn btn-primary" onClick={() => void submitPin()} disabled={busy}>
                Save
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="small muted">Enter your current PIN to remove protection.</p>
            <div className="input-row mt">
              <input
                className="input grow"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                aria-label="Current PIN"
              />
              <button type="button" className="btn btn-danger" onClick={() => void submitPin()} disabled={busy}>
                Remove
              </button>
            </div>
          </>
        )}
        {pinError ? <p className="form-error">{pinError}</p> : null}
        <div className="modal-close">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPinModal(null)}>
            Cancel
          </button>
        </div>
      </Modal>
    </div>
  );
}
