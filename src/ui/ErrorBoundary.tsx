import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** Nombre de la pantalla, para el mensaje y el log. */
  label?: string;
};

type State = { error: Error | null };

/**
 * Aísla una pantalla: si su render revienta, el resto del panel sigue usable
 * (header, navegación y las demás páginas) en lugar de quedar en blanco.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary${this.props.label ? ` ${this.props.label}` : ''}]`, error, info);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="card p-6 space-y-3">
        <h2 className="text-[15px] font-semibold text-white">
          No se pudo cargar {this.props.label || 'esta pantalla'}
        </h2>
        <p className="text-[13px] text-white/55 max-w-lg">
          El resto del panel sigue funcionando: usa el menú de arriba para ir a otra sección.
          Si el problema se repite, pasa este detalle a soporte.
        </p>
        <pre className="text-[11px] text-white/40 bg-black/30 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">
          {error.message}
        </pre>
        <button
          className="btn"
          onClick={() => this.setState({ error: null })}
        >
          Reintentar
        </button>
      </div>
    );
  }
}
