import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { MediaCard, Rail } from '../components/MediaCard';
import { EmptyState, SkeletonRow } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtDuration, fmtBytes } from '../lib/util';
import type { MediaItem } from '../lib/types';

export default function Home() {
  const { catalog, ready, state, localFiles, kidsMode, toggleWatchlist, isInWatchlist, streams, settings } = useApp();
  const navigate = useNavigate();

  const visible = useMemo(() => (kidsMode ? catalog.filter((i) => i.kidSafe) : catalog), [catalog, kidsMode]);
  const byId = useMemo(() => new Map(catalog.map((i) => [i.id, i])), [catalog]);

  const continueList = state.continueWatching
    .map((entry) => ({ entry, item: byId.get(entry.itemId) }))
    .filter((x): x is { entry: typeof x.entry; item: MediaItem } => !!x.item && visible.some((v) => v.id === x.item!.id))
    .slice(0, 12);

  const recentIds = new Set(continueList.map((c) => c.entry.itemId));
  const recentlyPlayed = state.history
    .map((entry) => ({ entry, item: byId.get(entry.itemId) }))
    .filter((x): x is { entry: typeof x.entry; item: MediaItem } => !!x.item && visible.some((v) => v.id === x.item!.id) && !recentIds.has(x.entry.itemId))
    .slice(0, 12);

  const trending = visible.filter((i) => i.trending);
  const recommended = visible.filter((i) => i.recommended);
  const movies = visible.filter((i) => i.type === 'movie');
  const series = visible.filter((i) => i.type === 'series');
  const recentlyAdded = [...visible].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1)).slice(0, 12);
  const featured = trending[0] || visible[0];

  const localVideos = localFiles.filter(
    (f) => f.kind === 'video' && (!f.isPrivate || settings.hidePrivate === false),
  );

  if (!ready) {
    return (
      <div className="stack">
        <div className="hero skeleton" style={{ minHeight: 340 }} />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    );
  }

  return (
    <div className="stack">
      {featured ? (
        <section className="hero" aria-label={`Featured: ${featured.title}`}>
          <img className="hero-bg" src={featured.backdrop} alt="" aria-hidden="true" />
          <div className="hero-body">
            <div className="hero-badges">
              <span className="badge accent">Featured</span>
              <span className="badge">{featured.type === 'series' ? 'Series' : 'Movie'}</span>
              <span className="badge">
                <Icon name="star" size={12} /> {featured.rating.toFixed(1)}
              </span>
              <span className="badge">{featured.year}</span>
              {featured.kidSafe ? <span className="badge kids">Kids safe</span> : null}
            </div>
            <h1>{featured.title}</h1>
            <p className="hero-synopsis">{featured.synopsis}</p>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary" onClick={() => navigate(`/watch/${featured.id}`)}>
                <Icon name="play" size={17} /> Play now
              </button>
              <Link className="btn btn-ghost" to={`/title/${featured.id}`}>
                <Icon name="info" size={17} /> More info
              </Link>
              <button type="button" className="btn btn-ghost" onClick={() => toggleWatchlist(featured.id)}>
                <Icon name={isInWatchlist(featured.id) ? 'check' : 'plus'} size={17} />
                {isInWatchlist(featured.id) ? 'In watchlist' : 'Watchlist'}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {kidsMode ? (
        <div className="notice">
          <Icon name="kids" size={16} />
          Kids mode is on — only kid-safe titles are shown. Change it in Settings → Privacy &amp; security.
        </div>
      ) : null}

      {continueList.length ? (
        <Rail
          title="Continue watching"
          icon="clock"
          wide
          action={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/library?tab=history')}>
              View history
            </button>
          }
        >
          {continueList.map(({ entry, item }) => (
            <MediaCard
              key={`${entry.itemId}-${entry.episodeId || ''}`}
              item={item}
              wide
              progress={{ position: entry.position, duration: entry.duration || item.duration }}
              subtitle={`${fmtDuration(entry.position)} of ${fmtDuration(entry.duration || item.duration)}`}
              onPlay={() => navigate(`/watch/${item.id}?t=${Math.floor(entry.position)}${entry.episodeId ? `&ep=${entry.episodeId}` : ''}`)}
            />
          ))}
        </Rail>
      ) : null}

      {recentlyPlayed.length ? (
        <Rail title="Recently played" icon="history" wide>
          {recentlyPlayed.map(({ entry, item }) => (
            <MediaCard
              key={`${entry.itemId}-recent`}
              item={item}
              wide
              progress={{ position: entry.position, duration: entry.duration || item.duration }}
              onPlay={() => navigate(`/watch/${item.id}?t=${Math.floor(entry.position)}${entry.episodeId ? `&ep=${entry.episodeId}` : ''}`)}
            />
          ))}
        </Rail>
      ) : null}

      {trending.length ? (
        <Rail title="Trending videos" icon="trending" action={<Link className="btn btn-ghost btn-sm" to="/browse?sort=trending">See all</Link>}>
          {trending.map((item, index) => (
            <MediaCard key={item.id} item={item} rank={index + 1} onPlay={() => navigate(`/watch/${item.id}`)} />
          ))}
        </Rail>
      ) : null}

      {recommended.length ? (
        <Rail title="Recommended for you" icon="sparkles">
          {recommended.map((item) => (
            <MediaCard key={item.id} item={item} onPlay={() => navigate(`/watch/${item.id}`)} />
          ))}
        </Rail>
      ) : null}

      {movies.length ? (
        <Rail title="Movies" icon="film" action={<Link className="btn btn-ghost btn-sm" to="/browse?type=movie">All movies</Link>}>
          {movies.slice(0, 10).map((item) => (
            <MediaCard key={item.id} item={item} onPlay={() => navigate(`/watch/${item.id}`)} />
          ))}
        </Rail>
      ) : null}

      {series.length ? (
        <Rail title="TV shows" icon="tv" action={<Link className="btn btn-ghost btn-sm" to="/browse?type=series">All series</Link>}>
          {series.map((item) => (
            <MediaCard key={item.id} item={item} onPlay={() => navigate(`/watch/${item.id}`)} />
          ))}
        </Rail>
      ) : null}

      {recentlyAdded.length ? (
        <Rail title="Recently added" icon="plus">
          {recentlyAdded.map((item) => (
            <MediaCard key={item.id} item={item} onPlay={() => navigate(`/watch/${item.id}`)} />
          ))}
        </Rail>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="folder" size={18} style={{ color: 'var(--accent)' }} />
            Local videos
          </h2>
          <Link className="btn btn-primary btn-sm" to="/upload">
            <Icon name="upload" size={15} /> Upload movies
          </Link>
          <Link className="btn btn-ghost btn-sm" to="/library?tab=local">
            Manage library
          </Link>
        </div>
        {localVideos.length ? (
          <div className="rail">
            {localVideos.slice(0, 10).map((file) => (
              <Link key={file.id} to={`/watch-local/${file.id}`} className="card local-card">
                <div className="card-poster local-poster">
                  {file.poster ? (
                    <img className="local-thumb" src={file.poster} alt="" aria-hidden="true" />
                  ) : (
                    <Icon name={file.kind === 'audio' ? 'music' : 'film'} size={30} />
                  )}
                  <span className="badge">
                    {file.width && file.height
                      ? file.height >= 2160
                        ? '4K'
                        : `${file.height}p`
                      : file.name.split('.').pop()?.toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="card-title">{file.name}</div>
                  <div className="card-meta">
                    <span>{fmtBytes(file.size)}</span>
                    <span>· {file.folder}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="upload"
            title="No local videos yet"
            text="Import video files or a whole folder from your device. Files stay in your browser — nothing is uploaded."
            action={
              <Link className="btn btn-primary btn-sm" to="/library?tab=local">
                Import files
              </Link>
            }
          />
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="globe" size={18} style={{ color: 'var(--accent)' }} />
            Online streaming
          </h2>
          <Link className="btn btn-ghost btn-sm" to="/browse?tab=streams">
            Network streams
          </Link>
        </div>
        <div className="stream-grid">
          {streams.map((stream) => (
            <button
              key={stream.id}
              type="button"
              className="stream-card glass"
              onClick={() => navigate(`/watch-stream?url=${encodeURIComponent(stream.url)}&kind=${stream.kind}&name=${encodeURIComponent(stream.name)}`)}
            >
              <span className="stream-kind">{stream.kind.toUpperCase()}</span>
              <strong>{stream.name}</strong>
              <span className="tiny muted">{stream.note}</span>
              <span className="btn btn-ghost btn-sm">
                <Icon name="play" size={14} /> Open stream
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
