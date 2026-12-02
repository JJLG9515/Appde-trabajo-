import { RotateCcw } from 'lucide-react';
import { DEFAULT_PALLET_CONFIG } from '../data/defaults';
import { CORE_PRESETS, type OrderMetadata, type PackingMode, type PalletConfig } from '../types/pallet';

interface ParametersPanelProps {
  config: PalletConfig;
  metadata: OrderMetadata;
  onChange: (updated: PalletConfig) => void;
  onResetDefaults: () => void;
}

/**
 * Panel de parámetros configurables de planta para Stretch Film:
 * - Estándar de 18 bobinas jumbo por tarima de materia prima
 * - Estándar de tarimas de centros (750 pzas p/ 18.5", 18", 17.5" y 600 pzas p/ 20.4")
 * - Topes de tarimas de producto terminado y validación geométrica sobre la tarima CC
 */
export function ParametersPanel({
  config,
  metadata,
  onChange,
  onResetDefaults,
}: ParametersPanelProps) {
  const updateField = <K extends keyof PalletConfig>(field: K, value: PalletConfig[K]) => {
    onChange({ ...config, [field]: value });
  };

  const parsePositive = (raw: string, fallback = 0): number => {
    if (raw === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };

  return (
    <section aria-labelledby="params-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="params-heading" className="text-lg sm:text-xl font-bold text-slate-900">
            Parámetros configurables de planta
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Ajusta los topes de tarimas para bobinas jumbo (18/tarima), rollos terminados y centros
            de cartón.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 min-h-[44px] text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Restaurar valores base</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bloque 1: Límites de tarimas de bobinas jumbo y rollos */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Tarimas de bobinas jumbo y rollos
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Estándar de materia prima: 18 bobinas jumbo por tarima. Topes de tarima cliente en
              peso y cantidad.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="param-max-mother-coils"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Bobinas jumbo / tarima
              </label>
              <input
                id="param-max-mother-coils"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={config.maxMotherCoilsPerPallet}
                onChange={(e) =>
                  updateField(
                    'maxMotherCoilsPerPallet',
                    Math.max(
                      1,
                      Math.round(
                        parsePositive(
                          e.target.value,
                          DEFAULT_PALLET_CONFIG.maxMotherCoilsPerPallet
                        )
                      )
                    )
                  )
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="param-max-reel-weight"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Peso máx. tar. cliente (kg)
              </label>
              <input
                id="param-max-reel-weight"
                type="number"
                min={1}
                step="any"
                inputMode="decimal"
                value={config.maxReelPalletWeightKg}
                onChange={(e) =>
                  updateField(
                    'maxReelPalletWeightKg',
                    Math.max(
                      1,
                      parsePositive(e.target.value, DEFAULT_PALLET_CONFIG.maxReelPalletWeightKg)
                    )
                  )
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="param-max-reels"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Tope rollos / tar. cliente
              </label>
              <input
                id="param-max-reels"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                disabled={!config.enforceMaxReelsPerPallet}
                value={config.maxReelsPerPallet}
                onChange={(e) =>
                  updateField(
                    'maxReelsPerPallet',
                    Math.max(
                      1,
                      Math.round(
                        parsePositive(e.target.value, DEFAULT_PALLET_CONFIG.maxReelsPerPallet)
                      )
                    )
                  )
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>
          </div>

          <label
            htmlFor="param-enforce-max-reels"
            className="inline-flex items-center gap-2.5 min-h-[36px] cursor-pointer select-none"
          >
            <input
              id="param-enforce-max-reels"
              type="checkbox"
              checked={config.enforceMaxReelsPerPallet}
              onChange={(e) => updateField('enforceMaxReelsPerPallet', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
            />
            <span className="text-xs text-slate-700">
              Aplicar tope global de rollos/tarima además del indicado por el cliente
            </span>
          </label>
        </div>

        {/* Bloque 2: Límites de tarimas de centros */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">Tarimas de centros de cartón</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cada medida de centro respeta su tarima de origen (750 o 600 piezas) y este peso
              máximo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="param-max-core-weight"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Peso máximo por tarima (kg)
              </label>
              <input
                id="param-max-core-weight"
                type="number"
                min={1}
                step="any"
                inputMode="decimal"
                value={config.maxCorePalletWeightKg}
                onChange={(e) =>
                  updateField(
                    'maxCorePalletWeightKg',
                    Math.max(
                      1,
                      parsePositive(e.target.value, DEFAULT_PALLET_CONFIG.maxCorePalletWeightKg)
                    )
                  )
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="param-max-cores"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Centros por defecto (otro centro)
              </label>
              <input
                id="param-max-cores"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={config.maxCoresPerPallet}
                onChange={(e) =>
                  updateField(
                    'maxCoresPerPallet',
                    Math.max(
                      1,
                      Math.round(
                        parsePositive(e.target.value, DEFAULT_PALLET_CONFIG.maxCoresPerPallet)
                      )
                    )
                  )
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800">Tarimas estándar registradas:</div>
            {CORE_PRESETS.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2">
                <span>{c.label}</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {c.supportsThicknessRange
                    ? '0.270–0.965 kg (3–10 mm)'
                    : `${c.defaultWeightKg.toFixed(3)} kg`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bloque 3: Reglas de acomodo en planta */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Reglas de acomodo y tara</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tarima activa de Control de Calidad:{' '}
            <span className="font-mono font-semibold text-slate-800">
              {(metadata.qcPalletLengthMm / 1000).toFixed(2)} m ×{' '}
              {(metadata.qcPalletWidthMm / 1000).toFixed(2)} m
            </span>
          </p>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-2">
            Regla de agrupación entre partidas
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  value: 'separado',
                  title: 'Tarimas separadas por partida',
                  desc: 'Cada partida solicita sus propias tarimas de bobinas jumbo, centros y producto terminado (Math.ceil individual).',
                },
                {
                  value: 'consolidado',
                  title: 'Consolidado (agrupar mismo centro/lote)',
                  desc: 'Consolida tarimas de centros iguales y tarimas de bobinas jumbo compatibles entre partidas.',
                },
              ] as { value: PackingMode; title: string; desc: string }[]
            ).map((option) => {
              const active = config.packingMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => updateField('packingMode', option.value)}
                  aria-pressed={active}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-600 bg-amber-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">{option.title}</div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{option.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label
              htmlFor="param-tare-weight"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Peso de tarima vacía / tara (kg)
            </label>
            <input
              id="param-tare-weight"
              type="number"
              min={0}
              step="0.5"
              inputMode="decimal"
              value={config.palletTareWeightKg}
              onChange={(e) => updateField('palletTareWeightKg', parsePositive(e.target.value, 0))}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="param-safety-margin"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Margen de seguridad (%)
            </label>
            <input
              id="param-safety-margin"
              type="number"
              min={0}
              max={50}
              step={1}
              inputMode="numeric"
              value={config.safetyMarginPercent}
              onChange={(e) =>
                updateField(
                  'safetyMarginPercent',
                  Math.min(50, Math.max(0, parsePositive(e.target.value, 0)))
                )
              }
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div className="flex items-end">
            <label
              htmlFor="param-include-tare"
              className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer select-none"
            >
              <input
                id="param-include-tare"
                type="checkbox"
                checked={config.includePalletTareInMaxWeight}
                onChange={(e) => updateField('includePalletTareInMaxWeight', e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-800">
                Descontar tara del peso máximo
              </span>
            </label>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-4">
          <label
            htmlFor="param-geometry-fit"
            className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer select-none"
          >
            <input
              id="param-geometry-fit"
              type="checkbox"
              checked={config.considerGeometryFit}
              onChange={(e) => updateField('considerGeometryFit', e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
            />
            <span className="text-sm font-semibold text-slate-900">
              Validar cupo físico sobre tarima CC ({(metadata.qcPalletLengthMm / 1000).toFixed(2)}{' '}
              × {(metadata.qcPalletWidthMm / 1000).toFixed(2)} m) según diámetro y ancho en pulgadas
            </span>
          </label>

          {config.considerGeometryFit && (
            <div className="grid grid-cols-2 gap-4 max-w-md">
              <div>
                <label
                  htmlFor="param-max-height"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Altura máxima estiba (mm)
                </label>
                <input
                  id="param-max-height"
                  type="number"
                  min={200}
                  step={10}
                  inputMode="numeric"
                  value={config.maxPalletHeightMm}
                  onChange={(e) =>
                    updateField(
                      'maxPalletHeightMm',
                      Math.max(200, parsePositive(e.target.value, 1650))
                    )
                  }
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="param-base-height"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Altura base tarima (mm)
                </label>
                <input
                  id="param-base-height"
                  type="number"
                  min={0}
                  step={5}
                  inputMode="numeric"
                  value={config.palletBaseHeightMm}
                  onChange={(e) =>
                    updateField('palletBaseHeightMm', parsePositive(e.target.value, 150))
                  }
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
