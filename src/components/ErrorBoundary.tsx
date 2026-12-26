import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Erro inesperado na aplicação.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB] p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 p-8">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              Algo interrompeu esta tela
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Ocorreu uma falha ao carregar ou gravar informações. Verifique sua conexão e recarregue a página.
            </p>
            <p className="mt-4 text-xs font-mono text-slate-500 bg-slate-50 border border-slate-200 p-3 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] transition-colors cursor-pointer"
            >
              Recarregar sistema
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
