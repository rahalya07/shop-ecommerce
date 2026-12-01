import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { verifyLoginOtp, verifyOtp } from '../store/authSlice.js';
import Message from '../components/Message.jsx';
import { Icon } from '../components/Icons.jsx';

const errorText = (err) => (typeof err === 'string' ? err : err?.message || 'Something went wrong');

// Handles /login (2-step email+password -> login OTP) and /register (signup -> verification OTP).
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
  });
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState(location.state?.info || '');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    setStep('details');
    setOtp('');
    setError('');
    setInfo(location.state?.info || '');
  }, [mode, location.state?.info]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function run(action) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function goAfterLogin(user) {
    navigate(user.role === 'admin' ? '/admin' : location.state?.from || '/', { replace: true });
  }

  function handleDetails(e) {
    e.preventDefault();
    if (isRegister && form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    run(async () => {
      if (!isRegister) {
        const res = await api('/auth/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        });
        if (res.otpRequired) {
          setStep('otp');
          setOtp('');
          setCooldown(res.cooldown ?? 45);
          setInfo(`We sent a 6-digit login verification code to ${res.email}.`);
        }
        return;
      }

      const res = await api('/auth/register', { method: 'POST', body: form });
      setStep('otp');
      setOtp('');
      setCooldown(res.cooldown ?? 45);
      setInfo(`We sent a 6-digit verification code to ${form.email}.`);
    });
  }

  function handleOtp(e) {
    e.preventDefault();
    run(async () => {
      const thunk = isRegister ? verifyOtp : verifyLoginOtp;
      const { user } = await dispatch(thunk({ email: form.email, otp })).unwrap();
      goAfterLogin(user);
    });
  }

  function handleResend() {
    run(async () => {
      const endpoint = isRegister ? '/auth/resend-otp' : '/auth/login/resend-otp';
      const res = await api(endpoint, { method: 'POST', body: { email: form.email } });
      setCooldown(res.cooldown ?? 45);
      setInfo('A new 6-digit verification code has been sent.');
    });
  }

  const heading =
    step === 'otp'
      ? isRegister
        ? 'Verify your email'
        : 'Two-step verification'
      : isRegister
      ? 'Create your account'
      : 'Welcome back';

  const subheading =
    step === 'otp'
      ? 'Enter the 6-digit code sent to your inbox. Codes expire in 5 minutes and are single-use.'
      : isRegister
      ? 'Sign up with email OTP verification to shop, save addresses, and track deliveries.'
      : 'Sign in with your credentials and verify via one-time email code.';

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:py-14">
      <div
        className={'card grid overflow-hidden md:grid-cols-5 md:min-h-[400px]'}
      >
        <div className="relative flex flex-col justify-center bg-gradient-to-br from-surface-2 to-green-950/50 p-8 md:col-span-2">
          <div>
            <span className="badge mb-4 border border-primary/30 bg-primary/15 text-primary-hover">
              <Icon.Shield className="h-3.5 w-3.5" /> OTP Secured
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">{heading}</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">{subheading}</p>
          </div>
      
        </div>

        <div className="p-6 sm:p-8 md:col-span-3">
          <Message>{error}</Message>
          <Message type="success">{info}</Message>

          {step === 'details' ? (
            <form onSubmit={handleDetails} className="space-y-4">
              {isRegister && (
                <>
                  <div>
                    <label className="label" htmlFor="name">
                      Full name
                    </label>
                    <input
                      id="name"
                      name="name"
                      className="input"
                      placeholder="Alex Johnson"
                      value={form.name}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="mobile">
                      Mobile number
                    </label>
                    <input
                      id="mobile"
                      name="mobile"
                      type="tel"
                      className="input"
                      placeholder="+91 98765 43210"
                      value={form.mobile}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </>
              )}

              <div>
                <label className="label" htmlFor="email">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="label" htmlFor="password">
                    Password
                  </label>
                  {!isRegister && (
                    <Link to="/forgot-password" className="mb-1.5 text-xs font-semibold text-primary-hover hover:underline">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  minLength={6}
                  className="input"
                  placeholder="At least 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  required
                />
              </div>

              {isRegister && (
                <div>
                  <label className="label" htmlFor="confirmPassword">
                    Confirm password
                  </label>
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    minLength={6}
                    className="input"
                    placeholder="Re-enter your password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    required
                  />
                </div>
              )}

              <button className="btn w-full py-3" disabled={busy}>
                {busy
                  ? 'Sending code…'
                  : isRegister
                  ? 'Send verification code'
                  : 'Continue & send login OTP'}
              </button>

              <p className="pt-1 text-center text-sm text-muted">
                {isRegister ? 'Already have an account? ' : 'New to Shop? '}
                <Link
                  className="font-semibold text-primary-hover hover:underline"
                  to={isRegister ? '/login' : '/register'}
                >
                  {isRegister ? 'Log in' : 'Create an account'}
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleOtp} className="space-y-5">
              <div>
                <label className="label" htmlFor="otp">
                  6-digit verification code
                </label>
                <input
                  id="otp"
                  className="input text-center text-2xl font-extrabold tracking-[0.5em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="••••••"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                  autoFocus
                />
                <p className="mt-2 text-xs text-muted">
                  Sent to <span className="font-semibold text-ink">{form.email}</span> (Email or check server console).
                </p>
              </div>

              <button className="btn w-full py-3" disabled={busy || otp.length !== 6}>
                {busy
                  ? 'Verifying…'
                  : isRegister
                  ? 'Verify email & create account'
                  : 'Verify code & sign in'}
              </button>

              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setStep('details');
                    setError('');
                    setInfo('');
                  }}
                >
                  ← {isRegister ? 'Edit details' : 'Back to login'}
                </button>
                <button
                  type="button"
                  className="btn-link disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
                  disabled={busy || cooldown > 0}
                  onClick={handleResend}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
