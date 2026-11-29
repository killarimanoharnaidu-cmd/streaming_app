import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/store';
import { EmptyState, Modal } from '../components/ui';
import { Icon } from '../components/Icon';
import { MediaCard } from '../components/MediaCard';
import { fmtDuration, fmtTime } from '../lib/util';
import type { MediaItem, MediaSource } from '../lib/types';

export default function TitleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    catalog,
    state,
    kidsMode,
    settings,
    toggleWatchlist,
    isInWatchlist,
    createPlaylist,
    addToPlaylist,
    startDownload,
    toast,
  } = useApp();

  const item = catalog.find((i) => i.id === id) || null;
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState('');
  const [episodeId, setEpisodeId] = useState<string | null>(null);

  const progress = useMemo(() => {
    if (!item) return null;
    const entry = state.continueWatching.find((c) => c.itemId === item.id);
    return entry || null;
  }, [state.continueWatching, item]);

  const related = useMemo(() => {
    if (!item) return [];
    return catalog
      .filter((i) => i.id !== item.id && i.genres.some((g) => item.genres.includes(g)))
      .filter((i) => !kidsMode || i.kidSafe)
      .slice(0, 8);
  }, [catalog, item, kidsMode]);

  if (!item) {
    return (
      <EmptyState
        icon="search"
        title="Title not found"
        text="This title is no longer in the catalogue."
        action={
          <Link className="btn btn-primary btn-sm" to="/browse">
            Browse catalogue
          </Link>
        }
      />
    );
  }

  const blockedByKidsMode = kidsMode && !item.kidSafe;
  const activeEpisode = item.episodes?.find((e) => e.id === episodeId) || item.episodes?.[0] || null;
  const sources: MediaSource[] = activeEpisode?.sources || item.sources || [];
  const subtitles = activeEpisode?.subtitles || item.subtitles;
  const duration = activeEpisode?.duration || item.duration;

  const play = (epId?: string | null) => {
    const target = epId ?? activeEpisode?.id ?? null;
    const at = progress && (!target || progress.episodeId === target) ? `?t=${Math.floor(progress.position)}` : '';
    const epQuery = target ? `${at ? '&' : '?'}ep=${target}` : '';
    navigate(`/watch/${item.id}${at}${epQuery}`);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast('Link copied to clipboard.', 'success');
    } catch {
      toast('Copy failed — your browser blocked clipboard access.', 'error');
    }
  };

  return (
    <div className="stack">
      <section className="detail-hero">
        <img className="hero-bg" src={item.backdrop} alt="" aria-hidden="true" />
        <div className="detail-inner">
          <img className="detail-poster" src={item.poster} alt={`${item.title} poster`} />
          <div className="detail-info">
            <div className="hero-badges">
              <span className="badge accent">{item.type === 'series' ? 'Series' : 'Movie'}</span>
              <span className="badge">
                <Icon name="star" size={12} /> {item.rating.toFixed(1)}
              </span>
              <span className="badge">{item.year}</span>
              <span className="badge">{fmtDuration(duration)}</span>
              {item.kidSafe ? <span className="badge kids">Kids safe</span> : null}
            </div>
            <h1>{item.title}</h1>
            <div className="chip-row">
              {item.genres.map((g) => (
                <Link key={g} className="chip" to={`/browse?genre=${encodeURIComponent(g)}`}>
                  {g}
                </Link>
              ))}
            </div>
            <p className="muted" style={{ maxWidth: '68ch', lineHeight: 1.6 }}>
              {item.synopsis}
            </p>
            <p className="small muted">
              Directed by <strong>{item.director}</strong> · Starring {item.cast.join(', ')}
            </p>
            {item.license ? <p className="tiny muted">{item.license}</p> : null}

            <div className="detail-actions">
              <button type="button" className="btn btn-primary" onClick={() => play()} disabled={blockedByKidsMode}>
                <Icon name="play" size={17} />
                {progress ? `Resume ${fmtTime(progress.position)}` : 'Play'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => toggleWatchlist(item.id)}>
                <Icon name={isInWatchlist(item.id) ? 'check' : 'plus'} size={16} />
                {isInWatchlist(item.id) ? 'In watchlist' : 'Watchlist'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setPlaylistOpen(true)}>
                <Icon name="playlist" size={16} /> Playlist
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setDownloadOpen(true)}>
                <Icon name="download" size={16} /> Download
              </button>
              <button type="button" className="btn btn-ghost" onClick={copyLink}>
                <Icon name="link" size={16} /> Share
              </button>
            </div>

            {blockedByKidsMode ? (
              <div className="notice">
                <Icon name="kids" size={16} /> Kids mode is on, so this title is hidden. Turn kids mode off in Settings → Privacy &amp;
                security to watch it.
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {item.episodes?.length ? (
        <section className="section">
          <div className="section-head">
            <h2>
              <Icon name="list" size={18} style={{ color: 'var(--accent)' }} /> Episodes
            </h2>
            <span className="small muted">{item.episodes.length} episodes</span>
          </div>
          <div className="list">
            {item.episodes.map((ep, index) => {
              const epProgress = state.continueWatching.find((c) => c.itemId === item.id && c.episodeId === ep.id);
              return (
                <div key={ep.id} className="episode">
                  <span className="episode-num">{String(index + 1).padStart(2, '0')}</span>
                  <div className="row-main">
                    <strong>{ep.title}</strong>
                    <span className="tiny muted">{ep.synopsis}</span>
                    <span className="tiny muted">
                      {fmtDuration(ep.duration)}
                      {epProgress ? ` · ${fmtTime(epProgress.position)} watched` : ''}
                    </span>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => play(ep.id)} disabled={blockedByKidsMode}>
                    <Icon name="play" size={14} /> {epProgress ? 'Resume' : 'Play'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="aspect" size={18} style={{ color: 'var(--accent)' }} /> Available qualities
          </h2>
          <span className="small muted">Adaptive streaming uses HLS where offered</span>
        </div>
        <div className="list">
          {sources.map((source) => (
            <div key={source.id} className="list-row">
              <span className="tag">{source.quality}</span>
              <div className="row-main">
                <strong>{source.label}</strong>
                <span className="tiny muted">
                  {source.kind.toUpperCase()} · {source.kind === 'hls' || source.kind === 'dash' ? 'Adaptive bitrate' : 'Progressive'}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate(`/watch/${item.id}?source=${source.id}${activeEpisode ? `&ep=${activeEpisode.id}` : ''}`)}
                disabled={blockedByKidsMode}
              >
                <Icon name="play" size={14} /> Play
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="subtitles" size={18} style={{ color: 'var(--accent)' }} /> Subtitles
          </h2>
        </div>
        <div className="list">
          {subtitles.map((track) => (
            <div key={track.url} className="list-row">
              <span className="tag">{track.lang.toUpperCase()}</span>
              <div className="row-main">
                <strong>{track.label}</strong>
                <span className="tiny muted">WebVTT · demo track generated by NovaPlay</span>
              </div>
              <a className="btn btn-ghost btn-sm" href={track.url} download>
                <Icon name="download" size={14} /> Download
              </a>
            </div>
          ))}
        </div>
        <p className="tiny muted">
          Subtitle appearance, sync offset and local .srt/.vtt files are handled in the player's subtitle menu (subtitle size is{' '}
          {settings.subtitleSize}%, colour {String(settings.subtitleColor)}).
        </p>
      </section>

      {related.length ? (
        <section className="section">
          <div className="section-head">
            <h2>
              <Icon name="sparkles" size={18} style={{ color: 'var(--accent)' }} /> More like this
            </h2>
          </div>
          <div className="rail">
            {related.map((rel) => (
              <MediaCard key={rel.id} item={rel} onPlay={() => navigate(`/watch/${rel.id}`)} />
            ))}
          </div>
        </section>
      ) : null}

      <Modal open={playlistOpen} onClose={() => setPlaylistOpen(false)} labelledBy="playlist-title">
        <h3 id="playlist-title">Add to playlist</h3>
        <div className="list">
          {state.playlists.length ? (
            state.playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                className="menu-item"
                onClick={() => {
                  addToPlaylist(pl.id, { itemId: item.id, episodeId: activeEpisode?.id || null });
                  setPlaylistOpen(false);
                }}
              >
                <span>
                  {pl.name} <span className="tiny muted">· {pl.entries.length}</span>
                </span>
                <Icon name="plus" size={15} />
              </button>
            ))
          ) : (
            <p className="small muted">No playlists yet — create one below.</p>
          )}
        </div>
        <div className="input-row mt">
          <input
            className="input grow"
            value={newPlaylist}
            onChange={(e) => setNewPlaylist(e.target.value)}
            placeholder="New playlist name"
            aria-label="New playlist name"
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const name = newPlaylist.trim() || `${item.title} playlist`;
              const playlistId = createPlaylist(name, { itemId: item.id, episodeId: activeEpisode?.id || null });
              setNewPlaylist('');
              setPlaylistOpen(false);
              if (playlistId) toast(`Added to “${name}”.`, 'success');
            }}
          >
            Create
          </button>
        </div>
        <div className="modal-close">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlaylistOpen(false)}>
            Close
          </button>
        </div>
      </Modal>

      <Modal open={downloadOpen} onClose={() => setDownloadOpen(false)} labelledBy="download-title">
        <h3 id="download-title">Download for offline playback</h3>
        <p className="small muted">
          Progressive MP4 sources can be saved to this browser. Adaptive HLS/DASH streams cannot be stored offline — pick an MP4 quality.
        </p>
        <div className="list mt">
          {sources.map((source) => (
            <div key={source.id} className="list-row">
              <span className="tag">{source.quality}</span>
              <div className="row-main">
                <strong>{source.label}</strong>
                <span className="tiny muted">{source.kind.toUpperCase()}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  void startDownload(item, activeEpisode?.id || null, source);
                  setDownloadOpen(false);
                }}
              >
                <Icon name="download" size={14} /> Save
              </button>
            </div>
          ))}
        </div>
        <div className="modal-close">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDownloadOpen(false)}>
            Close
          </button>
        </div>
      </Modal>
    </div>
  );
}

export type { MediaItem };
