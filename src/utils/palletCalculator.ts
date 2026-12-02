import {
  STRETCH_PRODUCT_LINES,
  type AreaSummary,
  type CoreTypeSummary,
  type LimitingFactor,
  type OrderCalculationSummary,
  type OrderMetadata,
  type PalletConfig,
  type ProductCalculationResult,
  type ProductItem,
} from '../types/pallet';

/**
 * Calcula cuántas piezas caben físicamente sobre una tarima CC según diámetro exterior y ancho.
 */
export function calculateGeometricMaxRolls(
  outerDiameterMm: number,
  widthInches: number,
  palletLengthMm: number,
  palletWidthMm: number,
  config: PalletConfig
): number | null {
  const widthMm = widthInches * 25.4;
  if (outerDiameterMm <= 0 || widthMm <= 0) return null;

  const usableHeightMm = Math.max(0, config.maxPalletHeightMm - config.palletBaseHeightMm);
  if (usableHeightMm <= 0 || palletLengthMm <= 0 || palletWidthMm <= 0) return null;

  const colsStanding = Math.floor(palletLengthMm / outerDiameterMm);
  const rowsStanding = Math.floor(palletWidthMm / outerDiameterMm);
  const layersStanding = Math.floor(usableHeightMm / widthMm);
  const standingCap = colsStanding * rowsStanding * layersStanding;

  const orient1 =
    Math.floor(palletLengthMm / outerDiameterMm) * Math.floor(palletWidthMm / widthMm);
  const orient2 =
    Math.floor(palletLengthMm / widthMm) * Math.floor(palletWidthMm / outerDiameterMm);
  const layersFlat = Math.floor(usableHeightMm / outerDiameterMm);
  const flatCap = Math.max(orient1, orient2) * layersFlat;

  const best = Math.max(standingCap, flatCap);
  return best > 0 ? best : 1;
}

export function getEffectiveMaxWeightKg(
  configuredMaxKg: number,
  config: PalletConfig
): number {
  const safeMax = Math.max(1, configuredMaxKg);
  const afterTare = config.includePalletTareInMaxWeight
    ? Math.max(1, safeMax - Math.max(0, config.palletTareWeightKg))
    : safeMax;

  const marginRatio = Math.min(50, Math.max(0, config.safetyMarginPercent)) / 100;
  return Math.max(1, afterTare * (1 - marginRatio));
}

export function getEffectiveMaxCount(configuredMaxCount: number, safetyMarginPercent: number): number {
  const safeCount = Math.max(1, Math.floor(configuredMaxCount));
  const marginRatio = Math.min(50, Math.max(0, safetyMarginPercent)) / 100;
  return Math.max(1, Math.floor(safeCount * (1 - marginRatio)));
}

/**
 * Calcula tarimas para cliente, surtido exacto de bobinas jumbo y centros de cartón,
 * especificaciones de peso (Neto, Bruto, Objetivo, Mín, Máx) y sobrante para entrega al turno entrante.
 * Todas las tarimas y bobinas requeridas se redondean hacia arriba (Math.ceil).
 */
export function calculateProductPallets(
  product: ProductItem,
  config: PalletConfig,
  metadata: Pick<OrderMetadata, 'qcPalletLengthMm' | 'qcPalletWidthMm'>
): ProductCalculationResult {
  const safeQty = Math.max(0, Number.isFinite(product.quantity) ? product.quantity : 0);
  const safeFeetPerRoll = Math.max(0, Number.isFinite(product.feetPerRoll) ? product.feetPerRoll : 0);
  const safeRollsPerClientPallet = Math.max(
    1,
    Math.round(Number.isFinite(product.rollsPerClientPallet) ? product.rollsPerClientPallet : 1)
  );

  const safeCoresPerReel = product.usesCore
    ? Math.max(0, Number.isFinite(product.coresPerReel) ? product.coresPerReel : 1)
    : 0;
  const safeCoreWeight = product.usesCore
    ? Math.max(0, Number.isFinite(product.coreWeightKg) ? product.coreWeightKg : 0)
    : 0;

  const rawNetWeight = Math.max(
    0,
    Number.isFinite(product.netWeightKg) ? product.netWeightKg : 0
  );
  const rawGrossWeight = Math.max(
    0,
    Number.isFinite(product.weightPerRollKg) ? product.weightPerRollKg : 0
  );
  // Si existe peso bruto úsalo; si solo se capturó neto, súmale el centro
  const safeGrossWeightPerRoll =
    rawGrossWeight > 0
      ? rawGrossWeight
      : rawNetWeight > 0
        ? Number((rawNetWeight + safeCoresPerReel * safeCoreWeight).toFixed(3))
        : 0;
  const safeNetWeightPerRoll =
    rawNetWeight > 0
      ? rawNetWeight
      : Math.max(0, Number((safeGrossWeightPerRoll - safeCoresPerReel * safeCoreWeight).toFixed(3)));

  const safeTargetWeight =
    Number.isFinite(product.targetWeightKg) && product.targetWeightKg > 0
      ? product.targetWeightKg
      : safeGrossWeightPerRoll;
  const safeMinWeight =
    Number.isFinite(product.minWeightKg) && product.minWeightKg > 0 ? product.minWeightKg : 0;
  const safeMaxWeight =
    Number.isFinite(product.maxWeightKg) && product.maxWeightKg > 0 ? product.maxWeightKg : 0;

  const palletLengthMm =
    product.qcPalletLengthMm > 0 ? product.qcPalletLengthMm : metadata.qcPalletLengthMm;
  const palletWidthMm =
    product.qcPalletWidthMm > 0 ? product.qcPalletWidthMm : metadata.qcPalletWidthMm;
  const palletDimLabel = `${(palletLengthMm / 1000).toFixed(2)} × ${(palletWidthMm / 1000).toFixed(2)} m`;

  const safeJumboCoilsPerPallet = Math.max(
    1,
    Math.round(
      Number.isFinite(product.jumboCoilsPerPallet) && product.jumboCoilsPerPallet > 0
        ? product.jumboCoilsPerPallet
        : config.maxMotherCoilsPerPallet
    )
  );
  const configCapJumbo = getEffectiveMaxCount(
    config.maxMotherCoilsPerPallet,
    config.safetyMarginPercent
  );
  const effectiveJumboCoilsPerPallet = Math.min(safeJumboCoilsPerPallet, configCapJumbo);

  const safeExistingJumbo = Math.max(
    0,
    Math.floor(
      Number.isFinite(product.existingJumboCoilsOnMachine) ? product.existingJumboCoilsOnMachine : 0
    )
  );

  const safeCoresPerSupplyPallet = Math.max(
    1,
    Math.round(
      Number.isFinite(product.coresPerSupplyPallet) && product.coresPerSupplyPallet > 0
        ? product.coresPerSupplyPallet
        : config.maxCoresPerPallet
    )
  );
  const safeExistingCores = product.usesCore
    ? Math.max(
        0,
        Math.floor(
          Number.isFinite(product.existingCoresOnMachine) ? product.existingCoresOnMachine : 0
        )
      )
    : 0;

  // 1. Rollos totales del cliente (siempre Math.ceil)
  let totalRolls = 0;
  if (product.quantityUnit === 'rollos') {
    totalRolls = Math.ceil(safeQty);
  } else if (product.quantityUnit === 'tarimas_cliente') {
    totalRolls = Math.ceil(safeQty * safeRollsPerClientPallet);
  } else {
    totalRolls = safeFeetPerRoll > 0 && safeQty > 0 ? Math.ceil(safeQty / safeFeetPerRoll) : 0;
  }

  const totalFeet = totalRolls * safeFeetPerRoll;
  const totalRollWeightKg = Number((totalRolls * safeGrossWeightPerRoll).toFixed(2));
  const totalNetFilmWeightKg = Number((totalRolls * safeNetWeightPerRoll).toFixed(2));

  // 2. Tarimas para cliente
  const effectiveMaxReelLoadKg = getEffectiveMaxWeightKg(config.maxReelPalletWeightKg, config);
  const plantMaxRollsPerPallet = getEffectiveMaxCount(
    config.maxReelsPerPallet,
    config.safetyMarginPercent
  );

  const geometricMaxRollsPerPallet = config.considerGeometryFit
    ? calculateGeometricMaxRolls(
        product.outerDiameterMm,
        product.widthInches,
        palletLengthMm,
        palletWidthMm,
        config
      )
    : null;

  const palletsByClientCount =
    totalRolls > 0 ? Math.ceil(totalRolls / safeRollsPerClientPallet) : 0;
  const palletsByPlantCount =
    totalRolls > 0 && config.enforceMaxReelsPerPallet
      ? Math.ceil(totalRolls / plantMaxRollsPerPallet)
      : 0;
  const palletsByWeight =
    totalRolls > 0 && totalRollWeightKg > 0
      ? Math.ceil(totalRollWeightKg / effectiveMaxReelLoadKg)
      : totalRolls > 0
        ? 1
        : 0;
  const palletsByGeometry =
    totalRolls > 0 && geometricMaxRollsPerPallet !== null
      ? Math.ceil(totalRolls / geometricMaxRollsPerPallet)
      : 0;

  const clientPallets =
    totalRolls === 0
      ? 0
      : Math.max(palletsByClientCount, palletsByPlantCount, palletsByWeight, palletsByGeometry);

  let clientLimitingFactor: LimitingFactor = 'sin_carga';
  if (clientPallets > 0) {
    if (
      palletsByWeight >= clientPallets &&
      totalRollWeightKg > 0 &&
      palletsByWeight > palletsByClientCount
    ) {
      clientLimitingFactor = 'peso';
    } else if (
      geometricMaxRollsPerPallet !== null &&
      palletsByGeometry >= clientPallets &&
      palletsByGeometry > palletsByClientCount
    ) {
      clientLimitingFactor = 'geometria';
    } else if (
      config.enforceMaxReelsPerPallet &&
      palletsByPlantCount > palletsByClientCount &&
      palletsByPlantCount >= clientPallets
    ) {
      clientLimitingFactor = 'cantidad';
    } else {
      clientLimitingFactor = 'cliente';
    }
  }

  // 3. Bobinas jumbo necesarias (por pies de etiqueta o por peso de tarima en plumón)
  const safeJumboFeet = Math.max(
    0,
    Number.isFinite(product.jumboFeetPerCoil) ? product.jumboFeetPerCoil : 0
  );
  const safeStretchFactor =
    product.productionArea === 'preestirado'
      ? Math.max(
          0.1,
          Number.isFinite(product.jumboStretchFactor) && product.jumboStretchFactor > 0
            ? product.jumboStretchFactor
            : 1
        )
      : 1;
  const effectiveFinishedFeetPerJumbo = Number((safeJumboFeet * safeStretchFactor).toFixed(1));

  const rawPalletWeight = Math.max(
    0,
    Number.isFinite(product.jumboPalletWeightKg) ? product.jumboPalletWeightKg : 0
  );
  const netPalletWeightForCoils = product.jumboPalletIncludesTare
    ? Math.max(0, rawPalletWeight - Math.max(0, config.palletTareWeightKg))
    : rawPalletWeight;
  const derivedWeightPerJumboKg =
    product.jumboCalcMode === 'peso_tarima' && netPalletWeightForCoils > 0
      ? Number((netPalletWeightForCoils / safeJumboCoilsPerPallet).toFixed(2))
      : Math.max(0, Number.isFinite(product.motherCoilWeightKg) ? product.motherCoilWeightKg : 0);

  let exactJumboCoilsNeeded = 0;
  let rollsPerJumboCoil = 0;
  if (totalRolls > 0) {
    if (product.jumboCalcMode === 'pies_etiqueta' && effectiveFinishedFeetPerJumbo > 0) {
      exactJumboCoilsNeeded = totalFeet / effectiveFinishedFeetPerJumbo;
      if (safeFeetPerRoll > 0) {
        rollsPerJumboCoil = Number((effectiveFinishedFeetPerJumbo / safeFeetPerRoll).toFixed(2));
      }
    } else if (derivedWeightPerJumboKg > 0 && totalNetFilmWeightKg > 0) {
      exactJumboCoilsNeeded = totalNetFilmWeightKg / derivedWeightPerJumboKg;
      if (safeNetWeightPerRoll > 0) {
        rollsPerJumboCoil = Number((derivedWeightPerJumboKg / safeNetWeightPerRoll).toFixed(2));
      }
    } else if (effectiveFinishedFeetPerJumbo > 0) {
      exactJumboCoilsNeeded = totalFeet / effectiveFinishedFeetPerJumbo;
      if (safeFeetPerRoll > 0) {
        rollsPerJumboCoil = Number((effectiveFinishedFeetPerJumbo / safeFeetPerRoll).toFixed(2));
      }
    }
  }

  exactJumboCoilsNeeded = Number(exactJumboCoilsNeeded.toFixed(2));
  const motherCoilsNeeded = exactJumboCoilsNeeded > 0 ? Math.ceil(exactJumboCoilsNeeded) : 0;

  const netJumboCoilsToRequest = Math.max(0, motherCoilsNeeded - safeExistingJumbo);
  const motherCoilPallets =
    netJumboCoilsToRequest > 0
      ? Math.ceil(netJumboCoilsToRequest / effectiveJumboCoilsPerPallet)
      : 0;

  const totalJumboSupplied =
    motherCoilPallets * effectiveJumboCoilsPerPallet + safeExistingJumbo;
  const surplusClosedJumboCoils =
    motherCoilsNeeded > 0 ? Math.max(0, totalJumboSupplied - motherCoilsNeeded) : 0;
  const partialLeftoverFraction =
    motherCoilsNeeded > 0 ? Math.max(0, motherCoilsNeeded - exactJumboCoilsNeeded) : 0;
  const surplusPartialJumboFeet =
    effectiveFinishedFeetPerJumbo > 0
      ? Math.round(partialLeftoverFraction * effectiveFinishedFeetPerJumbo)
      : 0;
  const surplusPartialJumboKg =
    derivedWeightPerJumboKg > 0
      ? Number((partialLeftoverFraction * derivedWeightPerJumboKg).toFixed(1))
      : 0;

  // 4. Centros de cartón (750/tarima en 18.5", 18", 17.5" y 600/tarima en 20.4")
  const totalCores =
    product.usesCore && totalRolls > 0 ? Math.ceil(totalRolls * safeCoresPerReel) : 0;
  const netCoresToRequest = Math.max(0, totalCores - safeExistingCores);
  const totalCoreWeightKg = Number((totalCores * safeCoreWeight).toFixed(2));
  const netCoreWeightKg = Number((netCoresToRequest * safeCoreWeight).toFixed(2));

  const effectiveMaxCoreLoadKg = getEffectiveMaxWeightKg(config.maxCorePalletWeightKg, config);
  const effectiveCoresPerPallet = getEffectiveMaxCount(
    safeCoresPerSupplyPallet,
    config.safetyMarginPercent
  );

  const corePalletsByWeight =
    netCoresToRequest > 0 && netCoreWeightKg > 0
      ? Math.ceil(netCoreWeightKg / effectiveMaxCoreLoadKg)
      : netCoresToRequest > 0
        ? 1
        : 0;
  const corePalletsByCount =
    netCoresToRequest > 0 ? Math.ceil(netCoresToRequest / effectiveCoresPerPallet) : 0;

  const corePallets =
    !product.usesCore || netCoresToRequest === 0
      ? 0
      : Math.max(corePalletsByWeight, corePalletsByCount);

  const surplusCoresForNextShift =
    product.usesCore && totalCores > 0
      ? Math.max(0, corePallets * effectiveCoresPerPallet + safeExistingCores - totalCores)
      : 0;

  let coreLimitingFactor: LimitingFactor = 'sin_carga';
  if (corePallets > 0) {
    coreLimitingFactor =
      corePalletsByWeight > corePalletsByCount && netCoreWeightKg > 0 ? 'peso' : 'cantidad';
  }

  const measureText = product.filmMeasureCode?.trim();
  const defaultName = measureText
    ? `Stretch ${measureText} · ${safeFeetPerRoll} ft`
    : `Stretch ${product.widthInches}" × ${safeFeetPerRoll} ft · Cal. ${product.gauge}`;

  const lineMeta = STRETCH_PRODUCT_LINES.find((l) => l.id === product.productLineId);
  const productLineLabel =
    lineMeta?.name ??
    (product.productionArea === 'preestirado' ? 'Preestirado' : 'Rebobinado / Estándar');

  return {
    productId: product.id,
    productLineLabel,
    filmMeasureCode: measureText || `${product.widthInches}-${product.gauge}-${safeFeetPerRoll}`,
    codeOrName: product.codeOrName.trim() || defaultName,
    productionArea: product.productionArea,
    motherCoilType: product.motherCoilType.trim() || 'Bobina jumbo estándar',
    jumboCalcMode: product.jumboCalcMode,
    jumboFeetPerCoil: safeJumboFeet,
    jumboStretchFactor: safeStretchFactor,
    effectiveFinishedFeetPerJumbo,
    motherCoilWeightKg: derivedWeightPerJumboKg,
    jumboCoilsPerPallet: effectiveJumboCoilsPerPallet,
    widthInches: product.widthInches,
    gauge: product.gauge,
    feetPerRoll: safeFeetPerRoll,
    netWeightKg: safeNetWeightPerRoll,
    weightPerRollKg: safeGrossWeightPerRoll,
    targetWeightKg: safeTargetWeight,
    minWeightKg: safeMinWeight,
    maxWeightKg: safeMaxWeight,
    quantityUnit: product.quantityUnit,
    requestedQuantity: safeQty,
    totalRolls,
    totalFeet,
    totalRollWeightKg,
    totalNetFilmWeightKg,
    rollsPerClientPallet: safeRollsPerClientPallet,
    palletDimLabel,
    clientPallets,
    clientLimitingFactor,
    rollsPerJumboCoil,
    exactJumboCoilsNeeded,
    motherCoilsNeeded,
    netJumboCoilsToRequest,
    motherCoilPallets,
    surplusClosedJumboCoils,
    surplusPartialJumboFeet,
    surplusPartialJumboKg,
    geometricMaxRollsPerPallet,
    usesCore: product.usesCore,
    corePresetId: product.corePresetId,
    coreInnerDiameterInches: product.coreInnerDiameterInches ?? '2',
    coreDescription: product.usesCore
      ? product.coreDescription.trim() || 'Centro de cartón estándar'
      : 'No usa centros',
    coresPerSupplyPallet: effectiveCoresPerPallet,
    totalCores,
    netCoresToRequest,
    totalCoreWeightKg,
    corePallets,
    surplusCoresForNextShift,
    coreLimitingFactor,
    extraSpec: product.extraSpec.trim(),
  };
}

/**
 * Calcula el resumen total de la orden: surtido a máquinas, tarimas cliente y entrega al siguiente turno.
 */
export function calculateOrderSummary(
  products: ProductItem[],
  config: PalletConfig,
  metadata: Pick<OrderMetadata, 'qcPalletLengthMm' | 'qcPalletWidthMm'> = {
    qcPalletLengthMm: 1200,
    qcPalletWidthMm: 1200,
  }
): OrderCalculationSummary {
  const productResults = products.map((p) => calculateProductPallets(p, config, metadata));

  const effectiveMaxReelLoadKg = getEffectiveMaxWeightKg(config.maxReelPalletWeightKg, config);
  const effectiveMaxCoreLoadKg = getEffectiveMaxWeightKg(config.maxCorePalletWeightKg, config);
  const effectiveMaxReelsPerPallet = getEffectiveMaxCount(
    config.maxReelsPerPallet,
    config.safetyMarginPercent
  );
  const effectiveMaxMotherCoilsPerPallet = getEffectiveMaxCount(
    config.maxMotherCoilsPerPallet,
    config.safetyMarginPercent
  );

  const totalRolls = productResults.reduce((acc, item) => acc + item.totalRolls, 0);
  const totalRollWeightKg = Number(
    productResults.reduce((acc, item) => acc + item.totalRollWeightKg, 0).toFixed(2)
  );
  const totalExactMotherCoils = Number(
    productResults.reduce((acc, item) => acc + item.exactJumboCoilsNeeded, 0).toFixed(2)
  );
  const totalMotherCoils = productResults.reduce((acc, item) => acc + item.motherCoilsNeeded, 0);
  const totalNetMotherCoilsToRequest = productResults.reduce(
    (acc, item) => acc + item.netJumboCoilsToRequest,
    0
  );

  const totalCores = productResults.reduce((acc, item) => acc + item.totalCores, 0);
  const totalNetCoresToRequest = productResults.reduce(
    (acc, item) => acc + item.netCoresToRequest,
    0
  );
  const totalCoreWeightKg = Number(
    productResults.reduce((acc, item) => acc + item.totalCoreWeightKg, 0).toFixed(2)
  );

  const coreMap = new Map<
    string,
    {
      coresPerSupplyPallet: number;
      totalCores: number;
      netCoresToRequest: number;
      totalWeightKg: number;
      separatePallets: number;
      separateSurplus: number;
    }
  >();

  for (const item of productResults) {
    if (!item.usesCore || item.totalCores === 0) continue;
    const prev = coreMap.get(item.coreDescription) ?? {
      coresPerSupplyPallet: item.coresPerSupplyPallet,
      totalCores: 0,
      netCoresToRequest: 0,
      totalWeightKg: 0,
      separatePallets: 0,
      separateSurplus: 0,
    };
    coreMap.set(item.coreDescription, {
      coresPerSupplyPallet: prev.coresPerSupplyPallet,
      totalCores: prev.totalCores + item.totalCores,
      netCoresToRequest: prev.netCoresToRequest + item.netCoresToRequest,
      totalWeightKg: Number((prev.totalWeightKg + item.totalCoreWeightKg).toFixed(2)),
      separatePallets: prev.separatePallets + item.corePallets,
      separateSurplus: prev.separateSurplus + item.surplusCoresForNextShift,
    });
  }

  const coresByType: CoreTypeSummary[] = Array.from(coreMap.entries()).map(
    ([coreDescription, stats]) => {
      const consolidatedTypePallets =
        stats.netCoresToRequest === 0
          ? 0
          : Math.max(
              stats.totalWeightKg > 0
                ? Math.ceil(
                    ((stats.netCoresToRequest / Math.max(1, stats.totalCores)) *
                      stats.totalWeightKg) /
                      effectiveMaxCoreLoadKg
                  )
                : 0,
              Math.ceil(stats.netCoresToRequest / stats.coresPerSupplyPallet)
            );
      const palletsNeeded =
        config.packingMode === 'consolidado' ? consolidatedTypePallets : stats.separatePallets;
      const consolidatedSurplus = Math.max(
        0,
        palletsNeeded * stats.coresPerSupplyPallet - stats.netCoresToRequest
      );
      return {
        coreDescription,
        coresPerSupplyPallet: stats.coresPerSupplyPallet,
        totalCores: stats.totalCores,
        netCoresToRequest: stats.netCoresToRequest,
        totalWeightKg: stats.totalWeightKg,
        palletsNeeded,
        surplusCoresForNextShift:
          config.packingMode === 'consolidado' ? consolidatedSurplus : stats.separateSurplus,
      };
    }
  );

  const areaBreakdown: AreaSummary[] = (['rebobinado', 'preestirado'] as const)
    .map((area) => {
      const items = productResults.filter((p) => p.productionArea === area);
      return {
        area,
        itemsCount: items.length,
        totalRolls: items.reduce((a, b) => a + b.totalRolls, 0),
        totalWeightKg: Number(items.reduce((a, b) => a + b.totalRollWeightKg, 0).toFixed(2)),
        clientPallets: items.reduce((a, b) => a + b.clientPallets, 0),
        motherCoilsNeeded: items.reduce((a, b) => a + b.motherCoilsNeeded, 0),
        motherCoilPallets: items.reduce((a, b) => a + b.motherCoilPallets, 0),
      };
    })
    .filter((entry) => entry.itemsCount > 0);

  let totalClientPallets = 0;
  let totalCorePallets = 0;
  let totalMotherCoilPallets = 0;
  let totalSurplusClosedJumboCoils = 0;
  let totalSurplusCoresForNextShift = 0;

  if (config.packingMode === 'separado') {
    totalClientPallets = productResults.reduce((acc, item) => acc + item.clientPallets, 0);
    totalCorePallets = productResults.reduce((acc, item) => acc + item.corePallets, 0);
    totalMotherCoilPallets = productResults.reduce((acc, item) => acc + item.motherCoilPallets, 0);
    totalSurplusClosedJumboCoils = productResults.reduce(
      (acc, item) => acc + item.surplusClosedJumboCoils,
      0
    );
    totalSurplusCoresForNextShift = productResults.reduce(
      (acc, item) => acc + item.surplusCoresForNextShift,
      0
    );
  } else {
    totalClientPallets =
      totalRolls === 0
        ? 0
        : Math.max(
            totalRollWeightKg > 0 ? Math.ceil(totalRollWeightKg / effectiveMaxReelLoadKg) : 1,
            config.enforceMaxReelsPerPallet ? Math.ceil(totalRolls / effectiveMaxReelsPerPallet) : 0
          );
    totalCorePallets = coresByType.reduce((acc, group) => acc + group.palletsNeeded, 0);
    totalMotherCoilPallets =
      totalNetMotherCoilsToRequest === 0
        ? 0
        : Math.ceil(totalNetMotherCoilsToRequest / effectiveMaxMotherCoilsPerPallet);
    totalSurplusClosedJumboCoils = Math.max(
      0,
      totalMotherCoilPallets * effectiveMaxMotherCoilsPerPallet - totalNetMotherCoilsToRequest
    );
    totalSurplusCoresForNextShift = coresByType.reduce(
      (acc, group) => acc + group.surplusCoresForNextShift,
      0
    );
  }

  const totalSupplyPallets = totalMotherCoilPallets + totalCorePallets;
  const totalCombinedPallets = totalClientPallets + totalCorePallets;
  const totalGrossWeightKg = Number(
    (
      totalRollWeightKg +
      totalCoreWeightKg +
      totalCombinedPallets * Math.max(0, config.palletTareWeightKg)
    ).toFixed(2)
  );

  const corelessProductsCount = productResults.filter((item) => !item.usesCore).length;

  return {
    products: productResults,
    packingMode: config.packingMode,
    totalRolls,
    totalRollWeightKg,
    totalClientPallets,
    totalExactMotherCoils,
    totalMotherCoils,
    totalNetMotherCoilsToRequest,
    totalMotherCoilPallets,
    totalSurplusClosedJumboCoils,
    totalCores,
    totalNetCoresToRequest,
    totalCoreWeightKg,
    totalCorePallets,
    totalSurplusCoresForNextShift,
    totalSupplyPallets,
    totalCombinedPallets,
    totalGrossWeightKg,
    coresByType,
    areaBreakdown,
    corelessProductsCount,
    effectiveMaxReelLoadKg: Number(effectiveMaxReelLoadKg.toFixed(1)),
    effectiveMaxCoreLoadKg: Number(effectiveMaxCoreLoadKg.toFixed(1)),
  };
}

export function buildOrderCsv(
  metadata: OrderMetadata,
  summary: OrderCalculationSummary,
  config: PalletConfig
): string {
  const escapeCsv = (val: string | number): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines: string[] = [
    ['Orden de Producción', metadata.orderNumber || 'Sin número'].map(escapeCsv).join(','),
    ['Cliente', metadata.clientName || 'Sin especificar'].map(escapeCsv).join(','),
    ['Fecha', metadata.orderDate || 'Sin fecha'].map(escapeCsv).join(','),
    ['Observaciones Control de Calidad', metadata.qcObservations || 'Ninguna']
      .map(escapeCsv)
      .join(','),
    [
      'Modo de Acomodo',
      config.packingMode === 'separado'
        ? 'Tarimas separadas por partida'
        : 'Consolidado (mezcla permitida)',
    ]
      .map(escapeCsv)
      .join(','),
    '',
    [
      'Medida Stretch Film (Salida Cliente)',
      'Producto',
      'Área',
      'Pies / Rollo',
      'Centro de Cartón',
      'Ø Centro Int.',
      'Peso Neto (kg)',
      'Peso Bruto (kg)',
      'Peso Objetivo (kg)',
      'Peso Mín (kg)',
      'Peso Máx (kg)',
      'Rollos / Tarima',
      'Tarima Cliente',
      'Rollos Totales',
      'Tarimas Cliente',
      'Bobina Jumbo (Entrada Máq.)',
      'Rendimiento (rollos/bob. jumbo)',
      'Bobinas Jumbo a Pedir',
      'Tarimas Jumbo (18/tar)',
      'Centros a Pedir',
      'Tarimas Centros',
      'Sobrante Bob. Cerradas',
      'Sobrante Centros',
    ]
      .map(escapeCsv)
      .join(','),
  ];

  for (const item of summary.products) {
    lines.push(
      [
        item.filmMeasureCode,
        item.codeOrName,
        item.productionArea === 'rebobinado' ? 'Rebobinado' : 'Preestirado',
        item.feetPerRoll,
        item.usesCore ? item.coreDescription : 'No usa centros',
        item.usesCore ? `${item.coreInnerDiameterInches}"` : 'N/A',
        item.netWeightKg,
        item.weightPerRollKg,
        item.targetWeightKg,
        item.minWeightKg,
        item.maxWeightKg,
        item.rollsPerClientPallet,
        item.palletDimLabel,
        item.totalRolls,
        item.clientPallets,
        item.motherCoilType,
        item.rollsPerJumboCoil,
        item.netJumboCoilsToRequest,
        item.motherCoilPallets,
        item.netCoresToRequest,
        item.corePallets,
        item.surplusClosedJumboCoils,
        item.surplusCoresForNextShift,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  lines.push('');
  lines.push(
    [
      'TOTAL GENERAL',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      summary.totalRolls,
      summary.totalClientPallets,
      '',
      '',
      summary.totalNetMotherCoilsToRequest,
      summary.totalMotherCoilPallets,
      summary.totalNetCoresToRequest,
      summary.totalCorePallets,
      summary.totalSurplusClosedJumboCoils,
      summary.totalSurplusCoresForNextShift,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return '\uFEFF' + lines.join('\r\n');
}

export function buildOrderTextSummary(
  metadata: OrderMetadata,
  summary: OrderCalculationSummary
): string {
  const header = [
    `ORDEN DE PRODUCCIÓN STRETCH FILM: ${metadata.orderNumber || 'S/N'}`,
    metadata.clientName ? `Cliente: ${metadata.clientName}` : null,
    metadata.orderDate ? `Fecha: ${metadata.orderDate}` : null,
    metadata.qcObservations ? `Obs. CC: ${metadata.qcObservations}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const lines = summary.products.map((item, idx) => {
    const areaLabel = item.productionArea === 'rebobinado' ? 'Rebobinado' : 'Preestirado';
    const coreInfo = item.usesCore
      ? `${item.netCoresToRequest} pzas (${item.coreDescription}) -> ${item.corePallets} tarima(s) · Sobran ${item.surplusCoresForNextShift} pzas`
      : 'No usa centros';
    return `${idx + 1}. [${areaLabel} · ${item.productLineLabel}] Sub-rollo cliente ${item.filmMeasureCode} · ${item.feetPerRoll} ft/rollo
   Pesos (kg): Neto ${item.netWeightKg} | Bruto ${item.weightPerRollKg} | Obj. ${item.targetWeightKg} (Mín ${item.minWeightKg} – Máx ${item.maxWeightKg})
   Salida cliente: ${item.clientPallets} tarimas (${item.palletDimLabel}) × ${item.rollsPerClientPallet} rollos = ${item.totalRolls} rollos
   Materia prima -> Máquina (Bobina jumbo): ${item.motherCoilType} (rinde ${item.rollsPerJumboCoil} rollos/bobina) -> Pedir ${item.netJumboCoilsToRequest} bob. (${item.motherCoilPallets} tarima(s)) · Turno sig.: ${item.surplusClosedJumboCoils} bob. cerradas
   Materia prima -> Máquina (Centro Ø ${item.coreInnerDiameterInches}"): ${coreInfo}`;
  });

  const totals = [
    '----------------------------------------',
    `SURTIDO TOTAL A MÁQUINAS: ${summary.totalSupplyPallets} tarima(s) (${summary.totalMotherCoilPallets} jumbo + ${summary.totalCorePallets} centros)`,
    `BOBINAS JUMBO A PEDIR: ${summary.totalNetMotherCoilsToRequest} pzas (${summary.totalMotherCoilPallets} tarimas)`,
    `CENTROS A PEDIR: ${summary.totalNetCoresToRequest} pzas (${summary.totalCorePallets} tarimas)`,
    `TARIMAS PARA CLIENTE: ${summary.totalClientPallets} (${summary.totalRolls} rollos / ${summary.totalRollWeightKg} kg)`,
    `SOBRANTE SIGUIENTE TURNO: ${summary.totalSurplusClosedJumboCoils} bob. cerrada(s) y ${summary.totalSurplusCoresForNextShift} centros`,
  ].join('\n');

  return `${header}\n\n${lines.join('\n\n')}\n\n${totals}`;
}
