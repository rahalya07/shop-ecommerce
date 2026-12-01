import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import Message from '../components/Message.jsx';
import { Icon } from '../components/Icons.jsx';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState('email'); // 'email' | 'otp' | 'password'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function requestCode(e) {
    if (e) e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setStep('otp');
      setCooldown(res.cooldown ?? 45);
      setInfo(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api('/auth/verify-reset-otp', { method: 'POST', body: { email, otp } });
      setResetToken(res.resetToken);
      setStep('password');
      setInfo(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitNewPassword(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await api('/auth/reset-password', {
        method: 'POST',
        body: { resetToken, newPassword, confirmPassword },
      });
      navigate('/login', { state: { info: res.message } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <div className="card p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary-hover">
            <Icon.Lock className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold">Password Recovery</h1>
            <p className="text-xs text-muted">
              {step === 'email' && 'Step 1 of 3 · Request recovery code'}
              {step === 'otp' && 'Step 2 of 3 · Verify email OTP'}
              {step === 'password' && 'Step 3 of 3 · Choose new password'}
            </p>
          </div>
        </div>

        <Message>{error}</Message>
        <Message type="success">{info}</Message>

        {step === 'email' && (
          <form onSubmit={requestCode} className="space-y-4">
            <div>
              <label className="label" htmlFor="reset-email">
                Registered email
              </label>
              <input
                id="reset-email"
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button className="btn w-full py-3" disabled={busy}>
              {busy ? 'Sending code…' : 'Send recovery code'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={verifyCode} className="space-y-4">
            <div>
              <label className="label" htmlFor="reset-otp">
                6-digit recovery code
              </label>
              <input
                id="reset-otp"
                className="input text-center text-2xl font-extrabold tracking-[0.5em]"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••••"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>
            <button className="btn w-full py-3" disabled={busy || otp.length !== 6}>
              {busy ? 'Verifying…' : 'Verify code'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setStep('email');
                  setError('');
                  setInfo('');
                }}
              >
                Change email
              </button>
              <button
                type="button"
                className="btn-link disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
                disabled={busy || cooldown > 0}
                onClick={() => requestCode()}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={submitNewPassword} className="space-y-4">
            <div>
              <label className="label" htmlFor="new-pwd">
                New password
              </label>
              <input
                id="new-pwd"
                type="password"
                minLength={6}
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="confirm-new-pwd">
                Confirm new password
              </label>
              <input
                id="confirm-new-pwd"
                type="password"
                minLength={6}
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <button className="btn w-full py-3" disabled={busy}>
              {busy ? 'Updating…' : 'Update password'}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-muted">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-primary-hover hover:underline">
            Back to log in
          </Link>
        </p>
      </div>
    </main>
  );
}
