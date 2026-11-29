import React from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, IconName } from './Icon';
import { useApp } from '../lib/store';

const ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/browse', label: 'Browse', icon: 'compass' },
  { to: '/library', label: 'Library', icon: 'library' },
  { to: '/downloads', label: 'Downloads', icon: 'download' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export function BottomNav() {
  const { state, localFiles } = useApp();
  const activeDownloads = state.downloads.filter((d) => d.status === 'downloading').length;
  const libraryCount = state.watchlist.length + localFiles.filter((f) => !f.isPrivate).length;

  return (
    <nav className="bottom-nav" aria-label="Primary">
      {ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
        >
          <span className="nav-icon">
            <Icon name={item.icon} size={21} />
            {item.to === '/downloads' && activeDownloads ? <i className="nav-badge">{activeDownloads}</i> : null}
            {item.to === '/library' && libraryCount ? <i className="nav-badge">{libraryCount}</i> : null}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
