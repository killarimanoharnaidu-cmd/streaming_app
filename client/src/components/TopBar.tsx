import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { Icon } from './Icon';
import { Sheet } from './ui';
import { AuthModal } from './AuthModal';

export function TopBar() {
  const { user, settings, setSetting, state, kidsMode, logout, toast } = useApp();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const navigate = useNavigate();
  const unread = state.notifications.filter((n) => !n.read).length;
  const dark = settings.theme !== 'light';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse');
  };

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="NovaPlay home">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="play" size={16} />
          </span>
          <span>
            Nova<b>Play</b>
          </span>
        </Link>

        <form className="searchbar" onSubmit={submit} role="search">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, genres…"
            aria-label="Search the catalogue"
          />
        </form>

        <div className="hstack">
          {kidsMode ? (
            <span className="chip chip-kids" title="Kids mode is on">
              <Icon name="kid" size={14} /> Kids
            </span>
          ) : null}
          <button
            type="button"
            className="icon-btn"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => {
              setSetting('theme', dark ? 'light' : 'dark');
              toast(`${dark ? 'Light' : 'Dark'} theme enabled`, 'info');
            }}
          >
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
            onClick={() => navigate('/settings?tab=notifications')}
            style={{ position: 'relative' }}
          >
            <Icon name="bell" size={18} />
            {unread ? <span className="dot-badge" aria-hidden="true" /> : null}
          </button>
          <button type="button" className="avatar" aria-label="Account menu" onClick={() => setMenuOpen(true)}>
            {user ? user.name.slice(0, 1).toUpperCase() : <Icon name="user" size={16} />}
          </button>
        </div>
      </header>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={user ? user.name : 'Guest session'}>
        {user ? (
          <p className="small muted" style={{ marginTop: -6 }}>
            {user.email} · library synced
          </p>
        ) : (
          <p className="small muted" style={{ marginTop: -6 }}>
            You are browsing as a guest. Sign in to sync your watchlist, history and settings.
          </p>
        )}
        <div className="stack mt">
          <Link to="/profile" className="sheet-row" onClick={() => setMenuOpen(false)}>
            <Icon name="user" size={18} /> Profile &amp; security
            <Icon name="chevronRight" size={16} />
          </Link>
          <Link to="/library" className="sheet-row" onClick={() => setMenuOpen(false)}>
            <Icon name="bookmark" size={18} /> Watchlist &amp; playlists
            <Icon name="chevronRight" size={16} />
          </Link>
          <Link to="/downloads" className="sheet-row" onClick={() => setMenuOpen(false)}>
            <Icon name="download" size={18} /> Downloads
            <Icon name="chevronRight" size={16} />
          </Link>
          <Link to="/settings" className="sheet-row" onClick={() => setMenuOpen(false)}>
            <Icon name="settings" size={18} /> Settings
            <Icon name="chevronRight" size={16} />
          </Link>
          {user ? (
            <button
              type="button"
              className="sheet-row"
              onClick={async () => {
                await logout();
                setMenuOpen(false);
              }}
            >
              <Icon name="logout" size={18} /> Sign out
            </button>
          ) : (
            <button
              type="button"
              className="sheet-row accent"
              onClick={() => {
                setMenuOpen(false);
                setAuthOpen(true);
              }}
            >
              <Icon name="user" size={18} /> Sign in or create account
            </button>
          )}
        </div>
      </Sheet>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}

export function useAuthModal() {
  const [open, setOpen] = useState(false);
  return { open, setOpen, element: <AuthModal open={open} onClose={() => setOpen(false)} /> };
}
