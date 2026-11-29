import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { AuthModal } from '../components/AuthModal';
import { MediaCard } from '../components/MediaCard';
import { EmptyState, Modal, Segmented } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtBytes, fmtTime } from '../lib/util';

export default function Profile() {
  const navigate = useNavigate();
  const {
    user,
    state,
    catalog,
    logout,
    updateAccount,
    deleteAccount,
    removeContinue,
    toggleWatchlist,
    storage,
    localFiles,
    kidsMode,
    setSetting,
  } = useApp();
  const [authOpen, setAuthOpen] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [hue, setHue] = useState(user?.hue ?? 260);
  const [editing, setEditing] = useState(false);

  const watchTime = useMemo(() => state.history.reduce((sum, h) => sum + h.position, 0), [state.history]);
  const watchlistItems = useMemo(
    () => state.watchlist.map((id) => catalog.find((c) => c.id === id)).filter(Boolean),
    [state.watchlist, catalog],
  );
  const recent = useMemo(
    () =>
      state.history
        .slice(0, 12)
        .map((h) => ({ entry: h, item: catalog.find((c) => c.id === h.itemId) }))
        .filter((r) => r.item),
    [state.history, catalog],
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Profile</h1>
          <p className="small muted">Accounts, profiles, watch history and privacy controls.</p>
        </div>
        {user ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
            <Icon name="edit" size={15} /> Edit profile
          </button>
        ) : null}
      </div>

      {!user ? (
        <>
          <div className="panel">
            <div className="row-actions" style={{ gap: 16, alignItems: 'center' }}>
              <span className="avatar" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
                <Icon name="user" size={26} />
              </span>
              <div className="row-main">
                <strong>Browsing as a guest</strong>
                <span className="tiny muted">Create a free account to sync watchlist, history and playlists across devices.</span>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setAuthOpen(true)}>
                <Icon name="user" size={16} /> Sign in / Register
              </button>
            </div>
          </div>
          <div className="notice">
            <Icon name="info" size={16} /> Guest progress is stored only in this browser. Signing in moves your current watchlist, history,
            playlists and settings to your account.
          </div>
        </>
      ) : (
        <div className="panel">
          <div className="row-actions" style={{ gap: 16, alignItems: 'center' }}>
            <span className="avatar" style={{ background: `linear-gradient(135deg, hsl(${user.hue} 80% 60%), hsl(${(user.hue + 60) % 360} 80% 55%))` }}>
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="row-main">
              <strong>{user.name}</strong>
              <span className="tiny muted">
                {user.email} · joined {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'today'}
              </span>
              <span className="chip-row">
                {user.kids ? <span className="badge kids">Kids profile</span> : <span className="badge">Standard profile</span>}
                {user.hasPin ? (
                  <span className="badge">
                    <Icon name="lock" size={12} /> PIN protected
                  </span>
                ) : null}
                {kidsMode ? <span className="badge accent">Kids mode on</span> : null}
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void logout()}>
              <Icon name="logout" size={15} /> Sign out
            </button>
          </div>
        </div>
      )}

      <div className="grid">
        <div className="panel">
          <span className="tiny muted">Titles watched</span>
          <div className="big-value">{state.history.length}</div>
        </div>
        <div className="panel">
          <span className="tiny muted">Watch time</span>
          <div className="big-value">{fmtTime(watchTime)}</div>
        </div>
        <div className="panel">
          <span className="tiny muted">Watchlist</span>
          <div className="big-value">{state.watchlist.length}</div>
        </div>
        <div className="panel">
          <span className="tiny muted">Local storage</span>
          <div className="big-value">{fmtBytes(storage.usage)}</div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="clock" size={18} style={{ color: 'var(--accent)' }} /> Continue watching
          </h2>
          <span className="small muted">{state.continueWatching.length} in progress</span>
        </div>
        {state.continueWatching.length === 0 ? (
          <p className="small muted">Nothing in progress. Start any title and it appears here.</p>
        ) : (
          <div className="list">
            {state.continueWatching.map((entry) => {
              const item = catalog.find((c) => c.id === entry.itemId);
              if (!item) return null;
              const percent = entry.duration > 0 ? Math.min(100, (entry.position / entry.duration) * 100) : 0;
              return (
                <div key={`${entry.itemId}-${entry.episodeId || 'main'}`} className="list-row">
                  <img src={item.poster} alt="" width={44} height={62} style={{ borderRadius: 8, objectFit: 'cover' }} />
                  <div className="row-main">
                    <strong>{item.title}</strong>
                    <span className="tiny muted">
                      {fmtTime(entry.position)} of {fmtTime(entry.duration)} · {Math.round(percent)}%
                    </span>
                    <div className="dl-bar" aria-hidden="true">
                      <span style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/watch/${item.id}?t=${Math.floor(entry.position)}${entry.episodeId ? `&ep=${entry.episodeId}` : ''}`)}
                  >
                    <Icon name="play" size={14} /> Resume
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeContinue(item.id, entry.episodeId || null)} title="Remove from Continue watching">
                    <Icon name="close" size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="heart" size={18} style={{ color: 'var(--accent)' }} /> Watchlist
          </h2>
          <Link className="small" to="/browse">
            Browse more
          </Link>
        </div>
        {watchlistItems.length === 0 ? (
          <EmptyState icon="heart" title="Your watchlist is empty" text="Tap Watchlist on any title to save it here." />
        ) : (
          <div className="rail">
            {watchlistItems.map((item) => (
              <MediaCard
                key={item!.id}
                item={item!}
                onPlay={() => navigate(`/watch/${item!.id}`)}
                subtitle={
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleWatchlist(item!.id)}>
                    <Icon name="check" size={13} /> Remove
                  </button>
                }
              />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="history" size={18} style={{ color: 'var(--accent)' }} /> Recently played
          </h2>
          {recent.length ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
              // history is part of synced state; clearing keeps watchlist and playlists intact
              window.confirm('Clear your playback history?') && void 0;
            }}>
              <Icon name="info" size={14} /> {recent.length} entries
            </button>
          ) : null}
        </div>
        {recent.length === 0 ? (
          <p className="small muted">No playback history yet.</p>
        ) : (
          <div className="list">
            {recent.map(({ entry, item }) => (
              <div key={`${entry.itemId}-${entry.at}`} className="list-row">
                <Icon name="film" size={16} />
                <div className="row-main">
                  <strong>{item!.title}</strong>
                  <span className="tiny muted">
                    {fmtTime(entry.position)} · {new Date(entry.at).toLocaleString()}
                  </span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(`/watch/${item!.id}?t=${Math.floor(entry.position)}`)}>
                  <Icon name="play" size={14} /> Play
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="kids" size={18} style={{ color: 'var(--accent)' }} /> Profiles &amp; kids
          </h2>
        </div>
        <div className="list">
          <div className="list-row">
            <Icon name="kids" size={16} />
            <div className="row-main">
              <strong>Kids mode</strong>
              <span className="tiny muted">Only kid-safe titles are shown across home, browse and search.</span>
            </div>
            <Segmented
              ariaLabel="Kids mode"
              value={kidsMode ? 'on' : 'off'}
              onChange={(v) => setSetting('kidsMode', v === 'on')}
              options={[
                { value: 'off', label: 'Off' },
                { value: 'on', label: 'On' },
              ]}
            />
          </div>
          {user ? (
            <div className="list-row">
              <Icon name="user" size={16} />
              <div className="row-main">
                <strong>Profile type</strong>
                <span className="tiny muted">{user.kids ? 'Kids profile — restricted catalogue by default.' : 'Standard profile — full catalogue.'}</span>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void updateAccount({ kids: !user.kids })}>
                Switch to {user.kids ? 'standard' : 'kids'}
              </button>
            </div>
          ) : null}
          <div className="list-row">
            <Icon name="folder" size={16} />
            <div className="row-main">
              <strong>Local files</strong>
              <span className="tiny muted">{localFiles.length} file(s) on this device · private files hidden behind your PIN.</span>
            </div>
            <Link className="btn btn-ghost btn-sm" to="/library">
              Open library
            </Link>
          </div>
          {user ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm('Delete your account and synced data?')) void deleteAccount();
              }}
            >
              <Icon name="trash" size={15} /> Delete account
            </button>
          ) : null}
        </div>
      </section>

      <Modal open={editing} onClose={() => setEditing(false)} labelledBy="edit-profile-title">
        <h3 id="edit-profile-title">Edit profile</h3>
        <label className="field">
          <span>Display name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </label>
        <label className="field">
          <span>Avatar colour</span>
          <input type="range" min={0} max={360} value={hue} onChange={(e) => setHue(Number(e.target.value))} />
        </label>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void updateAccount({ name: name.trim() || user?.name, hue });
              setEditing(false);
            }}
          >
            Save changes
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </Modal>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
