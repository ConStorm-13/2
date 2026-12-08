import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Ein unerwarteter Fehler ist aufgetreten.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && parsed.error) {
        readable = parsed.error.includes('Quota exceeded')
          ? 'Das kostenlose Tageskontingent der Datenbank wurde erreicht. Bitte morgen erneut versuchen.'
          : parsed.error.includes('Missing or insufficient permissions')
            ? `Keine Berechtigung für diese Aktion (${parsed.operationType ?? 'zugriff'} auf ${parsed.path ?? 'Datenbank'}).`
            : parsed.error;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#071510] p-6 text-[#F5F2EA]">
        <div className="w-full max-w-md rounded-2xl border border-[#F3C969]/30 bg-[#0A1E17] p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#991B1B]/40 text-[#F3C969]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#F5F2EA]">
            Verbindungs- oder Berechtigungsfehler
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#F5F2EA]/75">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
            }}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F3C969] px-5 text-xs font-bold text-[#071510] hover:bg-[#F7D785] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Erneut versuchen</span>
          </button>
        </div>
      </div>
    );
  }
}
