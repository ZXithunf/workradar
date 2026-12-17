import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Toast, EmptyState } from './components/ui.jsx';
import { LiveControl, CommandPalette } from './components/Live.jsx';
import { enrich } from './ai/engine.js';
import { actions, useStore } from './store.js';
import { navigate, useRoute } from './router.js';
import { SOURCES, MANAGER } from './data/mock.js';
import Dashboard from './pages/Dashboard.jsx';
import Feed from './pages/Feed.jsx';
import Detail from './pages/Detail.jsx';
import Search from './pages/Search.jsx';
import Team from './pages/Team.jsx';
import Settings from './pages/Settings.jsx';

function useTick(ms = 30_000) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

function Sidebar({ counts, path }) {
  const sync = useStore((s) => s.sync);
  const lastSync = useStore((s) => s.lastSync);
  const nav = [
    { to: '/', icon: 'home', label: 'Dashboard' },
    { to: '/feed', icon: 'list', label: 'Priority feed', count: counts.now },
    { to: '/search', icon: 'search', label: 'Search' },
    { to: '/team', icon: 'users', label: 'Team', count: counts.blocked, tone: 'blocked' },
  ];
  const active = (to) => (to === '/' ? path === '/' : path.startsWith(to) || (to === '/feed' && path.startsWith('/item')));
  return (
    <aside className="sidebar">
      <a className="brand" href="#/">
        <span className="brand-mark"><span className="sweep" /><Icon name="radar" size={18} /></span> WorkRadar
      </a>
      <nav>
        {nav.map((n) => (
          <a key={n.to} href={`#${n.to}`} className={`nav ${active(n.to) ? 'is-active' : ''}`}>
            <Icon name={n.icon} /> {n.label}
            {n.count > 0 && <span className={`nav-count ${n.tone ? 'tone-' + n.tone : ''}`}>{n.count}</span>}
          </a>
        ))}
      </nav>
      <div className="sidebar-foot">
        <div className="muted small label">Sources</div>
        {Object.values(SOURCES).map((s) => (
          <div key={s.id} className="src-row">
            <span className={`sync sync-${sync[s.id]}`} /> {s.label}
            <span className="muted small ml-auto">{sync[s.id] === 'error' ? 'failed' : sync[s.id] === 'syncing' ? 'syncing…' : 'live'}</span>
          </div>
        ))}
        <div className="muted small">Last sync {Math.max(1, Math.round((Date.now() - lastSync) / 60000))}m ago</div>
        <a href="#/settings" className={`nav ${path === '/settings' ? 'is-active' : ''}`}><Icon name="settings" /> Settings</a>
        <div className="me"><span className="avatar" style={{ background: '#111827', width: 28, height: 28, fontSize: 11 }}>PN</span><div><b>{MANAGER.name}</b><div className="muted small">Eng. Manager</div></div></div>
      </div>
    </aside>
  );
}

function Topbar() {
  const theme = useStore((s) => s.theme);
  const [q, setQ] = useState('');
  const ref = useRef();
  useEffect(() => {
    const k = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault(); ref.current?.focus();
      }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <div className="topbar">
      <form className="searchbox" onSubmit={(e) => { e.preventDefault(); navigate(`/search?q=${encodeURIComponent(q)}`); setQ(''); ref.current.blur(); }}>
        <Icon name="search" />
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search everything…" aria-label="Search" />
        <kbd>/</kbd>
      </form>
      <LiveControl />
      <button className="btn btn-icon" onClick={() => actions.openPalette(true)} title="Command palette (⌘K)"><Icon name="command" /></button>
      <button className="btn btn-icon" onClick={actions.toggleTheme} title="Toggle dark mode" aria-label="Toggle dark mode"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
    </div>
  );
}

function SyncBanner() {
  const sync = useStore((s) => s.sync);
  const failed = Object.entries(sync).filter(([, v]) => v === 'error' || v === 'syncing');
  if (!failed.length) return null;
  const syncing = failed.some(([, v]) => v === 'syncing');
  return (
    <div className="banner banner-error" role="alert">
      <Icon name="alert" />
      <span><b>{failed.map(([k]) => SOURCES[k].label).join(', ')} sync failed.</b> Showing data from the last successful sync; new PRs and reviews may be missing.</span>
      <button className="btn btn-sm" onClick={actions.retrySync} disabled={syncing}><Icon name="refresh" className={syncing ? 'spin' : ''} /> {syncing ? 'Retrying…' : 'Retry'}</button>
    </div>
  );
}

export default function App() {
  useTick(10_000);
  const { path } = useRoute();
  const items = useStore((s) => s.items);
  const workspace = useStore((s) => s.workspace);
  const minute = Math.floor(Date.now() / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `minute` re-scores items as due dates approach
  const enriched = useMemo(() => enrich(workspace === 'empty' ? [] : items), [items, workspace, minute]);
  const counts = {
    now: enriched.filter((i) => i.status !== 'done' && !i.snoozed && i.bucket === 'now').length,
    blocked: new Set(enriched.filter((i) => i.status !== 'done' && !i.snoozed && (i.status === 'blocked' || i.blockedBy) && i.assignee).map((i) => i.assignee)).size,
  };

  let page;
  if (workspace === 'offline') {
    page = (
      <div className="page"><EmptyState icon="wifiOff" tone="error" title="We can't reach your workspace"
        body="WorkRadar couldn't connect to Jira, GitHub, Slack or Email. Check your connection; nothing you did was lost."
        action={<button className="btn btn-primary" onClick={actions.retrySync}><Icon name="refresh" /> Try again</button>} /></div>
    );
  } else if (path === '/' ) page = <Dashboard enriched={enriched} />;
  else if (path.startsWith('/feed')) page = <Feed enriched={enriched} />;
  else if (path.startsWith('/item/')) page = <Detail id={decodeURIComponent(path.slice(6))} enriched={enriched} />;
  else if (path.startsWith('/search')) page = <Search enriched={enriched} />;
  else if (path.startsWith('/team')) page = <Team enriched={enriched} />;
  else if (path.startsWith('/settings')) page = <Settings />;
  else page = <div className="page"><EmptyState icon="alert" title="Page not found" body="That link doesn't go anywhere." action={<button className="btn" onClick={() => navigate('/')}>Go to dashboard</button>} /></div>;

  return (
    <div className="app">
      <Sidebar counts={counts} path={path} />
      <main>
        <Topbar />
        {workspace !== 'offline' && <SyncBanner />}
        {page}
      </main>
      <Toast />
      <CommandPalette enriched={enriched} />
    </div>
  );
}
