import { Calculator, Copy, Plus, Trash2 } from 'lucide-react';
import {
  COMMON_CORE_DESCRIPTIONS,
  COMMON_MOTHER_COIL_TYPES,
  computeRollWeightSpecs,
  estimateRebobinadoCoreWeightKg,
  getCorePresetPatch,
  getPrestretchPresetPatch,
  getProductLinePatch,
  getRecommendedPrestretchFactor,
  parseFilmMeasureCode,
} from '../data/defaults';
import {
  CORE_PRESETS,
  PRESTRETCH_PRESETS,
  QC_PALLET_PRESETS,
  STANDARD_PRESTRETCH_GAUGES,
  STANDARD_REBOBINADO_GAUGES,
  STANDARD_REBOBINADO_WIDTHS,
  STRETCH_PRODUCT_LINES,
  type CoreInnerDiameterIn,
  type CorePresetId,
  type JumboCalcMode,
  type ProductCalculationResult,
  type ProductItem,
  type ProductionArea,
  type QuantityUnit,
  type StretchProductLineId,
} from '../types/pallet';

interface ProductListEditorProps {
  products: ProductItem[];
  resultsById: Map<string, ProductCalculationResult>;
  onAddProduct: () => void;
  onUpdateProduct: (id: string, patch: Partial<ProductItem>) => void;
  onDuplicateProduct: (id: string) => void;
  onRemoveProduct: (id: string) => void;
}

const formatNum = (val: number, decimals = 0): string =>
  val.toLocaleString('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/**
 * Editor de partidas de Stretch Film siguiendo el orden real de la hoja de producción:
 * 1. Medida del stretch film (ej. 18-60-16030), área/calibre y pies por rollo (ej. 700 ft)
 * 2. Datos del centro de cartón (ej. 18.5" de 0.400 kg / 750 pzas por tarima)
 * 3. Especificaciones de peso del rollo (Neto, Bruto, Objetivo, Mínimo y Máximo)
 * 4. Tarima y rollos por tarima que ocupará el cliente (ej. 78 tarimas con 500 rollos en 1.20 × 1.20 m)
 * 5. Surtido de bobinas jumbo a máquina (18 rollos/tarima) y sobrante para el siguiente turno
 */
export function ProductListEditor({
  products,
  resultsById,
  onAddProduct,
  onUpdateProduct,
  onDuplicateProduct,
  onRemoveProduct,
}: ProductListEditorProps) {
  const parseNumeric = (raw: string): number => {
    if (raw === '') return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const parsePositiveMm = (raw: string, fallback: number): number => {
    if (raw === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 100 ? Math.round(parsed) : fallback;
  };

  /** Recalcula los 5 pesos teóricos (Neto, Bruto, Objetivo, Mín ±2%/±3%, Máx ±2%/±3%) */
  const applyTheoreticalWeightSpecs = (product: ProductItem, tolerancePercent = 3) => {
    const coreKg = product.usesCore ? product.coresPerReel * product.coreWeightKg : 0;
    const specs = computeRollWeightSpecs(
      product.widthInches,
      product.feetPerRoll,
      product.gauge,
      coreKg,
      tolerancePercent
    );
    onUpdateProduct(product.id, specs);
  };

  /** Sincroniza Bruto / Objetivo / Mín / Máx cuando cambia el centro de cartón */
  const buildCoreSyncedWeights = (
    product: ProductItem,
    nextUsesCore: boolean,
    nextCoreWeightKg: number,
    nextCoresPerReel = 1
  ): Partial<ProductItem> => {
    const coreKg = nextUsesCore ? nextCoresPerReel * nextCoreWeightKg : 0;
    const netKg =
      product.netWeightKg > 0
        ? product.netWeightKg
        : computeRollWeightSpecs(product.widthInches, product.feetPerRoll, product.gauge, 0)
            .netWeightKg;
    const grossKg = Number((netKg + coreKg).toFixed(3));
    return {
      netWeightKg: netKg,
      weightPerRollKg: grossKg,
      targetWeightKg: grossKg,
      minWeightKg: Number((grossKg * 0.97).toFixed(3)),
      maxWeightKg: Number((grossKg * 1.03).toFixed(3)),
    };
  };

  const handleMeasureCodeChange = (product: ProductItem, rawCode: string) => {
    const parsed = parseFilmMeasureCode(rawCode);
    const nextWidth = parsed.widthInches ?? product.widthInches;
    const nextGauge = parsed.gauge ?? product.gauge;
    const coreKg = product.usesCore ? product.coresPerReel * product.coreWeightKg : 0;

    const patch: Partial<ProductItem> = {
      filmMeasureCode: rawCode,
      widthInches: nextWidth,
      gauge: nextGauge,
    };

    if (product.productionArea === 'rebobinado' && (parsed.widthInches || parsed.gauge)) {
      patch.motherCoilType = `Bobina Jumbo Rebobinado ${nextWidth}" Cal. ${nextGauge}`;
    } else if (product.productionArea === 'preestirado' && parsed.gauge) {
      patch.jumboStretchFactor = getRecommendedPrestretchFactor(nextGauge, 60);
    }

    if (parsed.widthInches || parsed.gauge) {
      Object.assign(
        patch,
        computeRollWeightSpecs(nextWidth, product.feetPerRoll, nextGauge, coreKg, 3)
      );
    }

    onUpdateProduct(product.id, patch);
  };

  const handleAreaChange = (product: ProductItem, nextArea: ProductionArea) => {
    if (nextArea === product.productionArea) return;

    if (nextArea === 'preestirado') {
      const targetGauge = STANDARD_PRESTRETCH_GAUGES.includes(product.gauge as 20 | 25 | 30 | 60)
        ? product.gauge
        : 25;
      const presetId = product.prestretchPresetId === '20-25-60' ? '20-25-60' : '19-69-60';
      const patch = getPrestretchPresetPatch(presetId, targetGauge);
      const nextWidth = patch.widthInches ?? product.widthInches;
      const nextCoreKg = patch.coreWeightKg ?? product.coreWeightKg;
      onUpdateProduct(product.id, {
        ...patch,
        ...computeRollWeightSpecs(
          nextWidth,
          product.feetPerRoll,
          targetGauge,
          product.usesCore ? nextCoreKg : 0,
          3
        ),
      });
    } else {
      const nextWidth = STANDARD_REBOBINADO_WIDTHS.includes(product.widthInches as 18 | 19 | 20)
        ? product.widthInches
        : 18;
      const nextGauge = product.gauge >= 50 && product.gauge <= 130 ? product.gauge : 60;
      const coreId: CorePresetId = nextWidth >= 20 ? 'reb_20.4' : 'reb_18.5';
      const corePatch = product.usesCore
        ? getCorePresetPatch(coreId, product.coreWallThicknessMm || 4)
        : {};
      const nextCoreKg = product.usesCore
        ? (corePatch.coreWeightKg ?? product.coreWeightKg)
        : 0;
      onUpdateProduct(product.id, {
        productionArea: 'rebobinado',
        prestretchPresetId: 'custom',
        filmMeasureCode: `${nextWidth}-${nextGauge}-16030`,
        widthInches: nextWidth,
        gauge: nextGauge,
        jumboStretchFactor: 1,
        motherCoilType: `Bobina Jumbo Rebobinado ${nextWidth}" Cal. ${nextGauge}`,
        ...corePatch,
        ...computeRollWeightSpecs(nextWidth, product.feetPerRoll, nextGauge, nextCoreKg, 3),
      });
    }
  };

  return (
    <section aria-labelledby="products-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="products-heading" className="text-base sm:text-lg font-bold text-slate-900">
            Partidas de Stretch Film ({products.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Captura cada partida en secuencia: medida y pies, centro de cartón, pesos, tarima
            cliente y bobinas jumbo.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-amber-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Agregar partida</span>
        </button>
      </div>

      {products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No hay partidas capturadas en esta orden
          </p>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Agrega al menos una partida de stretch film para calcular bobinas jumbo, centros y
            tarimas.
          </p>
          <button
            type="button"
            onClick={onAddProduct}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Agregar primera partida</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {products.map((product, index) => {
            const calc = resultsById.get(product.id);
            const productLabel =
              product.filmMeasureCode.trim() ||
              product.codeOrName.trim() ||
              `Partida ${index + 1} (${product.widthInches}" Cal. ${product.gauge})`;
            const coilDatalistId = `mother-coil-${product.id}`;
            const coreDatalistId = `core-desc-${product.id}`;
            const areaCorePresets = CORE_PRESETS.filter(
              (c) => c.area === product.productionArea
            );
            const selectedCorePreset = CORE_PRESETS.find((c) => c.id === product.corePresetId);
            const selectedLineSpec = STRETCH_PRODUCT_LINES.find(
              (l) => l.id === product.productLineId
            );
            const quickWidths = selectedLineSpec?.quickWidthsIn ?? STANDARD_REBOBINADO_WIDTHS;
            const quickGauges = selectedLineSpec?.quickGauges ?? STANDARD_REBOBINADO_GAUGES;

            return (
              <article
                key={product.id}
                aria-label={`Partida ${index + 1}: ${productLabel}`}
                className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5"
              >
                {/* Encabezado de resumen rápido de la partida */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-900">Partida {index + 1}</span>
                      {product.filmMeasureCode.trim() && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-bold text-slate-900">
                            {product.filmMeasureCode.trim()}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {product.productionArea === 'rebobinado' ? 'Rebobinado' : 'Preestirado'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold text-amber-700">
                        Entrada máq.: {calc ? `${calc.motherCoilPallets} tar. jumbo` : '0 tar. jumbo'} (
                        {calc ? `${calc.netJumboCoilsToRequest} bob.` : '0 bob.'})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-800 font-semibold">
                        {product.usesCore
                          ? `${calc?.corePallets ?? 0} tar. centros (${formatNum(calc?.netCoresToRequest ?? 0)} pzas · Ø ${product.coreInnerDiameterInches ?? '2'}")`
                          : 'No usa centros'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        Salida cliente: {calc ? `${calc.clientPallets} tar.` : '0 tar.'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDuplicateProduct(product.id)}
                      aria-label={`Duplicar ${productLabel}`}
                      title="Duplicar partida"
                      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveProduct(product.id)}
                      aria-label={`Eliminar ${productLabel}`}
                      title="Eliminar partida"
                      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* PASO 2 (en orden global): Medida del stretch film y pies por rollo */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        1. Rollos para cliente — Producto terminado (Salida de máquina)
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Sub-rollo que fabrica la rebobinadora o preestiradora con medida y pies para entregar al cliente.
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label={`Área de fabricación para ${productLabel}`}
                      className="inline-grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100"
                    >
                      {(
                        [
                          { id: 'rebobinado', label: 'Rebobinado' },
                          { id: 'preestirado', label: 'Preestirado' },
                        ] as { id: ProductionArea; label: string }[]
                      ).map((areaOption) => (
                        <button
                          key={areaOption.id}
                          type="button"
                          onClick={() => handleAreaChange(product, areaOption.id)}
                          aria-pressed={product.productionArea === areaOption.id}
                          className={`rounded-md px-3 py-1.5 min-h-[34px] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            product.productionArea === areaOption.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {areaOption.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Línea de producto de catálogo Stretch Film */}
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-slate-700">
                      Línea de producto Stretch Film (catálogo de planta)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {STRETCH_PRODUCT_LINES.map((line) => {
                        const active = product.productLineId === line.id;
                        return (
                          <button
                            key={line.id}
                            type="button"
                            onClick={() =>
                              onUpdateProduct(product.id, getProductLinePatch(line.id))
                            }
                            aria-pressed={active}
                            className={`rounded-lg border px-2.5 py-1.5 min-h-[38px] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'border-amber-600 bg-amber-50 text-amber-800'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {line.name}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProduct(product.id, { productLineId: 'custom' as StretchProductLineId })
                        }
                        aria-pressed={!selectedLineSpec}
                        className={`rounded-lg border px-2.5 py-1.5 min-h-[38px] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          !selectedLineSpec
                            ? 'border-amber-600 bg-amber-50 text-amber-800'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Medida libre
                      </button>
                    </div>
                    {selectedLineSpec && (
                      <p className="text-[11px] font-mono text-slate-500">
                        {selectedLineSpec.summaryNote}
                      </p>
                    )}
                  </div>

                  {/* Medida clave (ej. 18-60-16030), pies por rollo (ej. 700) y descripción opcional */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-end">
                    <div className="sm:col-span-4">
                      <label
                        htmlFor={`prod-measure-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Medida (ej. 18-60-16030)
                      </label>
                      <input
                        id={`prod-measure-${product.id}`}
                        type="text"
                        value={product.filmMeasureCode}
                        onChange={(e) => handleMeasureCodeChange(product, e.target.value)}
                        placeholder="Ej. 18-60-16030"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`prod-feet-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Pies por rollo (ft)
                      </label>
                      <input
                        id={`prod-feet-${product.id}`}
                        type="number"
                        min={1}
                        step="50"
                        inputMode="numeric"
                        value={product.feetPerRoll === 0 ? '' : product.feetPerRoll}
                        onChange={(e) => {
                          const nextFeet = parseNumeric(e.target.value);
                          const coreKg = product.usesCore
                            ? product.coresPerReel * product.coreWeightKg
                            : 0;
                          onUpdateProduct(product.id, {
                            feetPerRoll: nextFeet,
                            ...computeRollWeightSpecs(
                              product.widthInches,
                              nextFeet,
                              product.gauge,
                              coreKg,
                              3
                            ),
                          });
                        }}
                        placeholder="700"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <label
                        htmlFor={`prod-name-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Descripción (opcional)
                      </label>
                      <input
                        id={`prod-name-${product.id}`}
                        type="text"
                        value={product.codeOrName}
                        onChange={(e) => onUpdateProduct(product.id, { codeOrName: e.target.value })}
                        placeholder={`Ej. Stretch Film ${product.filmMeasureCode || '18-60-16030'} · ${product.feetPerRoll} ft`}
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>
                  </div>

                  {/* Selección rápida de pulgadas y calibre según área */}
                  {product.productionArea === 'preestirado' ? (
                    <div className="space-y-3 pt-2">
                      <div>
                        <span className="block text-xs font-medium text-slate-700 mb-1.5">
                          Bobina madre de Preestirado (19-69-60 ó 20-25-60)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {PRESTRETCH_PRESETS.map((preset) => {
                            const active = product.prestretchPresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  const patch = getPrestretchPresetPatch(
                                    preset.id,
                                    product.gauge || 25
                                  );
                                  onUpdateProduct(product.id, {
                                    ...patch,
                                    ...computeRollWeightSpecs(
                                      patch.widthInches ?? product.widthInches,
                                      product.feetPerRoll,
                                      patch.gauge ?? product.gauge,
                                      product.usesCore ? (patch.coreWeightKg ?? 0) : 0,
                                      3
                                    ),
                                  });
                                }}
                                aria-pressed={active}
                                className={`text-left rounded-lg border px-3 py-2.5 min-h-[44px] text-xs transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-600 bg-amber-50 text-amber-900 font-semibold'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div className="font-mono font-bold">{preset.id}</div>
                                <div className="text-[11px] opacity-80">
                                  Da rollos de {preset.outputWidthInches}&quot; · Cal. 20, 25, 30
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor={`prod-width-custom-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1.5"
                          >
                            Ancho terminado (pulgadas)
                          </label>
                          <div className="flex items-center gap-2">
                            {[16, 17].map((w) => {
                              const active = product.widthInches === w;
                              return (
                                <button
                                  key={w}
                                  type="button"
                                  onClick={() =>
                                    onUpdateProduct(product.id, {
                                      widthInches: w,
                                      ...computeRollWeightSpecs(
                                        w,
                                        product.feetPerRoll,
                                        product.gauge,
                                        product.usesCore ? product.coreWeightKg : 0,
                                        3
                                      ),
                                    })
                                  }
                                  aria-pressed={active}
                                  className={`min-h-[40px] min-w-[56px] rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                                    active
                                      ? 'border-amber-600 bg-amber-50 text-amber-800'
                                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {w}&quot;
                                </button>
                              );
                            })}
                            <input
                              id={`prod-width-custom-${product.id}`}
                              aria-label={`Ancho terminado en pulgadas para ${productLabel}`}
                              type="number"
                              min={1}
                              step="0.5"
                              inputMode="decimal"
                              value={product.widthInches === 0 ? '' : product.widthInches}
                              onChange={(e) => {
                                const w = parseNumeric(e.target.value);
                                onUpdateProduct(product.id, { widthInches: w });
                              }}
                              className="w-20 min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <span className="block text-xs font-medium text-slate-700 mb-1.5">
                            Calibre terminado (20, 25, 30, 60)
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {STANDARD_PRESTRETCH_GAUGES.map((g) => {
                              const active = product.gauge === g;
                              return (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() =>
                                    onUpdateProduct(product.id, {
                                      gauge: g,
                                      jumboStretchFactor: getRecommendedPrestretchFactor(g, 60),
                                      ...computeRollWeightSpecs(
                                        product.widthInches,
                                        product.feetPerRoll,
                                        g,
                                        product.usesCore ? product.coreWeightKg : 0,
                                        3
                                      ),
                                    })
                                  }
                                  aria-pressed={active}
                                  className={`min-h-[40px] min-w-[46px] rounded-lg border px-2.5 py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                                    active
                                      ? 'border-amber-600 bg-amber-50 text-amber-800'
                                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {g}
                                </button>
                              );
                            })}
                            <input
                              id={`prod-gauge-custom-${product.id}`}
                              aria-label={`Calibre personalizado para ${productLabel}`}
                              type="number"
                              min={1}
                              step={1}
                              inputMode="numeric"
                              value={product.gauge === 0 ? '' : product.gauge}
                              onChange={(e) => {
                                const g = parseNumeric(e.target.value);
                                onUpdateProduct(product.id, {
                                  gauge: g,
                                  jumboStretchFactor:
                                    g > 0 ? getRecommendedPrestretchFactor(g, 60) : 1,
                                });
                              }}
                              className="w-20 min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div>
                        <span className="block text-xs font-medium text-slate-700 mb-1.5">
                          Ancho en pulgadas ({selectedLineSpec ? `${selectedLineSpec.widthMinIn}" a ${selectedLineSpec.widthMaxIn}"` : '18" a 20"'})
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {quickWidths.map((w) => {
                            const active = product.widthInches === w;
                            return (
                              <button
                                key={w}
                                type="button"
                                onClick={() =>
                                  onUpdateProduct(product.id, {
                                    widthInches: w,
                                    motherCoilType: `Bobina Jumbo Rebobinado ${w}" Cal. ${product.gauge}`,
                                    ...computeRollWeightSpecs(
                                      w,
                                      product.feetPerRoll,
                                      product.gauge,
                                      product.usesCore ? product.coreWeightKg : 0,
                                      selectedLineSpec ? 2 : 3
                                    ),
                                  })
                                }
                                aria-pressed={active}
                                className={`min-h-[40px] min-w-[48px] rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {w}&quot;
                              </button>
                            );
                          })}
                          <input
                            id={`prod-width-custom-${product.id}`}
                            aria-label={`Ancho personalizado en pulgadas para ${productLabel}`}
                            type="number"
                            min={1}
                            step="0.5"
                            inputMode="decimal"
                            value={product.widthInches === 0 ? '' : product.widthInches}
                            onChange={(e) =>
                              onUpdateProduct(product.id, {
                                widthInches: parseNumeric(e.target.value),
                              })
                            }
                            className="w-20 min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                          />
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-slate-700 mb-1.5">
                          Calibre ({selectedLineSpec ? `${selectedLineSpec.gaugeMin} a ${selectedLineSpec.gaugeMax}` : '50 hasta 130'})
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {quickGauges.map((g) => {
                            const active = product.gauge === g;
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() =>
                                  onUpdateProduct(product.id, {
                                    gauge: g,
                                    motherCoilType: `Bobina Jumbo Rebobinado ${product.widthInches}" Cal. ${g}`,
                                    ...computeRollWeightSpecs(
                                      product.widthInches,
                                      product.feetPerRoll,
                                      g,
                                      product.usesCore ? product.coreWeightKg : 0,
                                      selectedLineSpec ? 2 : 3
                                    ),
                                  })
                                }
                                aria-pressed={active}
                                className={`min-h-[40px] min-w-[40px] rounded-lg border px-2 py-1.5 text-xs font-mono font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {g}
                              </button>
                            );
                          })}
                          <input
                            id={`prod-gauge-custom-${product.id}`}
                            aria-label={`Calibre personalizado para ${productLabel}`}
                            type="number"
                            min={1}
                            step={1}
                            inputMode="numeric"
                            value={product.gauge === 0 ? '' : product.gauge}
                            onChange={(e) =>
                              onUpdateProduct(product.id, { gauge: parseNumeric(e.target.value) })
                            }
                            className="w-20 min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* PASO 2 (en partida): Datos del centro de cartón (ej. 18.5" de 0.400 kg) */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      2. Datos del centro de cartón (cargador de máquina)
                    </h3>
                    <label
                      htmlFor={`prod-uses-core-${product.id}`}
                      className="inline-flex items-center gap-2.5 min-h-[36px] cursor-pointer select-none"
                    >
                      <input
                        id={`prod-uses-core-${product.id}`}
                        type="checkbox"
                        checked={product.usesCore}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          if (!checked) {
                            onUpdateProduct(product.id, {
                              usesCore: false,
                              coreDescription: 'No usa centros (Coreless)',
                              coresPerReel: 0,
                              ...buildCoreSyncedWeights(product, false, 0, 0),
                            });
                          } else {
                            const fallbackPreset: CorePresetId =
                              product.productionArea === 'preestirado'
                                ? product.widthInches <= 16.5
                                  ? 'pre_17.5'
                                  : 'pre_18'
                                : product.widthInches >= 20
                                  ? 'reb_20.4'
                                  : 'reb_18.5';
                            const patch = getCorePresetPatch(
                              fallbackPreset,
                              product.coreWallThicknessMm || 4
                            );
                            onUpdateProduct(product.id, {
                              ...patch,
                              ...buildCoreSyncedWeights(
                                product,
                                true,
                                patch.coreWeightKg ?? product.coreWeightKg,
                                1
                              ),
                            });
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
                      />
                      <span className="text-xs font-semibold text-slate-800">
                        Lleva centro de cartón
                      </span>
                    </label>
                  </div>

                  {!product.usesCore ? (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-600">
                      Este rollo no usa centro de cartón (Coreless) · No se pedirán tarimas de
                      centros.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          {areaCorePresets.map((preset) => {
                            const active = product.corePresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  const patch = getCorePresetPatch(
                                    preset.id,
                                    product.coreWallThicknessMm || preset.defaultThicknessMm
                                  );
                                  onUpdateProduct(product.id, {
                                    ...patch,
                                    ...buildCoreSyncedWeights(
                                      product,
                                      true,
                                      patch.coreWeightKg ?? preset.defaultWeightKg,
                                      1
                                    ),
                                  });
                                }}
                                aria-pressed={active}
                                className={`rounded-lg border px-3 py-2 min-h-[40px] text-xs font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => onUpdateProduct(product.id, { corePresetId: 'custom' })}
                            aria-pressed={product.corePresetId === 'custom'}
                            className={`rounded-lg border px-3 py-2 min-h-[40px] text-xs font-semibold transition-colors cursor-pointer ${
                              product.corePresetId === 'custom'
                                ? 'border-amber-600 bg-amber-50 text-amber-800'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            Otro centro
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                            Ø interior (eje):
                          </span>
                          <div
                            role="group"
                            aria-label={`Diámetro interior de centro para ${productLabel}`}
                            className="inline-grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-100"
                          >
                            {(['1.5', '2', '3'] as CoreInnerDiameterIn[]).map((diam) => {
                              const active = (product.coreInnerDiameterInches ?? '2') === diam;
                              return (
                                <button
                                  key={diam}
                                  type="button"
                                  onClick={() =>
                                    onUpdateProduct(product.id, { coreInnerDiameterInches: diam })
                                  }
                                  aria-pressed={active}
                                  className={`rounded-md px-2.5 py-1.5 min-h-[34px] text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                    active
                                      ? 'bg-white text-slate-900 shadow-xs'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {diam}&quot;
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-5">
                          <label
                            htmlFor={`prod-core-desc-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1.5"
                          >
                            Descripción del centro
                          </label>
                          <input
                            id={`prod-core-desc-${product.id}`}
                            type="text"
                            list={coreDatalistId}
                            value={product.coreDescription}
                            onChange={(e) =>
                              onUpdateProduct(product.id, { coreDescription: e.target.value })
                            }
                            placeholder='Ej. Centro 18.5" de 0.400 kg (750/tarima)'
                            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900"
                          />
                          <datalist id={coreDatalistId}>
                            {COMMON_CORE_DESCRIPTIONS.map((descOption) => (
                              <option key={descOption} value={descOption} />
                            ))}
                          </datalist>
                        </div>

                        {selectedCorePreset?.supportsThicknessRange && (
                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`prod-core-mm-${product.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1.5"
                            >
                              Espesor (mm)
                            </label>
                            <input
                              id={`prod-core-mm-${product.id}`}
                              type="number"
                              min={3}
                              max={10}
                              step="0.5"
                              inputMode="decimal"
                              value={product.coreWallThicknessMm}
                              onChange={(e) => {
                                const mm = parseNumeric(e.target.value);
                                const clamped = Math.min(10, Math.max(3, mm || 3));
                                const weight =
                                  selectedCorePreset.id === 'reb_18.5' && clamped === 4
                                    ? 0.4
                                    : estimateRebobinadoCoreWeightKg(clamped);
                                onUpdateProduct(product.id, {
                                  coreWallThicknessMm: mm,
                                  coreWeightKg: weight,
                                  coreDescription: `Centro ${selectedCorePreset.lengthInches}" pared ${clamped} mm (${selectedCorePreset.coresPerPallet}/tarima)`,
                                  ...buildCoreSyncedWeights(product, true, weight, 1),
                                });
                              }}
                              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                            />
                          </div>
                        )}

                        <div
                          className={
                            selectedCorePreset?.supportsThicknessRange
                              ? 'sm:col-span-2'
                              : 'sm:col-span-3'
                          }
                        >
                          <label
                            htmlFor={`prod-core-weight-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1.5"
                          >
                            Peso ({Math.round(product.coreWeightKg * 1000)} g)
                          </label>
                          <input
                            id={`prod-core-weight-${product.id}`}
                            type="number"
                            min={0}
                            step="0.005"
                            inputMode="decimal"
                            value={product.coreWeightKg === 0 ? '' : product.coreWeightKg}
                            onChange={(e) => {
                              const nextCoreWeight = parseNumeric(e.target.value);
                              onUpdateProduct(product.id, {
                                coreWeightKg: nextCoreWeight,
                                ...buildCoreSyncedWeights(product, true, nextCoreWeight, 1),
                              });
                            }}
                            placeholder="0.400"
                            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                          />
                        </div>

                        <div
                          className={
                            selectedCorePreset?.supportsThicknessRange
                              ? 'sm:col-span-3 grid grid-cols-2 gap-2 items-end'
                              : 'sm:col-span-4 grid grid-cols-2 gap-2 items-end'
                          }
                        >
                          <div>
                            <label
                              htmlFor={`prod-cores-pallet-${product.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1.5"
                            >
                              Pzas/tar.
                            </label>
                            <input
                              id={`prod-cores-pallet-${product.id}`}
                              type="number"
                              min={1}
                              step={50}
                              inputMode="numeric"
                              value={
                                product.coresPerSupplyPallet === 0
                                  ? ''
                                  : product.coresPerSupplyPallet
                              }
                              onChange={(e) =>
                                onUpdateProduct(product.id, {
                                  coresPerSupplyPallet: Math.max(
                                    1,
                                    Math.round(parseNumeric(e.target.value))
                                  ),
                                })
                              }
                              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`prod-existing-cores-${product.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1.5"
                            >
                              En máq.
                            </label>
                            <input
                              id={`prod-existing-cores-${product.id}`}
                              type="number"
                              min={0}
                              step={1}
                              inputMode="numeric"
                              value={product.existingCoresOnMachine}
                              onChange={(e) =>
                                onUpdateProduct(product.id, {
                                  existingCoresOnMachine: Math.max(
                                    0,
                                    Math.floor(parseNumeric(e.target.value))
                                  ),
                                })
                              }
                              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* PASO 3 (en partida): Especificaciones de peso (Neto, Bruto, Objetivo, Mínimo y Máximo) */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      3. Especificaciones de peso del rollo cliente (kg)
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyTheoreticalWeightSpecs(product, 2)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Calculator className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                        <span>Teórico ±2% NOM-002</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTheoreticalWeightSpecs(product, 3)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>±3%</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
                    <div>
                      <label
                        htmlFor={`prod-net-weight-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Neto (kg)
                      </label>
                      <input
                        id={`prod-net-weight-${product.id}`}
                        type="number"
                        min={0}
                        step="0.001"
                        inputMode="decimal"
                        value={product.netWeightKg === 0 ? '' : product.netWeightKg}
                        onChange={(e) => {
                          const nextNet = parseNumeric(e.target.value);
                          const coreKg = product.usesCore
                            ? product.coresPerReel * product.coreWeightKg
                            : 0;
                          const nextGross = Number((nextNet + coreKg).toFixed(3));
                          onUpdateProduct(product.id, {
                            netWeightKg: nextNet,
                            weightPerRollKg: nextGross,
                            targetWeightKg: nextGross,
                            minWeightKg: Number((nextGross * 0.97).toFixed(3)),
                            maxWeightKg: Number((nextGross * 1.03).toFixed(3)),
                          });
                        }}
                        placeholder="1.372"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-weight-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Bruto (kg)
                      </label>
                      <input
                        id={`prod-weight-${product.id}`}
                        type="number"
                        min={0}
                        step="0.001"
                        inputMode="decimal"
                        value={product.weightPerRollKg === 0 ? '' : product.weightPerRollKg}
                        onChange={(e) =>
                          onUpdateProduct(product.id, {
                            weightPerRollKg: parseNumeric(e.target.value),
                          })
                        }
                        placeholder="1.772"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-target-weight-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Objetivo (kg)
                      </label>
                      <input
                        id={`prod-target-weight-${product.id}`}
                        type="number"
                        min={0}
                        step="0.001"
                        inputMode="decimal"
                        value={product.targetWeightKg === 0 ? '' : product.targetWeightKg}
                        onChange={(e) =>
                          onUpdateProduct(product.id, {
                            targetWeightKg: parseNumeric(e.target.value),
                          })
                        }
                        placeholder="1.772"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-min-weight-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Mínimo (kg)
                      </label>
                      <input
                        id={`prod-min-weight-${product.id}`}
                        type="number"
                        min={0}
                        step="0.001"
                        inputMode="decimal"
                        value={product.minWeightKg === 0 ? '' : product.minWeightKg}
                        onChange={(e) =>
                          onUpdateProduct(product.id, {
                            minWeightKg: parseNumeric(e.target.value),
                          })
                        }
                        placeholder="1.719"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-max-weight-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Máximo (kg)
                      </label>
                      <input
                        id={`prod-max-weight-${product.id}`}
                        type="number"
                        min={0}
                        step="0.001"
                        inputMode="decimal"
                        value={product.maxWeightKg === 0 ? '' : product.maxWeightKg}
                        onChange={(e) =>
                          onUpdateProduct(product.id, {
                            maxWeightKg: parseNumeric(e.target.value),
                          })
                        }
                        placeholder="1.825"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-diam-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Diám. ext. (mm)
                      </label>
                      <input
                        id={`prod-diam-${product.id}`}
                        type="number"
                        min={0}
                        step="5"
                        inputMode="numeric"
                        value={product.outerDiameterMm === 0 ? '' : product.outerDiameterMm}
                        onChange={(e) =>
                          onUpdateProduct(product.id, {
                            outerDiameterMm: parseNumeric(e.target.value),
                          })
                        }
                        placeholder="145"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>
                  </div>
                </div>

                {/* PASO 4 (en partida): Tarima y rollos por tarima que ocupará el cliente */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    4. Empaque y tarimas del producto terminado (Cliente)
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-5">
                      <span className="block text-xs font-medium text-slate-700 mb-1.5">
                        Cómo viene el pedido
                      </span>
                      <div
                        role="group"
                        aria-label={`Forma de pedido para ${productLabel}`}
                        className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 min-h-[44px]"
                      >
                        {(
                          [
                            { id: 'tarimas_cliente', label: 'Tarimas' },
                            { id: 'rollos', label: 'Rollos' },
                            { id: 'pies', label: 'Pies (ft)' },
                          ] as { id: QuantityUnit; label: string }[]
                        ).map((unit) => (
                          <button
                            key={unit.id}
                            type="button"
                            onClick={() => onUpdateProduct(product.id, { quantityUnit: unit.id })}
                            aria-pressed={product.quantityUnit === unit.id}
                            className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              product.quantityUnit === unit.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {unit.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="md:col-span-7 grid grid-cols-2 gap-3 items-end">
                      <div>
                        <label
                          htmlFor={`prod-qty-${product.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          {product.quantityUnit === 'tarimas_cliente'
                            ? 'Tarimas pedidas'
                            : product.quantityUnit === 'rollos'
                              ? 'Rollos pedidos'
                              : 'Pies totales (ft)'}
                        </label>
                        <input
                          id={`prod-qty-${product.id}`}
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          value={product.quantity === 0 ? '' : product.quantity}
                          onChange={(e) =>
                            onUpdateProduct(product.id, { quantity: parseNumeric(e.target.value) })
                          }
                          placeholder="78"
                          className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`prod-rpp-${product.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          Rollos / tarima
                        </label>
                        <input
                          id={`prod-rpp-${product.id}`}
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          value={
                            product.rollsPerClientPallet === 0 ? '' : product.rollsPerClientPallet
                          }
                          onChange={(e) =>
                            onUpdateProduct(product.id, {
                              rollsPerClientPallet: Math.max(
                                1,
                                Math.round(parseNumeric(e.target.value))
                              ),
                            })
                          }
                          placeholder="500"
                          className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Medida de tarima para este pedido del cliente (1.2x1.2, 1.1x1.1, etc.) */}
                  <div className="space-y-2.5">
                    <span className="block text-xs font-medium text-slate-700">
                      Tipo de tarima que ocupará el cliente
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {QC_PALLET_PRESETS.map((preset) => {
                        const active = product.qcPalletPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              onUpdateProduct(product.id, {
                                qcPalletPresetId: preset.id,
                                qcPalletLengthMm:
                                  preset.id === 'custom'
                                    ? product.qcPalletLengthMm
                                    : preset.lengthMm,
                                qcPalletWidthMm:
                                  preset.id === 'custom'
                                    ? product.qcPalletWidthMm
                                    : preset.widthMm,
                              })
                            }
                            aria-pressed={active}
                            className={`rounded-lg border px-3 py-2 min-h-[40px] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'border-amber-600 bg-amber-50 text-amber-800'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {product.qcPalletPresetId === 'custom' && (
                      <div className="grid grid-cols-2 gap-3 max-w-sm pt-1">
                        <div>
                          <label
                            htmlFor={`prod-pallet-len-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Largo tarima (mm)
                          </label>
                          <input
                            id={`prod-pallet-len-${product.id}`}
                            type="number"
                            min={400}
                            step={10}
                            inputMode="numeric"
                            value={product.qcPalletLengthMm}
                            onChange={(e) =>
                              onUpdateProduct(product.id, {
                                qcPalletLengthMm: parsePositiveMm(e.target.value, 1200),
                              })
                            }
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`prod-pallet-wid-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Ancho tarima (mm)
                          </label>
                          <input
                            id={`prod-pallet-wid-${product.id}`}
                            type="number"
                            min={400}
                            step={10}
                            inputMode="numeric"
                            value={product.qcPalletWidthMm}
                            onChange={(e) =>
                              onUpdateProduct(product.id, {
                                qcPalletWidthMm: parsePositiveMm(e.target.value, 1200),
                              })
                            }
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                          />
                        </div>
                      </div>
                    )}

                    {calc && calc.totalRolls > 0 && (
                      <div className="text-xs font-mono tabular-nums text-slate-700 pt-1">
                        Pedido total:{' '}
                        <strong className="text-slate-900">{formatNum(calc.totalRolls)} rollos</strong>{' '}
                        ·{' '}
                        <strong className="text-amber-700">
                          {formatNum(calc.clientPallets)} tarimas en {calc.palletDimLabel}
                        </strong>{' '}
                        ({formatNum(calc.totalRollWeightKg, 1)} kg brutos)
                      </div>
                    )}
                  </div>
                </div>

                {/* PASO 5 (en partida): Surtido de Bobinas Jumbo (18/tarima) y sobrante para turno siguiente */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        5. Bobinas jumbo — Materia prima que alimenta la máquina ({product.jumboCoilsPerPallet}/tarima)
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Rollo madre (núcleo 3&quot; · máx. Ø 500 mm en rebobinadora) que se desenrolla para producir los sub-rollos del cliente.
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label={`Método de cálculo de bobina jumbo para ${productLabel}`}
                      className="inline-grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-200/80 shrink-0"
                    >
                      {(
                        [
                          { id: 'pies_etiqueta', label: 'Pies de etiqueta' },
                          { id: 'peso_tarima', label: 'Peso tarima (plumón)' },
                        ] as { id: JumboCalcMode; label: string }[]
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => onUpdateProduct(product.id, { jumboCalcMode: mode.id })}
                          aria-pressed={product.jumboCalcMode === mode.id}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            product.jumboCalcMode === mode.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3">
                    <div className="sm:col-span-2 md:col-span-5">
                      <label
                        htmlFor={`prod-mother-coil-${product.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Tipo de bobina jumbo
                      </label>
                      <input
                        id={`prod-mother-coil-${product.id}`}
                        type="text"
                        list={coilDatalistId}
                        value={product.motherCoilType}
                        onChange={(e) =>
                          onUpdateProduct(product.id, { motherCoilType: e.target.value })
                        }
                        placeholder='Ej. Bobina Jumbo 18" Cal. 60'
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900"
                      />
                      <datalist id={coilDatalistId}>
                        {COMMON_MOTHER_COIL_TYPES.map((opt) => (
                          <option key={opt} value={opt} />
                        ))}
                      </datalist>
                    </div>

                    {product.jumboCalcMode === 'pies_etiqueta' ? (
                      <>
                        <div className="md:col-span-3">
                          <label
                            htmlFor={`prod-jumbo-feet-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Pies / bobina (etiqueta)
                          </label>
                          <input
                            id={`prod-jumbo-feet-${product.id}`}
                            type="number"
                            min={100}
                            step={500}
                            inputMode="numeric"
                            value={product.jumboFeetPerCoil === 0 ? '' : product.jumboFeetPerCoil}
                            onChange={(e) =>
                              onUpdateProduct(product.id, {
                                jumboFeetPerCoil: parseNumeric(e.target.value),
                              })
                            }
                            placeholder="15000"
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                          />
                        </div>

                        {product.productionArea === 'preestirado' && (
                          <div className="md:col-span-2">
                            <label
                              htmlFor={`prod-stretch-factor-${product.id}`}
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              Preestiro (×)
                            </label>
                            <input
                              id={`prod-stretch-factor-${product.id}`}
                              type="number"
                              min={0.5}
                              step="0.1"
                              inputMode="decimal"
                              value={
                                product.jumboStretchFactor === 0 ? '' : product.jumboStretchFactor
                              }
                              onChange={(e) =>
                                onUpdateProduct(product.id, {
                                  jumboStretchFactor: parseNumeric(e.target.value),
                                })
                              }
                              className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="md:col-span-3">
                          <label
                            htmlFor={`prod-pallet-weight-${product.id}`}
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            Peso tarima (kg)
                          </label>
                          <input
                            id={`prod-pallet-weight-${product.id}`}
                            type="number"
                            min={1}
                            step="1"
                            inputMode="decimal"
                            value={
                              product.jumboPalletWeightKg === 0 ? '' : product.jumboPalletWeightKg
                            }
                            onChange={(e) =>
                              onUpdateProduct(product.id, {
                                jumboPalletWeightKg: parseNumeric(e.target.value),
                              })
                            }
                            placeholder="530"
                            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                          />
                        </div>

                        <div className="md:col-span-2 flex items-end pb-2">
                          <label
                            htmlFor={`prod-pallet-tare-${product.id}`}
                            className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none"
                          >
                            <input
                              id={`prod-pallet-tare-${product.id}`}
                              type="checkbox"
                              checked={product.jumboPalletIncludesTare}
                              onChange={(e) =>
                                onUpdateProduct(product.id, {
                                  jumboPalletIncludesTare: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
                            />
                            <span>Incluye tara</span>
                          </label>
                        </div>
                      </>
                    )}

                    <div
                      className={
                        product.productionArea === 'preestirado' ||
                        product.jumboCalcMode === 'peso_tarima'
                          ? 'sm:col-span-2 md:col-span-12 grid grid-cols-2 gap-3'
                          : 'sm:col-span-2 md:col-span-4 grid grid-cols-2 gap-3'
                      }
                    >
                      <div>
                        <label
                          htmlFor={`prod-jumbo-per-pallet-${product.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Bob. / tarima
                        </label>
                        <input
                          id={`prod-jumbo-per-pallet-${product.id}`}
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          value={
                            product.jumboCoilsPerPallet === 0 ? '' : product.jumboCoilsPerPallet
                          }
                          onChange={(e) =>
                            onUpdateProduct(product.id, {
                              jumboCoilsPerPallet: Math.max(
                                1,
                                Math.round(parseNumeric(e.target.value))
                              ),
                            })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`prod-existing-jumbo-${product.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Ya en máquina (bob.)
                        </label>
                        <input
                          id={`prod-existing-jumbo-${product.id}`}
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          value={product.existingJumboCoilsOnMachine}
                          onChange={(e) =>
                            onUpdateProduct(product.id, {
                              existingJumboCoilsOnMachine: Math.max(
                                0,
                                Math.floor(parseNumeric(e.target.value))
                              ),
                            })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {calc && calc.totalRolls > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80 text-xs">
                      <span className="text-slate-700">
                        Rendimiento:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          1 bob. jumbo rinde {formatNum(calc.rollsPerJumboCoil, 1)} rollos cliente
                        </strong>{' '}
                        · Consumo:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {formatNum(calc.exactJumboCoilsNeeded, 2)} bob.
                        </strong>{' '}
                        (
                        {calc.jumboCalcMode === 'pies_etiqueta'
                          ? `${formatNum(calc.effectiveFinishedFeetPerJumbo)} ft/bob.`
                          : `${formatNum(calc.motherCoilWeightKg, 1)} kg/bob.`}
                        )
                      </span>
                      <span className="font-mono tabular-nums text-slate-800">
                        Pedir:{' '}
                        <strong className="text-amber-700">
                          {calc.motherCoilPallets} tarima(s) ({calc.netJumboCoilsToRequest} bob.)
                        </strong>{' '}
                        · Turno sig.:{' '}
                        <strong>{calc.surplusClosedJumboCoils} cerradas</strong>
                        {calc.jumboCalcMode === 'peso_tarima'
                          ? calc.surplusPartialJumboKg > 0 &&
                            ` + ${formatNum(calc.surplusPartialJumboKg, 1)} kg`
                          : calc.surplusPartialJumboFeet > 0 &&
                            ` + ${formatNum(calc.surplusPartialJumboFeet)} ft`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Nota particular de la partida */}
                <div>
                  <label
                    htmlFor={`prod-extra-${product.id}`}
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Nota de empaque o partida (opcional)
                  </label>
                  <input
                    id={`prod-extra-${product.id}`}
                    type="text"
                    value={product.extraSpec}
                    onChange={(e) => onUpdateProduct(product.id, { extraSpec: e.target.value })}
                    placeholder="Ej. 78 tarimas con 500 rollos en tarima de 1.20 × 1.20 m"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
