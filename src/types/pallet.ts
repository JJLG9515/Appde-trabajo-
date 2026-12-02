/**
 * Tipos principales de la aplicación de cálculo de tarimas para producción de Stretch Film.
 * Flujo de captura por orden:
 * 1. Datos de la orden y del cliente
 * 2. Medida de stretch film (ej. 18-60-16030) y pies por rollo (ej. 700 ft)
 * 3. Datos del centro de cartón (ej. 18.5" de 0.400 kg / 400 g)
 * 4. Especificaciones de peso (Neto, Bruto, Objetivo, Mínimo y Máximo)
 * 5. Tarima del cliente (ej. 78 tarimas con 500 rollos en tarima de 1.20 × 1.20 m)
 * 6. Surtido de bobinas jumbo a máquina (18/tarima) y sobrante para el siguiente turno
 */

export type QuantityUnit = 'rollos' | 'tarimas_cliente' | 'pies';

export type ProductionArea = 'rebobinado' | 'preestirado';

export type PackingMode = 'separado' | 'consolidado';

export type JumboCalcMode = 'pies_etiqueta' | 'peso_tarima';

export type LimitingFactor = 'cliente' | 'peso' | 'cantidad' | 'geometria' | 'sin_carga';

/**
 * Medidas de ancho en pulgadas para Rebobinado (18" a 20").
 */
export const STANDARD_REBOBINADO_WIDTHS = [18, 19, 20] as const;

/**
 * Calibres estándar en Rebobinado (50 hasta 130).
 */
export const STANDARD_REBOBINADO_GAUGES = [50, 60, 70, 80, 90, 100, 110, 120, 130] as const;

/**
 * Calibres estándar en Preestirado (20, 25, 30 y 60 base).
 */
export const STANDARD_PRESTRETCH_GAUGES = [20, 25, 30, 60] as const;

/**
 * Presets reales de bobinas madre para el área de Preestirado:
 * - 19-69-60 -> da rollos de 16" en calibres 20, 25, 30 (desde base 60)
 * - 20-25-60 -> da rollos de 17" en calibres 20, 25, 30 (desde base 60)
 */
export interface PrestretchPreset {
  id: '19-69-60' | '20-25-60';
  label: string;
  motherCoilLabel: string;
  outputWidthInches: number;
  baseGauge: number;
  recommendedCorePresetId: 'pre_17.5' | 'pre_18';
  defaultJumboFeetPerCoil: number;
  defaultMotherCoilWeightKg: number;
}

export const PRESTRETCH_PRESETS: PrestretchPreset[] = [
  {
    id: '19-69-60',
    label: '19-69-60 (da 16" · Cal. 20, 25, 30)',
    motherCoilLabel: 'Bobina Madre Preestirado 19-69-60 (Cal. 60)',
    outputWidthInches: 16,
    baseGauge: 60,
    recommendedCorePresetId: 'pre_17.5',
    defaultJumboFeetPerCoil: 15000,
    defaultMotherCoilWeightKg: 32,
  },
  {
    id: '20-25-60',
    label: '20-25-60 (da 17" · Cal. 20, 25, 30)',
    motherCoilLabel: 'Bobina Madre Preestirado 20-25-60 (Cal. 60)',
    outputWidthInches: 17,
    baseGauge: 60,
    recommendedCorePresetId: 'pre_18',
    defaultJumboFeetPerCoil: 15000,
    defaultMotherCoilWeightKg: 34,
  },
];

export type CoreInnerDiameterIn = '1.5' | '2' | '3';

export type CorePresetId = 'reb_18.5' | 'reb_20.4' | 'pre_18' | 'pre_17.5' | 'custom';

/**
 * Catálogo de centros de cartón de planta con sus cantidades reales por tarima y pesos.
 */
export interface CorePreset {
  id: Exclude<CorePresetId, 'custom'>;
  area: ProductionArea;
  label: string;
  lengthInches: number;
  coresPerPallet: number;
  defaultWeightKg: number;
  minWeightKg: number;
  maxWeightKg: number;
  supportsThicknessRange: boolean;
  defaultThicknessMm: number;
  descriptionTemplate: string;
}

export const CORE_PRESETS: CorePreset[] = [
  {
    id: 'reb_18.5',
    area: 'rebobinado',
    label: '18.5" Rebobinado (750 pzas/tarima)',
    lengthInches: 18.5,
    coresPerPallet: 750,
    defaultWeightKg: 0.4,
    minWeightKg: 0.27,
    maxWeightKg: 0.965,
    supportsThicknessRange: true,
    defaultThicknessMm: 4,
    descriptionTemplate: 'Centro cartón 18.5" (Rebobinado · 750/tarima)',
  },
  {
    id: 'reb_20.4',
    area: 'rebobinado',
    label: '20.4" Rebobinado (600 pzas/tarima)',
    lengthInches: 20.4,
    coresPerPallet: 600,
    defaultWeightKg: 0.45,
    minWeightKg: 0.27,
    maxWeightKg: 0.965,
    supportsThicknessRange: true,
    defaultThicknessMm: 5,
    descriptionTemplate: 'Centro cartón 20.4" (Rebobinado · 600/tarima)',
  },
  {
    id: 'pre_18',
    area: 'preestirado',
    label: '18" Preestirado (0.385 kg · 750 pzas/tarima)',
    lengthInches: 18,
    coresPerPallet: 750,
    defaultWeightKg: 0.385,
    minWeightKg: 0.385,
    maxWeightKg: 0.385,
    supportsThicknessRange: false,
    defaultThicknessMm: 4,
    descriptionTemplate: 'Centro cartón 18" Preestirado (0.385 kg · 750/tarima)',
  },
  {
    id: 'pre_17.5',
    area: 'preestirado',
    label: '17.5" Preestirado (0.375 kg · 750 pzas/tarima)',
    lengthInches: 17.5,
    coresPerPallet: 750,
    defaultWeightKg: 0.375,
    minWeightKg: 0.375,
    maxWeightKg: 0.375,
    supportsThicknessRange: false,
    defaultThicknessMm: 4,
    descriptionTemplate: 'Centro cartón 17.5" Preestirado (0.375 kg · 750/tarima)',
  },
];

/**
 * Catálogo de tipos de tarima que indica Control de Calidad.
 */
export interface QcPalletPreset {
  id: string;
  label: string;
  lengthMm: number;
  widthMm: number;
}

export const QC_PALLET_PRESETS: QcPalletPreset[] = [
  { id: '1.2x1.2', label: '1.20 m × 1.20 m', lengthMm: 1200, widthMm: 1200 },
  { id: '1.1x1.1', label: '1.10 m × 1.10 m', lengthMm: 1100, widthMm: 1100 },
  { id: '1.2x1.0', label: '1.20 m × 1.00 m (Estándar)', lengthMm: 1200, widthMm: 1000 },
  { id: '1.2x0.8', label: '1.20 m × 0.80 m (Europea)', lengthMm: 1200, widthMm: 800 },
  { id: 'custom', label: 'Otra medida personalizada', lengthMm: 1200, widthMm: 1200 },
];

export type StretchProductLineId =
  | 'stretch_premium'
  | 'automatico'
  | 'manual_preestirado'
  | 'manual_banding'
  | 'coreless'
  | 'manual_rigido'
  | 'custom';

export interface StretchProductLineSpec {
  id: Exclude<StretchProductLineId, 'custom'>;
  name: string;
  area: ProductionArea;
  widthMinIn: number;
  widthMaxIn: number;
  gaugeMin: number;
  gaugeMax: number;
  lengthMinFt: number;
  lengthMaxFt: number;
  netWeightMinKg: number;
  netWeightMaxKg: number;
  elongationRange: string;
  usesCore: boolean;
  defaultWidthIn: number;
  defaultGauge: number;
  defaultFeetPerRoll: number;
  quickWidthsIn: number[];
  quickGauges: number[];
  summaryNote: string;
}

/**
 * Catálogo oficial de líneas Stretch Film (NMX-E-002, NMX-E-003, NOM-002 ±2%).
 */
export const STRETCH_PRODUCT_LINES: StretchProductLineSpec[] = [
  {
    id: 'stretch_premium',
    name: 'Stretch Premium',
    area: 'rebobinado',
    widthMinIn: 19,
    widthMaxIn: 30,
    gaugeMin: 40,
    gaugeMax: 110,
    lengthMinFt: 1000,
    lengthMaxFt: 15000,
    netWeightMinKg: 10,
    netWeightMaxKg: 40,
    elongationRange: '270–280%',
    usesCore: true,
    defaultWidthIn: 20,
    defaultGauge: 60,
    defaultFeetPerRoll: 5000,
    quickWidthsIn: [19, 20, 24, 30],
    quickGauges: [40, 50, 60, 70, 80, 90, 100, 110],
    summaryNote: 'Máquina · 19"–30" · Cal. 40–110 · 1,000–15,000 ft · Elong. 270–280% · ±2% NOM-002',
  },
  {
    id: 'automatico',
    name: 'Automático',
    area: 'rebobinado',
    widthMinIn: 18,
    widthMaxIn: 30,
    gaugeMin: 50,
    gaugeMax: 110,
    lengthMinFt: 2000,
    lengthMaxFt: 15000,
    netWeightMinKg: 10,
    netWeightMaxKg: 49,
    elongationRange: '230–250%',
    usesCore: true,
    defaultWidthIn: 20,
    defaultGauge: 80,
    defaultFeetPerRoll: 5000,
    quickWidthsIn: [18, 19, 20, 30],
    quickGauges: [50, 60, 70, 80, 90, 100, 110],
    summaryNote: 'Máquina · 18"–30" · Cal. 50–110 · 2,000–15,000 ft · Elong. 230–250% · ±2% NOM-002',
  },
  {
    id: 'manual_preestirado',
    name: 'Manual Preestirado',
    area: 'preestirado',
    widthMinIn: 16,
    widthMaxIn: 17,
    gaugeMin: 20,
    gaugeMax: 120,
    lengthMinFt: 1000,
    lengthMaxFt: 25000,
    netWeightMinKg: 1,
    netWeightMaxKg: 40,
    elongationRange: '10–20%',
    usesCore: true,
    defaultWidthIn: 16,
    defaultGauge: 25,
    defaultFeetPerRoll: 2000,
    quickWidthsIn: [16, 17],
    quickGauges: [20, 25, 30, 40, 60],
    summaryNote: 'Preestirado · 16"–17" (de 19-69-60 / 20-25-60) · Cal. 20–120 · ±2% NOM-002',
  },
  {
    id: 'manual_banding',
    name: 'Manual Banding',
    area: 'rebobinado',
    widthMinIn: 3,
    widthMaxIn: 12,
    gaugeMin: 40,
    gaugeMax: 120,
    lengthMinFt: 700,
    lengthMaxFt: 25000,
    netWeightMinKg: 0.5,
    netWeightMaxKg: 40,
    elongationRange: '180–200%',
    usesCore: true,
    defaultWidthIn: 5,
    defaultGauge: 80,
    defaultFeetPerRoll: 1000,
    quickWidthsIn: [3, 5, 8, 12],
    quickGauges: [40, 60, 70, 80, 90, 120],
    summaryNote: 'Banding manual · 3"–12" · Cal. 40–120 · Elong. 180–200% · ±2% NOM-002',
  },
  {
    id: 'coreless',
    name: 'Coreless (Sin centro)',
    area: 'rebobinado',
    widthMinIn: 18,
    widthMaxIn: 20,
    gaugeMin: 60,
    gaugeMax: 80,
    lengthMinFt: 1000,
    lengthMaxFt: 2000,
    netWeightMinKg: 3,
    netWeightMaxKg: 10,
    elongationRange: '180–200%',
    usesCore: false,
    defaultWidthIn: 18,
    defaultGauge: 70,
    defaultFeetPerRoll: 1500,
    quickWidthsIn: [18, 19, 20],
    quickGauges: [60, 70, 80],
    summaryNote: 'Sin centro · 18"–20" · Cal. 60–80 · 1,000–2,000 ft · 3–10 kg · ±2% NOM-002',
  },
  {
    id: 'manual_rigido',
    name: 'Manual Rígido',
    area: 'rebobinado',
    widthMinIn: 17,
    widthMaxIn: 30,
    gaugeMin: 40,
    gaugeMax: 90,
    lengthMinFt: 1000,
    lengthMaxFt: 15000,
    netWeightMinKg: 1.5,
    netWeightMaxKg: 40,
    elongationRange: '160–260%',
    usesCore: true,
    defaultWidthIn: 18,
    defaultGauge: 60,
    defaultFeetPerRoll: 1000,
    quickWidthsIn: [17, 18, 19, 20],
    quickGauges: [40, 50, 60, 70, 80, 90],
    summaryNote: 'Manual alta retención · 17"–30" · Cal. 40–90 · 1,000–15,000 ft · ±2% NOM-002',
  },
];

/**
 * Datos generales de la orden de producción y del cliente (capturados al inicio).
 */
export interface OrderMetadata {
  orderNumber: string;
  clientName: string;
  orderDate: string;
  qcPalletPresetId: string;
  qcPalletLengthMm: number;
  qcPalletWidthMm: number;
  qcObservations: string;
}

/**
 * Representa una partida de rollos de stretch film dentro de la orden de producción.
 */
export interface ProductItem {
  id: string;
  /** Línea de catálogo Stretch Film (Stretch Premium, Automático, Manual Preestirado, Banding, Coreless, Rígido) */
  productLineId: StretchProductLineId;
  /** Medida / clave del stretch film en la orden, por ejemplo "18-60-16030" */
  filmMeasureCode: string;
  codeOrName: string;
  productionArea: ProductionArea;
  prestretchPresetId: '19-69-60' | '20-25-60' | 'custom';
  motherCoilType: string;
  widthInches: number;
  gauge: number;
  feetPerRoll: number;
  /** Datos del centro de cartón */
  usesCore: boolean;
  corePresetId: CorePresetId;
  coreInnerDiameterInches: CoreInnerDiameterIn;
  coreWallThicknessMm: number;
  coreDescription: string;
  coresPerReel: number;
  /** Peso del centro en kg (ej. 0.400 kg = 400 g) */
  coreWeightKg: number;
  coresPerSupplyPallet: number;
  existingCoresOnMachine: number;
  /** Especificaciones de peso por rollo (kg) */
  netWeightKg: number;
  /** Peso bruto por rollo (película neta + centro de cartón) */
  weightPerRollKg: number;
  targetWeightKg: number;
  minWeightKg: number;
  maxWeightKg: number;
  outerDiameterMm: number;
  /** Datos de pedido y tarima del cliente */
  quantityUnit: QuantityUnit;
  quantity: number;
  rollsPerClientPallet: number;
  qcPalletPresetId: string;
  qcPalletLengthMm: number;
  qcPalletWidthMm: number;
  /** Surtido de bobinas jumbo a máquina (18 por tarima) */
  jumboCalcMode: JumboCalcMode;
  jumboFeetPerCoil: number;
  jumboStretchFactor: number;
  jumboPalletWeightKg: number;
  jumboPalletIncludesTare: boolean;
  jumboCoilsPerPallet: number;
  motherCoilWeightKg: number;
  existingJumboCoilsOnMachine: number;
  extraSpec: string;
}

/**
 * Parámetros configurables de planta para tarimas de bobinas jumbo, rollos y centros.
 */
export interface PalletConfig {
  maxReelPalletWeightKg: number;
  /** Estándar de planta: 18 bobinas jumbo por tarima */
  maxMotherCoilsPerPallet: number;
  /** Si es true, limita tarimas cliente al tope global maxReelsPerPallet además de lo que pide el cliente */
  enforceMaxReelsPerPallet: boolean;
  maxReelsPerPallet: number;
  maxCorePalletWeightKg: number;
  /** Tope de referencia por defecto para centros personalizados (750 pzas estándar) */
  maxCoresPerPallet: number;
  packingMode: PackingMode;
  palletTareWeightKg: number;
  includePalletTareInMaxWeight: boolean;
  maxPalletHeightMm: number;
  palletBaseHeightMm: number;
  considerGeometryFit: boolean;
  safetyMarginPercent: number;
}

export interface ProductCalculationResult {
  productId: string;
  productLineLabel: string;
  filmMeasureCode: string;
  codeOrName: string;
  productionArea: ProductionArea;
  motherCoilType: string;
  jumboCalcMode: JumboCalcMode;
  jumboFeetPerCoil: number;
  jumboStretchFactor: number;
  effectiveFinishedFeetPerJumbo: number;
  motherCoilWeightKg: number;
  jumboCoilsPerPallet: number;
  widthInches: number;
  gauge: number;
  feetPerRoll: number;
  netWeightKg: number;
  weightPerRollKg: number;
  targetWeightKg: number;
  minWeightKg: number;
  maxWeightKg: number;
  quantityUnit: QuantityUnit;
  requestedQuantity: number;
  totalRolls: number;
  totalFeet: number;
  totalRollWeightKg: number;
  totalNetFilmWeightKg: number;
  rollsPerClientPallet: number;
  palletDimLabel: string;
  clientPallets: number;
  clientLimitingFactor: LimitingFactor;
  /** Rendimiento: cuántos rollos para cliente rinde 1 bobina jumbo en máquina */
  rollsPerJumboCoil: number;
  exactJumboCoilsNeeded: number;
  motherCoilsNeeded: number;
  netJumboCoilsToRequest: number;
  motherCoilPallets: number;
  surplusClosedJumboCoils: number;
  surplusPartialJumboFeet: number;
  surplusPartialJumboKg: number;
  geometricMaxRollsPerPallet: number | null;
  usesCore: boolean;
  corePresetId: CorePresetId;
  coreInnerDiameterInches: CoreInnerDiameterIn;
  coreDescription: string;
  coresPerSupplyPallet: number;
  totalCores: number;
  netCoresToRequest: number;
  totalCoreWeightKg: number;
  corePallets: number;
  surplusCoresForNextShift: number;
  coreLimitingFactor: LimitingFactor;
  extraSpec: string;
}

export interface CoreTypeSummary {
  coreDescription: string;
  coresPerSupplyPallet: number;
  totalCores: number;
  netCoresToRequest: number;
  totalWeightKg: number;
  palletsNeeded: number;
  surplusCoresForNextShift: number;
}

export interface AreaSummary {
  area: ProductionArea;
  itemsCount: number;
  totalRolls: number;
  totalWeightKg: number;
  clientPallets: number;
  motherCoilsNeeded: number;
  motherCoilPallets: number;
}

export interface OrderCalculationSummary {
  products: ProductCalculationResult[];
  packingMode: PackingMode;
  totalRolls: number;
  totalRollWeightKg: number;
  totalClientPallets: number;
  totalExactMotherCoils: number;
  totalMotherCoils: number;
  totalNetMotherCoilsToRequest: number;
  totalMotherCoilPallets: number;
  totalSurplusClosedJumboCoils: number;
  totalCores: number;
  totalNetCoresToRequest: number;
  totalCoreWeightKg: number;
  totalCorePallets: number;
  totalSurplusCoresForNextShift: number;
  totalSupplyPallets: number;
  totalCombinedPallets: number;
  totalGrossWeightKg: number;
  coresByType: CoreTypeSummary[];
  areaBreakdown: AreaSummary[];
  corelessProductsCount: number;
  effectiveMaxReelLoadKg: number;
  effectiveMaxCoreLoadKg: number;
}

export interface SavedOrder {
  id: string;
  savedAt: string;
  metadata: OrderMetadata;
  products: ProductItem[];
  configSnapshot: PalletConfig;
  summarySnapshot: OrderCalculationSummary;
}
