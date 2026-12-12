import { useEffect, useState } from 'react';
import Home from './pages/Home.jsx';
import Run from './pages/Run.jsx';
import Auth from './pages/Auth.jsx';
import Landing from './pages/Landing.jsx';
import Shared from './pages/Shared.jsx';
import Compare from './pages/Compare.jsx';
import { getMe, logout } from './api.js';
import { Spinner } from './ui.jsx';

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

const go = (hash) => {
  window.location.hash = hash;
};

function Logo() {
  return (
    <a href="#/" className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-700 text-white">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <span>
        <span className="block text-base font-semibold leading-tight">SourceProof</span>
        <span className="hidden text-xs text-slate-500 sm:block">Supplier claims, checked against independent evidence</span>
      </span>
    </a>
  );
}

export default function App() {
  const hash = useHash();
  const runId = hash.match(/^#\/run\/([a-f0-9]{24})$/)?.[1];
  const shareToken = hash.match(/^#\/share\/([A-Za-z0-9_-]{20,40})$/)?.[1];
  const compareIds = hash.match(/^#\/compare\/([a-f0-9,]+)$/)?.[1]?.split(',').filter((x) => /^[a-f0-9]{24}$/.test(x));
  const [user, setUser] = useState(undefined); // undefined = still checking the session
  const [nextHash, setNextHash] = useState(null); // where to go after logging in

  useEffect(() => {
    getMe().then(setUser);
    const onLoggedOut = () => setUser(null);
    window.addEventListener('sp:logged-out', onLoggedOut);
    return () => window.removeEventListener('sp:logged-out', onLoggedOut);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [runId, user]);

  // Logged-out visitors who open a run link are sent to log in, then back to the run.
  useEffect(() => {
    // Read the live hash: right after "Log out" the state may still hold the old run address.
    if (user === null && runId && /^#\/run\//.test(window.location.hash)) {
      setNextHash(hash);
      go('#/login');
    }
    if (user && (hash === '#/login' || hash === '#/signup')) go(nextHash || '#/');
  }, [user, runId, hash, nextHash]);

  async function signOut() {
    await logout().catch(() => {});
    setUser(null);
    go('#/');
  }

  let page;
  const landing = user === null && !shareToken && !/^#\/(login|signup)$/.test(hash);
  if (shareToken && user !== undefined) {
    page = <Shared token={shareToken} key={shareToken} signedIn={Boolean(user)} />;
  } else if (user === undefined) {
    page = (
      <p className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
        <Spinner /> Loading…
      </p>
    );
  } else if (!user) {
    page = hash === '#/login' ? <Auth mode="login" onDone={setUser} /> : hash === '#/signup' ? <Auth mode="signup" onDone={setUser} /> : <Landing />;
  } else {
    page = runId ? <Run id={runId} key={runId} /> : compareIds?.length ? <Compare ids={compareIds} key={compareIds.join()} /> : <Home user={user} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          {user ? (
            <div className="flex items-center gap-4 text-right text-xs text-slate-500">
              <div className="hidden max-w-48 truncate font-medium text-slate-700 sm:block">{user.name || user.email}</div>
              <button onClick={signOut} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50">
                Log out
              </button>
            </div>
          ) : user === null ? (
            <nav className="flex items-center gap-2 text-sm">
              <a href="#/login" className="rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">
                Log in
              </a>
              <a href="#/signup" className="rounded-lg bg-teal-700 px-4 py-2 font-medium text-white shadow-sm hover:bg-teal-800">
                Sign up free
              </a>
            </nav>
          ) : null}
        </div>
      </header>

      <main className={`mx-auto w-full flex-1 ${landing ? '' : 'max-w-5xl px-4 py-6 sm:py-10'}`}>{page}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between">
          <p>SourceProof reports evidence found on the public web. It does not judge whether a supplier is honest. Always confirm documents with the issuer before paying.</p>
          <p className="shrink-0">Powered by Olostep</p>
        </div>
      </footer>
    </div>
  );
}
