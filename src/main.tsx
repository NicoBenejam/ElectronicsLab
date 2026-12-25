import { Component, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';
import { registerAll } from './experiments/Experiments';

class Boundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ maxWidth: 760, margin: '0 auto', padding: 24 }}>
        <h2>Ha ocurrido un error en la aplicación</h2>
        <pre style={{ whiteSpace: 'pre-wrap', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, padding: 12, fontSize: 13 }}>{String(this.state.err.stack || this.state.err.message)}</pre>
        <p>Puedes intentar recuperar la aplicación borrando los datos guardados (se pierde el progreso y el circuito del laboratorio) y recargando.</p>
        <button onClick={() => { localStorage.clear(); sessionStorage.clear(); location.reload(); }} style={{ padding: '8px 14px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--panel2)', color: 'var(--ink)', cursor: 'pointer' }}>Borrar datos y recargar</button>
      </div>
    );
  }
}
try { registerAll(); } catch (e) { (window as unknown as { __showBoot?: (m: string) => void }).__showBoot?.(String((e as Error).stack || e)); }
createRoot(document.getElementById('root')!).render(<Boundary><App /></Boundary>);
