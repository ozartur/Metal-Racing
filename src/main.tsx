import React, { Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { createPresetSettings, saveGraphicsSettings } from './game/graphicsSettings';

const LazyApp = React.lazy(() => import('./App.tsx'));

function isAiStudioPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (host.startsWith('ais-dev-') || host.startsWith('ais-pre-')) {
    return true;
  }
  try {
    const origins = window.location.ancestorOrigins;
    if (origins) {
      for (let i = 0; i < origins.length; i++) {
        if (/aistudio\.google\.com|makersuite\.google\.com/i.test(origins[i])) {
          return true;
        }
      }
    }
  } catch {
    // Ignore cross-origin ancestor lookup errors
  }
  if (
    typeof document !== 'undefined' &&
    /aistudio\.google\.com|makersuite\.google\.com/i.test(document.referrer)
  ) {
    return true;
  }
  return false;
}

const AiStudioPauseGate: React.FC = () => {
  const [pausedInStudio, setPausedInStudio] = useState<boolean>(() => isAiStudioPreviewHost());

  if (pausedInStudio) {
    return (
      <div className="fixed inset-0 bg-[#060911] text-white flex items-center justify-center p-6 select-none">
        <div className="max-w-md w-full bg-[#0a101d]/95 border border-amber-400/35 p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-amber-300 font-bold">
              GOOGLE AI STUDIO · PAUSED
            </span>
            <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-400/40 text-amber-200 font-mono-tabular text-[10px] font-bold uppercase">
              IDLE
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            METAL <span className="text-amber-400">RACING</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Автозапуск 3D-рушія, шейдерів і важких моделей у вікні Google AI Studio вимкнено, щоб
            не навантажувати ваш ПК під час редагування.
          </p>
          <p className="text-[11px] font-mono-tabular text-cyan-300/90">
            На вашому комп’ютері через Node.js (localhost) гра запускається автоматично без цієї
            паузи.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setPausedInStudio(false)}
              className="w-full py-2.5 px-4 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-display text-xs font-bold uppercase tracking-[0.14em] cursor-pointer transition-colors"
            >
              Запустити превʼю тут (одноразово)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <LazyApp />
    </Suspense>
  );
};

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
    <AiStudioPauseGate />
  </AppErrorBoundary>,
);
