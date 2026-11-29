import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/store';
import { MediaCard } from '../components/MediaCard';
import { EmptyState } from '../components/ui';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/ui';

type SortKey = 'trending' | 'newest' | 'rating' | 'az';

export default function Browse() {
  const { catalog, genres, streams, kidsMode, state, licensing, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [streamUrl, setStreamUrl] = useState('');
  const [streamKind, setStreamKind] = useState<'hls' | 'dash' | 'mp4'>('hls');

  const q = params.get('q') || '';
  const genre = params.get('genre') || 'all';
  const type = (params.get('type') || 'all') as 'all' | 'movie' | 'series';
  const sort = (params.get('sort') || 'trending') as SortKey;
  const tab = params.get('tab') || 'catalog';

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (!value || value === 'all' || (key === 'sort' && value === 'trending') || (key === 'tab' && value === 'catalog')) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  };

  const results = useMemo(() => {
    let items = kidsMode ? catalog.filter((i) => i.kidSafe) : [...catalog];
    if (q) {
      const needle = q.toLowerCase();
      items = items.filter(
        (i) =>
          i.title.toLowerCase().includes(needle) ||
          i.genres.some((g) => g.toLowerCase().includes(needle)) ||
          i.synopsis.toLowerCase().includes(needle) ||
          i.director.toLowerCase().includes(needle),
      );
    }
    if (genre !== 'all') items = items.filter((i) => i.genres.includes(genre));
    if (type !== 'all') items = items.filter((i) => i.type === type);
    switch (sort) {
      case 'newest':
        items.sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
        break;
      case 'rating':
        items.sort((a, b) => b.rating - a.rating);
        break;
      case 'az':
        items.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        items.sort((a, b) => Number(!!b.trending) - Number(!!a.trending) || b.rating - a.rating);
    }
    return items;
  }, [catalog, genre, kidsMode, q, sort, type]);

  const openStream = (url: string, kind: string, name: string) => {
    if (!/^https?:\/\//i.test(url)) {
      toast('Enter a full http(s) stream URL.', 'error');
      return;
    }
    navigate(`/watch-stream?url=${encodeURIComponent(url)}&kind=${kind}&name=${encodeURIComponent(name)}`);
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Browse</h1>
          <p className="small muted">
            {q ? `${results.length} result${results.length === 1 ? '' : 's'} for “${q}”` : 'Movies, series and network streams in one catalogue.'}
          </p>
        </div>
        <Segmented
          ariaLabel="Browse section"
          value={tab === 'streams' ? 'streams' : 'catalog'}
          onChange={(next) => update({ tab: next })}
          options={[
            { value: 'catalog', label: 'Catalogue', icon: 'film' },
            { value: 'streams', label: 'Network streams', icon: 'globe' },
          ]}
        />
      </div>

      {tab === 'streams' ? (
        <div className="stack">
          <section className="panel glass">
            <h2>
              <Icon name="link" size={18} /> Open a network stream
            </h2>
            <p className="small muted">
              Paste an authorized HTTP(S), HLS (.m3u8) or DASH (.mpd) URL. Only stream content you own, have permission to distribute, or are
              legally authorized to access.
            </p>
            <div className="input-row mt">
              <select className="input" value={streamKind} onChange={(e) => setStreamKind(e.target.value as 'hls' | 'dash' | 'mp4')} aria-label="Stream type">
                <option value="hls">HLS (.m3u8)</option>
                <option value="dash">DASH (.mpd)</option>
                <option value="mp4">Progressive (MP4)</option>
              </select>
              <input
                className="input grow"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="https://example.com/stream.m3u8"
                aria-label="Stream URL"
              />
              <button type="button" className="btn btn-primary" onClick={() => openStream(streamUrl.trim(), streamKind, 'Custom stream')}>
                <Icon name="play" size={16} /> Play
              </button>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>
                <Icon name="globe" size={18} style={{ color: 'var(--accent)' }} />
                Authorized demo streams
              </h2>
            </div>
            <div className="stream-grid">
              {streams.map((stream) => (
                <div key={stream.id} className="stream-card glass">
                  <span className="stream-kind">{stream.kind.toUpperCase()}</span>
                  <strong>{stream.name}</strong>
                  <span className="tiny muted">{stream.note}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => openStream(stream.url, stream.kind, stream.name)}
                  >
                    <Icon name="play" size={14} /> Open stream
                  </button>
                </div>
              ))}
            </div>
          </section>

          <p className="tiny muted">{licensing}</p>
        </div>
      ) : (
        <>
          <div className="chip-row" role="group" aria-label="Filters">
            <button type="button" className={`chip${type === 'all' ? ' active' : ''}`} onClick={() => update({ type: 'all' })}>
              All
            </button>
            <button type="button" className={`chip${type === 'movie' ? ' active' : ''}`} onClick={() => update({ type: 'movie' })}>
              Movies
            </button>
            <button type="button" className={`chip${type === 'series' ? ' active' : ''}`} onClick={() => update({ type: 'series' })}>
              Series
            </button>
            <span className="chip-divider" />
            <button type="button" className={`chip${genre === 'all' ? ' active' : ''}`} onClick={() => update({ genre: 'all' })}>
              All genres
            </button>
            {genres.map((g) => (
              <button key={g} type="button" className={`chip${genre === g ? ' active' : ''}`} onClick={() => update({ genre: g })}>
                {g}
              </button>
            ))}
            <span className="chip-divider" />
            <select className="chip select" value={sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort results">
              <option value="trending">Trending</option>
              <option value="newest">Newest</option>
              <option value="rating">Top rated</option>
              <option value="az">A–Z</option>
            </select>
          </div>

          {q || genre !== 'all' || type !== 'all' ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setParams(new URLSearchParams(), { replace: true })} style={{ alignSelf: 'flex-start' }}>
              <Icon name="close" size={14} /> Clear filters
            </button>
          ) : null}

          {results.length ? (
            <div className="grid">
              {results.map((item) => (
                <MediaCard key={item.id} item={item} onPlay={() => navigate(`/watch/${item.id}`)} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="search"
              title="No titles match those filters"
              text="Try a different genre, or search by director or synopsis keyword."
              action={
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                  Reset filters
                </button>
              }
            />
          )}

          {state.watchlist.length ? (
            <p className="tiny muted">
              {state.watchlist.length} title{state.watchlist.length === 1 ? '' : 's'} in your watchlist — manage them in Library.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
