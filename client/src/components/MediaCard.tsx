import React from 'react';
import { Link } from 'react-router-dom';
import type { MediaItem } from '../lib/types';
import { fmtDuration } from '../lib/util';
import { Icon } from './Icon';

export function MediaCard({
  item,
  progress,
  wide,
  rank,
  subtitle,
  onPlay,
}: {
  item: MediaItem;
  progress?: { position: number; duration: number } | null;
  wide?: boolean;
  rank?: number;
  subtitle?: React.ReactNode;
  onPlay?: () => void;
}) {
  const pct = progress && progress.duration > 0 ? Math.min(100, (progress.position / progress.duration) * 100) : 0;
  const isNew = Date.now() - new Date(item.addedAt).getTime() < 1000 * 60 * 60 * 24 * 21;
  return (
    <Link
      to={`/title/${item.id}`}
      className={`card${wide ? ' card-wide' : ''}`}
      style={{ width: wide ? 300 : undefined }}
      aria-label={`${item.title} — ${item.type === 'series' ? 'series' : 'movie'}`}
    >
      <div className="card-poster">
        <img src={item.poster} alt={`${item.title} poster`} loading="lazy" width={wide ? 300 : 200} height={wide ? 169 : 300} />
        <div className="card-top-badges">
          <span className="badge">{item.type === 'series' ? 'Series' : 'Movie'}</span>
          {isNew ? <span className="badge accent">NEW</span> : null}
        </div>
        <div className="card-overlay">
          <button
            type="button"
            className="play-fab"
            aria-label={`Play ${item.title}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onPlay) onPlay();
              else window.location.assign(`/watch/${item.id}`);
            }}
          >
            <Icon name="play" size={22} />
          </button>
        </div>
        {rank ? <span className="rank-number">{rank}</span> : null}
        {pct > 0 ? (
          <div className="card-progress">
            <i style={{ width: `${pct}%` }} />
          </div>
        ) : null}
      </div>
      <div>
        <div className="card-title">{item.title}</div>
        <div className="card-meta">
          <span>{subtitle ?? `${item.year} · ${item.type === 'series' ? 'Series' : 'Movie'}`}</span>
          {pct > 0 ? <span>· {Math.round(pct)}%</span> : <span>· {fmtDuration(item.duration)}</span>}
        </div>
      </div>
    </Link>
  );
}

export function Rail({
  title,
  icon,
  children,
  action,
  wide,
}: {
  title: string;
  icon?: React.ComponentProps<typeof Icon>['name'];
  children: React.ReactNode;
  action?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>
          {icon ? <Icon name={icon} size={18} style={{ color: 'var(--accent)' }} /> : null}
          {title}
        </h2>
        {action}
      </div>
      <div className={`rail${wide ? ' wide' : ''}`}>{children}</div>
    </section>
  );
}
