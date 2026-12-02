import {
  Check,
  Copy,
  Download,
  Eraser,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type {
  OrderCalculationSummary,
  OrderMetadata,
  PalletConfig,
} from '../types/pallet';

interface ResultsSummaryProps {
  metadata: OrderMetadata;
  summary: OrderCalculationSummary;
  config: PalletConfig;
  onPrint: () => void;
  onExportCsv: () => void;
  onCopySummary: () => void;
  copiedSummary: boolean;
  onClearOrder: () => void;
  onLoadExample: () => void;
}

const formatNum = (val: number, decimals = 0): string =>
  val.toLocaleString('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/**
 * Resumen ejecutivo para el surtidor de materiales en planta:
 * - Tarimas de bobinas jumbo a pedir (18 bob/tarima)
 * - Tarimas de centros de cartón a pedir (750 o 600 pzas/tarima)
 * - Total de tarimas de surtido a máquinas y sobrante para entregar al siguiente turno
 * - Tarimas de rollos terminados para cliente
 */
export function ResultsSummary({
  metadata,
  summary,
  config,
  onPrint,
  onExportCsv,
  onCopySummary,
  copiedSummary,
  onClearOrder,
  onLoadExample,
}: ResultsSummaryProps) {
  const uniqueDims = Array.from(new Set(summary.products.map((p) => p.palletDimLabel)));
  const palletDimLabel =
    uniqueDims.length > 0
      ? uniqueDims.join(', ')
      : `${(metadata.qcPalletLengthMm / 1000).toFixed(2)} × ${(metadata.qcPalletWidthMm / 1000).toFixed(2)} m`;

  return (
    <section
      aria-labelledby="results-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 id="results-heading" className="text-lg sm:text-xl font-bold text-slate-900">
            Surtido a máquina y tarimas
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {metadata.orderNumber.trim()
              ? `Orden ${metadata.orderNumber.trim()}`
              : 'Orden sin número'}
            {metadata.clientName.trim() ? ` · ${metadata.clientName.trim()}` : ''}
            {' · '}
            Tarima: {palletDimLabel}
            {' · '}
            Redondeo hacia arriba
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-[40px] text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Imprimir</span>
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-[40px] text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={onCopySummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-[40px] text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedSummary ? (
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 text-slate-600" aria-hidden="true" />
            )}
            <span>{copiedSummary ? 'Copiado' : 'Copiar texto'}</span>
          </button>
        </div>
      </div>

      {/* Grupo 1: Entrada a máquina (Materia prima a surtir) */}
      <div className="mt-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
          <span>Entrada a máquina (Materia prima)</span>
          <span className="font-mono tabular-nums text-slate-800 whitespace-nowrap shrink-0">
            {formatNum(summary.totalSupplyPallets)} tarimas
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-slate-900 p-4 text-white">
            <div className="text-xs font-medium text-slate-300">
              Tarimas bobinas jumbo ({config.maxMotherCoilsPerPallet}/tar.)
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-400">
              {formatNum(summary.totalMotherCoilPallets)}
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-slate-300">
              Pedir {formatNum(summary.totalNetMotherCoilsToRequest)} bob. (exacto{' '}
              {formatNum(summary.totalExactMotherCoils, 1)})
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-4 border border-slate-200">
            <div className="text-xs font-medium text-slate-600">Tarimas de centros</div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              {formatNum(summary.totalCorePallets)}
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-slate-600">
              Pedir {formatNum(summary.totalNetCoresToRequest)} pzas ·{' '}
              {formatNum(summary.totalCoreWeightKg, 1)} kg
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-amber-50/70 px-4 py-3 border border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-amber-900">
            Sobrante para entregar al siguiente turno
          </span>
          <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900">
            {formatNum(summary.totalSurplusClosedJumboCoils)} bob. jumbo cerradas +{' '}
            {formatNum(summary.totalSurplusCoresForNextShift)} centros
          </span>
        </div>
      </div>

      {/* Grupo 2: Salida de máquina (Producto terminado para cliente) */}
      <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Salida de máquina (Producto terminado para cliente)
        </div>
        <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-600">
              Tarimas para cliente ({palletDimLabel})
            </div>
            <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
              {formatNum(summary.totalRolls)} sub-rollos · {formatNum(summary.totalRollWeightKg, 0)}{' '}
              kg totales
            </div>
          </div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-700">
            {formatNum(summary.totalClientPallets)} tar.
          </div>
        </div>
      </div>

      {/* Resumen por área de producción (Rebobinado / Preestirado) */}
      {summary.areaBreakdown.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">Surtido por área de fabricación</div>
          {summary.areaBreakdown.map((areaItem) => (
            <div key={areaItem.area} className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-700">
                {areaItem.area === 'rebobinado' ? 'Rebobinado' : 'Preestirado'}
              </span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatNum(areaItem.motherCoilPallets)} tar. jumbo ({areaItem.motherCoilsNeeded}{' '}
                bob.) · {formatNum(areaItem.clientPallets)} tar. cliente
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Desglose rápido de centros por descripción y aviso de productos sin centro */}
      {(summary.coresByType.length > 0 || summary.corelessProductsCount > 0) && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">Centros de cartón a surtir</div>
          {summary.coresByType.map((group) => (
            <div key={group.coreDescription} className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-700 truncate">{group.coreDescription}</span>
              <span className="font-mono tabular-nums text-slate-900 shrink-0">
                {formatNum(group.netCoresToRequest)} pzas · {formatNum(group.palletsNeeded)} tar.
                (sobran {formatNum(group.surplusCoresForNextShift)})
              </span>
            </div>
          ))}

          {summary.corelessProductsCount > 0 && (
            <div className="text-slate-600 font-medium pt-1">
              {summary.corelessProductsCount}{' '}
              {summary.corelessProductsCount === 1
                ? 'partida no usa centros'
                : 'partidas no usan centros'}
            </div>
          )}
        </div>
      )}

      {/* Observaciones activas de Control de Calidad */}
      {metadata.qcObservations.trim() && (
        <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Control de Calidad: </span>
          <span>{metadata.qcObservations.trim()}</span>
        </div>
      )}

      {/* Acciones secundarias de formulario */}
      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClearOrder}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
        >
          <Eraser className="h-4 w-4" aria-hidden="true" />
          <span>Limpiar formulario</span>
        </button>

        <button
          type="button"
          onClick={onLoadExample}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800 min-h-[44px] px-2 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cargar orden de ejemplo</span>
        </button>
      </div>
    </section>
  );
}
