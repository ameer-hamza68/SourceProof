import { useState } from 'react';
import { login, signup } from '../api.js';
import { Spinner } from '../ui.jsx';

const input =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base shadow-sm outline-none placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';

// mode: 'login' | 'signup'. onDone(user) is called once signed in.
export default function Auth({ mode, onDone }) {
  const isSignup = mode === 'signup';
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (isSignup && f.password.length < 8) return setError('Use a password of at least 8 characters.');
    setBusy(true);
    setError('');
    try {
      const user = isSignup ? await signup(f) : await login({ email: f.email, password: f.password });
      onDone(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{isSignup ? 'Create your account' : 'Log in'}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {isSignup ? 'Free to start. Your checks and supplier searches are saved to your history.' : 'Welcome back. Your history is waiting.'}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {isSignup && (
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Name (optional)</span>
              <input value={f.name} onChange={set('name')} autoComplete="name" className={input} />
            </label>
          )}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input type="email" required value={f.email} onChange={set('email')} autoComplete="email" className={input} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Password</span>
            <input
              type="password"
              required
              minLength={isSignup ? 8 : undefined}
              value={f.password}
              onChange={set('password')}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              className={input}
            />
            {isSignup && <span className="mt-1 block text-xs text-slate-500">At least 8 characters.</span>}
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-base font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-60">
            {busy && <Spinner />}
            {isSignup ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">
          {isSignup ? 'Already have an account? ' : 'New to SourceProof? '}
          <a href={isSignup ? '#/login' : '#/signup'} className="font-medium text-teal-700 hover:text-teal-800">
            {isSignup ? 'Log in' : 'Create an account'}
          </a>
        </p>
      </div>
    </div>
  );
}
