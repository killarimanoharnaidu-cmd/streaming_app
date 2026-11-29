import React, { useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useApp } from '../lib/store';
import { Modal } from './ui';
import { Icon } from './Icon';

type Tab = 'login' | 'register' | 'reset';

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { login, register, toast } = useApp();
  const [tab, setTab] = useState<Tab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'apply'>('request');
  const [token, setToken] = useState('');

  const reset = () => {
    setError('');
    setResetNote('');
    setResetToken('');
    setToken('');
    setResetStage('request');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (tab === 'login') {
        await login(email.trim(), password);
        onClose();
        reset();
      } else if (tab === 'register') {
        await register(email.trim(), name.trim(), password);
        onClose();
        reset();
      } else if (resetStage === 'request') {
        const res = await api.forgot(email.trim());
        setResetNote(res.message);
        if (res.resetToken) {
          setResetToken(res.resetToken);
          setToken(res.resetToken);
          setResetStage('apply');
        }
      } else {
        const res = await api.reset(token.trim(), password);
        toast(res.message, 'success');
        setTab('login');
        reset();
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="auth-title">
      <div className="auth-card">
        <div className="hstack" style={{ justifyContent: 'space-between' }}>
          <h3 id="auth-title" style={{ margin: 0 }}>
            {tab === 'login' ? 'Welcome back' : tab === 'register' ? 'Create your profile' : 'Reset password'}
          </h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <p className="small muted mt-s">
          {tab === 'login'
            ? 'Sign in to sync your watchlist, resume points and settings across devices.'
            : tab === 'register'
              ? 'One account keeps your library, kids mode PIN and downloads in step.'
              : 'Request a one-time reset token, then set a new password.'}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'active' : ''} onClick={() => { setTab('login'); reset(); }}>
            Sign in
          </button>
          <button type="button" role="tab" aria-selected={tab === 'register'} className={tab === 'register' ? 'active' : ''} onClick={() => { setTab('register'); reset(); }}>
            Create account
          </button>
          <button type="button" role="tab" aria-selected={tab === 'reset'} className={tab === 'reset' ? 'active' : ''} onClick={() => { setTab('reset'); reset(); }}>
            Forgot
          </button>
        </div>

        <form onSubmit={submit} className="stack mt">
          {tab === 'register' ? (
            <label className="field">
              <span>Display name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} placeholder="Alex Rivera" />
            </label>
          ) : null}

          {tab !== 'reset' || resetStage === 'request' ? (
            <label className="field">
              <span>Email</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com" />
            </label>
          ) : null}

          {tab === 'reset' && resetStage === 'apply' ? (
            <label className="field">
              <span>Reset token</span>
              <input className="input" value={token} onChange={(e) => setToken(e.target.value)} required placeholder="Paste your one-time token" />
            </label>
          ) : null}

          {tab !== 'reset' || resetStage === 'apply' ? (
            <label className="field">
              <span>{tab === 'reset' ? 'New password' : 'Password'}</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={tab === 'login' ? 1 : 8}
                placeholder={tab === 'login' ? '••••••••' : 'At least 8 characters'}
              />
            </label>
          ) : null}

          {resetNote ? <p className="form-ok small">{resetNote}</p> : null}
          {resetToken ? (
            <p className="code small">
              One-time token: <b>{resetToken}</b>
              <br />
              <span className="muted">No email provider is connected to this deployment, so the token is shown here. Connect an email service to deliver reset links by mail.</span>
            </p>
          ) : null}
          {error ? <p className="form-error small">{error}</p> : null}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Working…' : tab === 'login' ? 'Sign in' : tab === 'register' ? 'Create account' : resetStage === 'request' ? 'Send reset token' : 'Set new password'}
          </button>
        </form>

        <p className="tiny muted mt">
          Guest sessions work without an account. Signing in stores your library on this server with a scrypt-hashed password and an
          HTTP-only session cookie.
        </p>
      </div>
    </Modal>
  );
}
