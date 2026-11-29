import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { Modal } from './ui';
import { Icon } from './Icon';

/**
 * PIN gate used for Kids Lock and private folders.
 * PINs are verified server-side against a scrypt hash; guests cannot use PIN protection.
 */
export function PinGate({
  open,
  onClose,
  onSuccess,
  title = 'Enter your PIN',
  description,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}) {
  const { verifyPin, user } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const ok = await verifyPin(pin);
    setBusy(false);
    if (ok) {
      setPin('');
      onSuccess();
    } else {
      setError('That PIN is not correct.');
      setPin('');
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="pin-title">
      <div className="auth-card">
        <div className="hstack" style={{ justifyContent: 'space-between' }}>
          <h3 id="pin-title" style={{ margin: 0 }}>
            <Icon name="lock" size={17} /> {title}
          </h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <p className="small muted mt-s">{description || 'Enter the 4–8 digit PIN for this profile.'}</p>
        {!user ? (
          <p className="form-error small mt">PIN protection needs a signed-in account. Sign in from the account menu first.</p>
        ) : (
          <form onSubmit={submit} className="stack mt">
            <input
              ref={inputRef}
              className="input pin-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              aria-label="PIN"
              placeholder="••••"
            />
            {error ? <p className="form-error small">{error}</p> : null}
            <button type="submit" className="btn btn-primary" disabled={busy || pin.length < 4}>
              {busy ? 'Checking…' : 'Unlock'}
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
