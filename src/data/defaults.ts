import {
  CORE_PRESETS,
  PRESTRETCH_PRESETS,
  STRETCH_PRODUCT_LINES,
  type CorePresetId,
  type OrderMetadata,
  type PalletConfig,
  type ProductItem,
  type StretchProductLineId,
} from '../types/pallet';

/**
 * Configuración base de planta.
 * Puedes modificar estos valores para cambiar los límites predeterminados de toda la app.
 */
export const DEFAULT_PALLET_CONFIG: PalletConfig = {
  maxReelPalletWeightKg: 1000,
  // Cada tarima de bobinas jumbo de materia prima trae 18 bobinas
  maxMotherCoilsPerPallet: 18,
  // Por defecto se respetan los rollos/tarima indicados en la orden (ej. 500 rollos/tarima)
  enforceMaxReelsPerPallet: false,
  maxReelsPerPallet: 600,
  maxCorePalletWeightKg: 750,
  // Tarima estándar de centros: 750 pzas (18.5", 18" y 17.5") o 600 pzas (20.4")
  maxCoresPerPallet: 750,
  packingMode: 'separado',
  palletTareWeightKg: 22,
  includePalletTareInMaxWeight: false,
  maxPalletHeightMm: 1650,
  palletBaseHeightMm: 150,
  considerGeometryFit: false,
  safetyMarginPercent: 0,
};

export const COMMON_MOTHER_COIL_TYPES: string[] = [
  'Bobina Jumbo Rebobinado 18" Cal. 60',
  'Bobina Jumbo Rebobinado 18" Cal. 80',
  'Bobina Jumbo Rebobinado 19" Cal. 70',
  'Bobina Jumbo Rebobinado 20" Cal. 80',
  'Bobina Jumbo Rebobinado 20" Cal. 120',
  'Bobina Madre Preestirado 19-69-60 (da 16" Cal. 20/25/30)',
  'Bobina Madre Preestirado 20-25-60 (da 17" Cal. 20/25/30)',
];

export const COMMON_CORE_DESCRIPTIONS: string[] = [
  'Centro cartón 18.5" de 0.400 kg (750/tarima)',
  'Centro cartón 20.4" (Rebobinado · 600/tarima)',
  'Centro cartón 18" Preestirado (0.385 kg · 750/tarima)',
  'Centro cartón 17.5" Preestirado (0.375 kg · 750/tarima)',
];

/**
 * Estima el peso unitario (kg) de un centro de cartón de Rebobinado (18.5" o 20.4")
 * según el espesor de pared en mm: desde 0.270 kg (3 mm) hasta 0.965 kg (10 mm).
 */
export function estimateRebobinadoCoreWeightKg(thicknessMm: number): number {
  const clamped = Math.min(10, Math.max(3, thicknessMm));
  const ratio = (clamped - 3) / (10 - 3);
  return Number((0.27 + ratio * (0.965 - 0.27)).toFixed(3));
}

/**
 * Estima el peso neto de película (kg) de un rollo de stretch film según pulgadas, pies y calibre.
 * Fórmula estándar de planta: libras = (ancho_pulg × pies × calibre) / 250,000 -> × 0.453592 kg.
 */
export function estimateStretchRollNetWeightKg(
  widthInches: number,
  feetPerRoll: number,
  gauge: number
): number {
  if (widthInches <= 0 || feetPerRoll <= 0 || gauge <= 0) return 0;
  const pounds = (widthInches * feetPerRoll * gauge) / 250000;
  return Number((pounds * 0.453592).toFixed(3));
}

/**
 * Calcula pesos Neto, Bruto, Objetivo, Mínimo y Máximo (±3%) para un rollo.
 */
export function computeRollWeightSpecs(
  widthInches: number,
  feetPerRoll: number,
  gauge: number,
  totalCoreWeightKg: number,
  tolerancePercent = 3
): {
  netWeightKg: number;
  weightPerRollKg: number;
  targetWeightKg: number;
  minWeightKg: number;
  maxWeightKg: number;
} {
  const netWeightKg = estimateStretchRollNetWeightKg(widthInches, feetPerRoll, gauge);
  const weightPerRollKg = Number((netWeightKg + Math.max(0, totalCoreWeightKg)).toFixed(3));
  const targetWeightKg = weightPerRollKg;
  const tol = Math.max(0, tolerancePercent) / 100;
  const minWeightKg = Number((targetWeightKg * (1 - tol)).toFixed(3));
  const maxWeightKg = Number((targetWeightKg * (1 + tol)).toFixed(3));
  return {
    netWeightKg,
    weightPerRollKg,
    targetWeightKg,
    minWeightKg,
    maxWeightKg,
  };
}

/**
 * Extrae ancho y calibre cuando se escribe una medida estándar tipo "18-60-16030" o "20-80-5000".
 */
export function parseFilmMeasureCode(rawCode: string): {
  widthInches?: number;
  gauge?: number;
} {
  const parts = rawCode
    .trim()
    .split(/[-/\sx×]+/)
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (parts.length < 2) return {};
  const [first, second] = parts;
  const result: { widthInches?: number; gauge?: number } = {};
  if (first >= 5 && first <= 40) result.widthInches = first;
  if (second >= 10 && second <= 250) result.gauge = second;
  return result;
}

/**
 * Calcula el factor de preestiro teórico a partir de una bobina base calibre 60
 * hacia calibres finales 20, 25, 30 o 60.
 */
export function getRecommendedPrestretchFactor(finalGauge: number, baseGauge = 60): number {
  if (finalGauge <= 0 || baseGauge <= 0) return 1;
  if (finalGauge >= baseGauge) return 1;
  return Number((baseGauge / finalGauge).toFixed(2));
}

/**
 * Devuelve los campos actualizados al elegir un preset de centro de cartón.
 */
export function getCorePresetPatch(
  presetId: CorePresetId,
  thicknessMm = 4
): Partial<ProductItem> {
  if (presetId === 'custom') {
    return { corePresetId: 'custom' };
  }
  const preset = CORE_PRESETS.find((c) => c.id === presetId);
  if (!preset) return {};

  const safeThickness = Math.min(10, Math.max(3, thicknessMm));
  const weightKg = preset.supportsThicknessRange
    ? preset.id === 'reb_18.5' && safeThickness === 4
      ? 0.4
      : estimateRebobinadoCoreWeightKg(safeThickness)
    : preset.defaultWeightKg;

  const desc = preset.supportsThicknessRange
    ? `Centro ${preset.lengthInches}" pared ${safeThickness} mm (${preset.coresPerPallet}/tarima)`
    : preset.descriptionTemplate;

  return {
    usesCore: true,
    corePresetId: preset.id,
    coreInnerDiameterInches: preset.area === 'preestirado' ? '1.5' : '2',
    coreWallThicknessMm: safeThickness,
    coreWeightKg: weightKg,
    coresPerSupplyPallet: preset.coresPerPallet,
    coresPerReel: 1,
    coreDescription: desc,
  };
}

/**
 * Devuelve los campos actualizados al elegir un preset de bobina madre de Preestirado
 * ('19-69-60' o '20-25-60').
 */
export function getPrestretchPresetPatch(
  presetId: '19-69-60' | '20-25-60',
  targetGauge = 25
): Partial<ProductItem> {
  const preset = PRESTRETCH_PRESETS.find((p) => p.id === presetId);
  if (!preset) return {};

  const safeGauge = targetGauge > 0 ? targetGauge : 25;
  const stretchFactor = getRecommendedPrestretchFactor(safeGauge, preset.baseGauge);
  const corePatch = getCorePresetPatch(preset.recommendedCorePresetId);

  return {
    productionArea: 'preestirado',
    prestretchPresetId: preset.id,
    filmMeasureCode: `${preset.outputWidthInches}-${safeGauge}-2000`,
    motherCoilType: preset.motherCoilLabel,
    widthInches: preset.outputWidthInches,
    gauge: safeGauge,
    jumboFeetPerCoil: preset.defaultJumboFeetPerCoil,
    jumboStretchFactor: stretchFactor,
    motherCoilWeightKg: preset.defaultMotherCoilWeightKg,
    jumboPalletWeightKg: preset.defaultMotherCoilWeightKg * 18,
    ...corePatch,
  };
}

/**
 * Aplica los parámetros técnicos de una línea de Stretch Film (NMX-E-002 / NMX-E-003 / NOM-002):
 * - Stretch Premium, Automático, Manual Preestirado, Manual Banding, Coreless (sin centro), Manual Rígido.
 */
export function getProductLinePatch(lineId: StretchProductLineId): Partial<ProductItem> {
  if (lineId === 'custom') {
    return { productLineId: 'custom' };
  }

  const line = STRETCH_PRODUCT_LINES.find((l) => l.id === lineId);
  if (!line) return {};

  if (line.id === 'manual_preestirado') {
    const prePatch = getPrestretchPresetPatch('19-69-60', line.defaultGauge);
    const weights = computeRollWeightSpecs(
      line.defaultWidthIn,
      line.defaultFeetPerRoll,
      line.defaultGauge,
      prePatch.coreWeightKg ?? 0.375,
      2
    );
    return {
      productLineId: line.id,
      ...prePatch,
      feetPerRoll: line.defaultFeetPerRoll,
      codeOrName: `${line.name} ${line.defaultWidthIn}" × ${line.defaultFeetPerRoll} ft · Cal. ${line.defaultGauge}`,
      ...weights,
    };
  }

  if (!line.usesCore) {
    const weights = computeRollWeightSpecs(
      line.defaultWidthIn,
      line.defaultFeetPerRoll,
      line.defaultGauge,
      0,
      2
    );
    return {
      productLineId: line.id,
      productionArea: 'rebobinado',
      prestretchPresetId: 'custom',
      widthInches: line.defaultWidthIn,
      gauge: line.defaultGauge,
      feetPerRoll: line.defaultFeetPerRoll,
      filmMeasureCode: `${line.defaultWidthIn}-${line.defaultGauge}-${line.defaultFeetPerRoll}`,
      codeOrName: `${line.name} ${line.defaultWidthIn}" × ${line.defaultFeetPerRoll} ft · Cal. ${line.defaultGauge}`,
      motherCoilType: `Bobina Jumbo Rebobinado ${line.defaultWidthIn}" Cal. ${line.defaultGauge}`,
      jumboStretchFactor: 1,
      usesCore: false,
      corePresetId: 'custom',
      coreInnerDiameterInches: '2',
      coreDescription: 'No usa centros (Coreless)',
      coresPerReel: 0,
      coreWeightKg: 0,
      ...weights,
    };
  }

  const isBanding = line.id === 'manual_banding';
  const isMachineLine = line.id === 'stretch_premium' || line.id === 'automatico';
  const corePatch: Partial<ProductItem> = isBanding
    ? {
        usesCore: true,
        corePresetId: 'custom',
        coreInnerDiameterInches: '2',
        coreWallThicknessMm: 3,
        coreWeightKg: 0.14,
        coresPerSupplyPallet: 1200,
        coresPerReel: 1,
        coreDescription: 'Centro cartón Banding (3"–12" · 1,200/tarima)',
      }
    : {
        ...getCorePresetPatch(line.defaultWidthIn >= 20 ? 'reb_20.4' : 'reb_18.5', 4),
        coreInnerDiameterInches: isMachineLine ? '3' : '2',
      };

  const coreKg = corePatch.coreWeightKg ?? 0.4;
  const weights = computeRollWeightSpecs(
    line.defaultWidthIn,
    line.defaultFeetPerRoll,
    line.defaultGauge,
    coreKg,
    2
  );

  return {
    productLineId: line.id,
    productionArea: 'rebobinado',
    prestretchPresetId: 'custom',
    widthInches: line.defaultWidthIn,
    gauge: line.defaultGauge,
    feetPerRoll: line.defaultFeetPerRoll,
    filmMeasureCode: `${line.defaultWidthIn}-${line.defaultGauge}-${line.defaultFeetPerRoll}`,
    codeOrName: `${line.name} ${line.defaultWidthIn}" × ${line.defaultFeetPerRoll} ft · Cal. ${line.defaultGauge}`,
    motherCoilType: `Bobina Jumbo Rebobinado ${line.defaultWidthIn}" Cal. ${line.defaultGauge}`,
    jumboStretchFactor: 1,
    ...corePatch,
    ...weights,
  };
}

export const EXAMPLE_ORDER_METADATA: OrderMetadata = {
  orderNumber: 'OP-2026-0842',
  clientName: 'Distribuidora Logística del Bajío S.A.',
  orderDate: '2026-12-01',
  qcPalletPresetId: '1.2x1.2',
  qcPalletLengthMm: 1200,
  qcPalletWidthMm: 1200,
  qcObservations:
    'CC: Usar tarima limpia de 1.20 m × 1.20 m sin clavos expuestos. Verificar peso dentro de tolerancia mínima/máxima y entregar remanente identificado al siguiente turno.',
};

/**
 * Partida 1 precargada con el ejemplo exacto de planta:
 * - Medida 18-60-16030 · 700 pies por rollo
 * - Centro 18.5" de 0.400 kg (400 g) · 750 pzas/tarima
 * - Pesos Neto 1.371 kg, Bruto 1.771 kg, Objetivo 1.771 kg, Mín 1.718 kg, Máx 1.824 kg
 * - 78 tarimas con 500 rollos en tarima de 1.20 × 1.20 m
 */
export const EXAMPLE_PRODUCTS: ProductItem[] = [
  {
    id: 'sf-ejemplo-1',
    productLineId: 'custom',
    filmMeasureCode: '18-60-16030',
    codeOrName: 'Stretch Film 18-60-16030 · 700 ft',
    productionArea: 'rebobinado',
    prestretchPresetId: 'custom',
    motherCoilType: 'Bobina Jumbo Rebobinado 18" Cal. 60',
    widthInches: 18,
    gauge: 60,
    feetPerRoll: 700,
    usesCore: true,
    corePresetId: 'reb_18.5',
    coreInnerDiameterInches: '2',
    coreWallThicknessMm: 4,
    coreDescription: 'Centro 18.5" de 0.400 kg (750/tarima)',
    coresPerReel: 1,
    coreWeightKg: 0.4,
    coresPerSupplyPallet: 750,
    existingCoresOnMachine: 0,
    netWeightKg: 1.372,
    weightPerRollKg: 1.772,
    targetWeightKg: 1.772,
    minWeightKg: 1.719,
    maxWeightKg: 1.825,
    outerDiameterMm: 145,
    quantityUnit: 'tarimas_cliente',
    quantity: 78,
    rollsPerClientPallet: 500,
    qcPalletPresetId: '1.2x1.2',
    qcPalletLengthMm: 1200,
    qcPalletWidthMm: 1200,
    jumboCalcMode: 'pies_etiqueta',
    jumboFeetPerCoil: 15000,
    jumboStretchFactor: 1,
    jumboPalletWeightKg: 529,
    jumboPalletIncludesTare: false,
    jumboCoilsPerPallet: 18,
    motherCoilWeightKg: 29.4,
    existingJumboCoilsOnMachine: 0,
    extraSpec: '78 tarimas con 500 rollos en tarima de 1.20 × 1.20 m',
  },
  {
    id: 'sf-ejemplo-2',
    productLineId: 'manual_preestirado',
    filmMeasureCode: '16-25-2000',
    codeOrName: 'Preestirado 16" × 2000 ft · Cal. 25 (de 19-69-60)',
    productionArea: 'preestirado',
    prestretchPresetId: '19-69-60',
    motherCoilType: 'Bobina Madre Preestirado 19-69-60 (Cal. 60)',
    widthInches: 16,
    gauge: 25,
    feetPerRoll: 2000,
    usesCore: true,
    corePresetId: 'pre_17.5',
    coreInnerDiameterInches: '1.5',
    coreWallThicknessMm: 4,
    coreDescription: 'Centro cartón 17.5" Preestirado (0.375 kg · 750/tarima)',
    coresPerReel: 1,
    coreWeightKg: 0.375,
    coresPerSupplyPallet: 750,
    existingCoresOnMachine: 0,
    netWeightKg: 1.451,
    weightPerRollKg: 1.826,
    targetWeightKg: 1.826,
    minWeightKg: 1.771,
    maxWeightKg: 1.881,
    outerDiameterMm: 175,
    quantityUnit: 'tarimas_cliente',
    quantity: 8,
    rollsPerClientPallet: 60,
    qcPalletPresetId: '1.2x1.2',
    qcPalletLengthMm: 1200,
    qcPalletWidthMm: 1200,
    jumboCalcMode: 'pies_etiqueta',
    jumboFeetPerCoil: 15000,
    jumboStretchFactor: 2.4,
    jumboPalletWeightKg: 576,
    jumboPalletIncludesTare: false,
    jumboCoilsPerPallet: 18,
    motherCoilWeightKg: 32,
    existingJumboCoilsOnMachine: 0,
    extraSpec: 'De bobina 19-69-60 · Verificar tensión en preestiradora',
  },
];

export function createEmptyProduct(id: string): ProductItem {
  const widthInches = 18;
  const gauge = 60;
  const feetPerRoll = 700;
  const coreWeightKg = 0.4;
  const weights = computeRollWeightSpecs(widthInches, feetPerRoll, gauge, coreWeightKg);

  return {
    id,
    productLineId: 'custom',
    filmMeasureCode: '18-60-16030',
    codeOrName: '',
    productionArea: 'rebobinado',
    prestretchPresetId: 'custom',
    motherCoilType: 'Bobina Jumbo Rebobinado 18" Cal. 60',
    widthInches,
    gauge,
    feetPerRoll,
    usesCore: true,
    corePresetId: 'reb_18.5',
    coreInnerDiameterInches: '2',
    coreWallThicknessMm: 4,
    coreDescription: 'Centro 18.5" de 0.400 kg (750/tarima)',
    coresPerReel: 1,
    coreWeightKg,
    coresPerSupplyPallet: 750,
    existingCoresOnMachine: 0,
    ...weights,
    outerDiameterMm: 145,
    quantityUnit: 'tarimas_cliente',
    quantity: 0,
    rollsPerClientPallet: 500,
    qcPalletPresetId: '1.2x1.2',
    qcPalletLengthMm: 1200,
    qcPalletWidthMm: 1200,
    jumboCalcMode: 'pies_etiqueta',
    jumboFeetPerCoil: 15000,
    jumboStretchFactor: 1,
    jumboPalletWeightKg: 529,
    jumboPalletIncludesTare: false,
    jumboCoilsPerPallet: 18,
    motherCoilWeightKg: 29.4,
    existingJumboCoilsOnMachine: 0,
    extraSpec: '',
  };
}

export function createEmptyMetadata(): OrderMetadata {
  const today = new Date().toISOString().slice(0, 10);
  return {
    orderNumber: '',
    clientName: '',
    orderDate: today,
    qcPalletPresetId: '1.2x1.2',
    qcPalletLengthMm: 1200,
    qcPalletWidthMm: 1200,
    qcObservations: '',
  };
}
