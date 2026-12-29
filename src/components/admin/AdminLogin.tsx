import React, { useState, useEffect } from 'react';
import { ArrowLeft, AlertCircle, ShieldCheck } from 'lucide-react';

interface AdminLoginProps {
  onLoginSuccess: (token: string, expiresAt: number) => void;
  onBackToSite: () => void;
}

type AuthMode = 'loading' | 'login' | 'setup';

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess, onBackToSite }) => {
  const [mode, setMode] = useState<AuthMode>('loading');
  const [minLength, setMinLength] = useState(8);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/admin/status', { cache: 'no-store' });
        if (!res.ok) throw new Error('status check failed');
        const status = await res.json();
        if (!active) return;
        if (typeof status.minPasswordLength === 'number') {
          setMinLength(status.minPasswordLength);
        }
        setMode(status.configured ? 'login' : 'setup');
      } catch {
        if (!active) return;
        setError('Unable to reach authentication server. Please try again.');
        setMode('login');
      }
    };
    loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'setup') {
      if (password.trim().length < minLength) {
        setError(`Password must be at least ${minLength} characters long.`);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = mode === 'setup' ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ password })
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok || !payload.token) {
        if (res.status === 409) {
          setMode('setup');
        } else if (res.status === 403 && mode === 'setup') {
          setMode('login');
        }
        setError(payload.error || 'Authentication failed. Please try again.');
        return;
      }

      setPassword('');
      setConfirmPassword('');
      onLoginSuccess(payload.token, Number(payload.expiresAt) || Date.now() + 2 * 60 * 60 * 1000);
    } catch {
      setError('Network error while contacting server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{ background: 'var(--bg)' }}
    >
      <div className="w-full max-w-md bg-white border border-[var(--border)] rounded-3xl p-8 sm:p-10 shadow-2xl animate-fade-up">
        {/* Label */}
        <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-3">
          <span className="w-2.5 h-2.5 bg-[var(--signal)]" aria-hidden="true" />
          Restricted area
        </p>

        <h1 className="font-display font-normal text-3xl sm:text-4xl text-[var(--ink)] mb-2">
          {mode === 'setup' ? 'Set Admin Password' : 'Admin Console'}
        </h1>

        <p className="text-sm text-[var(--ink-dim)] mb-6">
          {mode === 'setup'
            ? 'First-time setup: create a strong password verified securely on the server to lock your admin console.'
            : 'Sign in with your server-verified password to manage portfolio content.'}
        </p>

        {mode === 'setup' && (
          <div className="flex items-start gap-2 p-3.5 mb-5 text-xs text-[var(--ink-dim)] bg-[#edecE8]/70 border border-[var(--border)] rounded-xl">
            <ShieldCheck size={16} className="text-[var(--accent)] shrink-0 mt-0.5" />
            <span>
              This setup locks automatically once claimed. For permanent production deployments, set{' '}
              <code className="font-mono font-semibold text-[var(--ink)]">ADMIN_PASSWORD</code> in
              server secrets.
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3.5 mb-5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'loading' ? (
          <div className="py-8 text-center text-sm text-[var(--ink-dim)]">
            Checking server authentication status...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink)] mb-1.5">
                {mode === 'setup' ? 'New Admin Password' : 'Admin Password'}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={
                  mode === 'setup'
                    ? `Minimum ${minLength} characters`
                    : 'Enter admin password'
                }
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                autoFocus
                required
                minLength={mode === 'setup' ? minLength : undefined}
                disabled={isSubmitting}
                className="w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[#faf9f7] text-[var(--ink)] text-sm focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all disabled:opacity-60"
              />
            </div>

            {mode === 'setup' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink)] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  required
                  minLength={minLength}
                  disabled={isSubmitting}
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[#faf9f7] text-[var(--ink)] text-sm focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all disabled:opacity-60"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 rounded-lg text-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-deep)] flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {isSubmitting
                ? mode === 'setup'
                  ? 'Saving...'
                  : 'Verifying...'
                : mode === 'setup'
                ? 'Set Password & Unlock'
                : 'Unlock Console'}
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-black/5 text-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-dim)] hover:text-[var(--ink)] transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Main Portfolio Site
          </button>
        </div>
      </div>
    </div>
  );
};
