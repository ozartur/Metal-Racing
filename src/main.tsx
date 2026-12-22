import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { createPresetSettings, saveGraphicsSettings } from './game/graphicsSettings';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('[Metal Racing] Fatal UI/WebGL error:', error);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleSafeMode = (): void => {
    saveGraphicsSettings(createPresetSettings('low'));
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-950 text-white p-6">
        <div className="max-w-md w-full border border-amber-500/50 bg-slate-900/95 p-6 space-y-4 text-center shadow-2xl">
          <h1 className="text-xl font-bold uppercase tracking-wider text-amber-400">
            Metal Racing — Recovery
          </h1>
          <p className="text-sm text-slate-300">
            Виникла помилка рендерингу або нестача пам’яті браузера. Можна перезавантажити гру або
            увімкнути легкий режим графіки (усі об’єкти залишаться на місці).
          </p>
          <p className="text-[11px] font-mono text-rose-300/90 break-words">
            {this.state.message}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleSafeMode}
              className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Легка графіка + Старт
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 border border-white/20 text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Перезавантажити
            </button>
          </div>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
