import { useState } from 'react';
import { Card, Icon } from '../components/ui.jsx';
import { actions, useStore } from '../store.js';
import { SOURCES } from '../data/mock.js';

export default function Settings() {
  const apiKey = useStore((s) => s.apiKey);
  const [k, setK] = useState(apiKey);
  return (
    <div className="page narrow">
      <h1 className="page-title">Settings</h1>
      <Card title="AI engine" icon="sparkle">
        <p>WorkRadar works offline with its <b>local engine</b> (rule-based scoring + templated brief). Add a Claude API key to have the daily brief written by <b>Claude Opus 5.5</b> from the same data.</p>
        <label className="field">Claude API key
          <input type="password" value={k} onChange={(e) => setK(e.target.value)} placeholder="sk-ant-…" autoComplete="off" />
        </label>
        <div className="row-gap">
          <button className="btn btn-primary" onClick={() => actions.setApiKey(k)}>Save</button>
          {apiKey && <button className="btn" onClick={() => { setK(''); actions.setApiKey(''); }}>Remove key</button>}
          <span className="muted small">{apiKey ? 'Connected. The dashboard brief now uses Claude.' : 'Not connected.'}</span>
        </div>
        <p className="muted small">Demo only: the key is stored in this browser and sent straight to api.anthropic.com. In production the call runs on the server.</p>
      </Card>
      <Card title="Connected sources" icon="link">
        <ul className="src-list">
          {Object.values(SOURCES).map((s) => <li key={s.id}><span className="source-dot" style={{ background: s.color }}>{s.label[0]}</span> {s.label} <span className="pill pill-ok ml-auto">Mock data</span></li>)}
        </ul>
      </Card>
      <Card title="Demo controls" icon="settings">
        <p className="muted small">Use these during the demo to show error and empty states.</p>
        <div className="row-gap wrap">
          <button className="btn" onClick={() => actions.failSource('github')}><Icon name="alert" /> Fail GitHub sync</button>
          <button className="btn" onClick={() => actions.setWorkspace('offline')}><Icon name="wifiOff" /> Simulate full outage</button>
          <button className="btn" onClick={() => actions.setWorkspace('empty')}><Icon name="inbox" /> Show empty workspace</button>
          <button className="btn" onClick={() => actions.reset()}><Icon name="refresh" /> Reset demo data</button>
        </div>
      </Card>
    </div>
  );
}
