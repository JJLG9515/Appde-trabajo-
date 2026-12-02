import { Calculator, ClipboardList, FolderArchive, SlidersHorizontal } from 'lucide-react';
import type { MobileSubTab } from './Header';

interface MobileBottomNavProps {
  activeMobileTab: MobileSubTab;
  onSelectMobileTab: (tab: MobileSubTab) => void;
  totalCombinedPallets: number;
  savedCount: number;
}

export function MobileBottomNav({
  activeMobileTab,
  onSelectMobileTab,
  totalCombinedPallets,
  savedCount,
}: MobileBottomNavProps) {
  const items: {
    id: MobileSubTab;
    label: string;
    icon: typeof ClipboardList;
    ariaLabel: string;
  }[] = [
    { id: 'captura', label: 'Captura', icon: ClipboardList, ariaLabel: 'Captura de orden' },
    {
      id: 'resultados',
      label: `Resultados (${totalCombinedPallets})`,
      icon: Calculator,
      ariaLabel: `Resultados: ${totalCombinedPallets} tarimas`,
    },
    {
      id: 'parametros',
      label: 'Parámetros',
      icon: SlidersHorizontal,
      ariaLabel: 'Parámetros de planta',
    },
    {
      id: 'historial',
      label: `Órdenes (${savedCount})`,
      icon: FolderArchive,
      ariaLabel: `Órdenes guardadas: ${savedCount}`,
    },
  ];

  return (
    <nav
      aria-label="Navegación móvil"
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-4 h-14">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeMobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMobileTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.ariaLabel}
              className={`flex flex-col items-center justify-center gap-0.5 px-1 min-h-[44px] transition-colors cursor-pointer ${
                isActive ? 'text-amber-700 font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${isActive ? 'text-amber-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <span className="text-[11px] leading-tight truncate max-w-full whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
