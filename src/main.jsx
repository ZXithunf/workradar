import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/inter';
import './styles.css';

class Boundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) return (
      <div className="fatal"><h2>Something went wrong</h2><p>{String(this.state.err.message || this.state.err)}</p>
        <button className="btn btn-primary" onClick={() => { localStorage.removeItem('workradar.v2'); location.reload(); }}>Reset and reload</button></div>
    );
    return this.props.children;
  }
}
createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>);
