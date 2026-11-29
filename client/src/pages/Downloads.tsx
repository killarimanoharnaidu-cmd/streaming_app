import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { EmptyState } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtBytes } from '../lib/util';
import { QUALITIES } from '../lib/settings';

export default function Downloads() {
  const navigate = useNavigate();
  const {
    state,
    downloadProgress,
    pauseDownload,
    resumeDownload,
    removeDownload,
    saveDownload,
    storage,
    refreshStorage,
    settings,
    setSetting,
    toast,
    user,
  } = useApp();

  const rows = useMemo(() => state.downloads, [state.downloads]);
  const active = rows.filter((d) => d.status === 'downloading' || d.status === 'queued');
  const completed = rows.filter((d) => d.status === 'completed');
  const pct = storage.quota > 0 ? Math.min(100, (storage.usage / storage.quota) * 100) : 0;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Downloads</h1>
          <p className="small muted">
            {active.length} active · {completed.length} completed · saved in this browser
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refreshStorage()}>
          <Icon name="rotate" size={15} /> Refresh storage
        </button>
      </div>

      <div className="list">
        <div className="list-row">
          <Icon name="storage" size={16} />
          <div className="row-main">
            <strong>
              Browser storage · {fmtBytes(storage.usage)} of {fmtBytes(storage.quota)}
            </strong>
            <div className="storage-bar" aria-hidden="true">
              <span style={{ width: `${pct}%` }} />
            </div>
            <span className="tiny muted">Downloads use IndexedDB quota. Clearing site data removes them.</span>
          </div>
        </div>
        <div className="list-row">
          <Icon name="aspect" size={16} />
          <div className="row-main">
            <strong>Preferred download quality</strong>
            <span className="tiny muted">Applied when a title offers several progressive sources.</span>
          </div>
          <select
            className="select"
            value={String(settings.downloadQuality)}
            onChange={(e) => setSetting('downloadQuality', e.target.value)}
            aria-label="Preferred download quality"
          >
            {QUALITIES.filter((q) => q !== 'auto').map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>
        <div className="list-row">
          <Icon name="wifi" size={16} />
          <div className="row-main">
            <strong>Wi-Fi only</strong>
            <span className="tiny muted">
              Browsers cannot detect connection type reliably; NovaPlay warns instead of blocking. {settings.downloadWifiOnly ? 'Warning on.' : 'Warning off.'}
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSetting('downloadWifiOnly', !settings.downloadWifiOnly)}>
            {settings.downloadWifiOnly ? 'Disable' : 'Enable'}
          </button>
        </div>
      </div>

      {!user ? (
        <div className="notice">
          <Icon name="info" size={16} /> Guest mode: downloads are stored on this device only. <Link to="/profile">Sign in</Link> to sync your
          download history.
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          icon="download"
          title="No downloads yet"
          text="Open any title and choose Download → an MP4 quality to save it for offline playback."
          action={
            <Link className="btn btn-primary btn-sm" to="/browse">
              Browse catalogue
            </Link>
          }
        />
      ) : (
        <section className="section">
          <div className="section-head">
            <h2>
              <Icon name="download" size={18} style={{ color: 'var(--accent)' }} /> Queue &amp; history
            </h2>
          </div>
          <div className="list">
            {rows.map((d) => {
              const live = downloadProgress[d.id];
              const received = live?.received ?? d.received;
              const total = live?.total || d.total;
              const status = live?.status ?? d.status;
              const percent = total > 0 ? Math.min(100, (received / total) * 100) : 0;
              return (
                <div key={d.id} className="dl-row">
                  <div className="row-main">
                    <strong>{d.title}</strong>
                    <span className="tiny muted">
                      {d.quality} · {d.kind.toUpperCase()} · {fmtBytes(received)}
                      {total > 0 ? ` of ${fmtBytes(total)}` : ''} ·{' '}
                      <span style={{ color: status === 'error' ? 'var(--danger)' : undefined }}>{status}</span>
                      {live?.error ? ` — ${live.error}` : d.error ? ` — ${d.error}` : ''}
                    </span>
                    <div className="dl-bar" aria-hidden="true">
                      <span style={{ width: `${status === 'completed' ? 100 : percent}%` }} />
                    </div>
                  </div>
                  <div className="row-actions">
                    {status === 'downloading' || status === 'queued' ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => pauseDownload(d.id)}>
                        <Icon name="pause" size={14} /> Pause
                      </button>
                    ) : null}
                    {status === 'paused' || status === 'error' ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void resumeDownload(d.id)}>
                        <Icon name="play" size={14} /> Resume
                      </button>
                    ) : null}
                    {status === 'completed' ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => navigate(`/watch/${d.itemId}?dl=${d.id}${d.episodeId ? `&ep=${d.episodeId}` : ''}`)}
                        >
                          <Icon name="play" size={14} /> Play offline
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => void saveDownload(d.id, `${d.title.replace(/[^\w.-]+/g, '_')}-${d.quality}.mp4`)}
                        >
                          <Icon name="download" size={14} /> Save to device
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => {
                        void removeDownload(d.id);
                        toast('Download removed.', 'info');
                      }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="notice">
        <Icon name="shield" size={16} /> Only download content you own or are authorised to store. Adaptive HLS/DASH streams are intentionally
        not saved; use a progressive MP4 source instead.
      </div>
    </div>
  );
}
