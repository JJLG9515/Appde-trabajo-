import { Save } from 'lucide-react';

export type ActiveTab = 'calculadora' | 'parametros' | 'historial';
export type MobileSubTab = 'captura' | 'resultados' | 'parametros' | 'historial';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  savedCount: number;
  onSaveOrder: () => void;
  justSaved: boolean;
}

export function Header({
  activeTab,
  onSelectTab,
  savedCount,
  onSaveOrder,
  justSaved,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-12 lg:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('calculadora');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Cubicaje y Tarimas
        </a>

        <nav
          aria-label="Secciones principales"
          className="hidden lg:flex items-center gap-7 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectTab('calculadora')}
            aria-current={activeTab === 'calculadora' ? 'page' : undefined}
            className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'calculadora'
                ? 'border-amber-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Calculadora
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('parametros')}
            aria-current={activeTab === 'parametros' ? 'page' : undefined}
            className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'parametros'
                ? 'border-amber-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Parámetros de planta
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('historial')}
            aria-current={activeTab === 'historial' ? 'page' : undefined}
            className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'historial'
                ? 'border-amber-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Órdenes guardadas ({savedCount})
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onSaveOrder}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 sm:px-4 py-2 min-h-[38px] lg:min-h-[42px] text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            <Save className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>{justSaved ? 'Orden guardada' : 'Guardar orden'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
