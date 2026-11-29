import React, { useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './lib/store';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { Icon } from './components/Icon';
import Home from './pages/Home';
import Browse from './pages/Browse';
import TitleDetail from './pages/TitleDetail';
import Library from './pages/Library';
import Downloads from './pages/Downloads';
import Upload from './pages/Upload';
import SettingsPage from './pages/Settings';
import Profile from './pages/Profile';
import Player from './pages/Player';
import NotFound from './pages/NotFound';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function Shell() {
  return (
    <div className="app">
      <TopBar />
      <main className="wrap">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <Icon name={t.kind === 'success' ? 'check' : 'info'} size={16} />
          <span>{t.message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const { ready } = useApp();
  if (!ready) {
    return (
      <div className="center" style={{ minHeight: '100vh' }}>
        <div className="splash">
          <span className="brand-mark big" aria-hidden="true">
            <Icon name="play" size={26} />
          </span>
          <h1>
            Nova<b>Play</b>
          </h1>
          <p className="small muted">Stream. Play. Anywhere.</p>
          <div className="spinner" role="status" aria-label="Loading NovaPlay" />
        </div>
      </div>
    );
  }

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/title/:id" element={<TitleDetail />} />
          <Route path="/library" element={<Library />} />
          <Route path="/downloads" element={<Downloads />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/watch/:id" element={<Player />} />
        <Route path="/watch-local/:id" element={<Player />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/watch-stream" element={<Player />} />
      </Routes>
      <Toasts />
    </>
  );
}
