import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderCsv,
  buildOrderTextSummary,
  calculateGeometricMaxRolls,
  calculateOrderSummary,
  calculateProductPallets,
} from './palletCalculator';
import {
  DEFAULT_PALLET_CONFIG,
  EXAMPLE_ORDER_METADATA,
  EXAMPLE_PRODUCTS,
  computeRollWeightSpecs,
  createEmptyProduct,
  estimateRebobinadoCoreWeightKg,
  estimateStretchRollNetWeightKg,
  getCorePresetPatch,
  getPrestretchPresetPatch,
  getProductLinePatch,
  parseFilmMeasureCode,
} from '../data/defaults';
import type { PalletConfig, ProductItem } from '../types/pallet';

test('extrae ancho y calibre de medida tipo 18-60-16030 y calcula pesos neto/bruto/obj/mín/máx', () => {
  const parsed = parseFilmMeasureCode('18-60-16030');
  assert.equal(parsed.widthInches, 18);
  assert.equal(parsed.gauge, 60);

  const specs = computeRollWeightSpecs(18, 700, 60, 0.4, 3);
  assert.equal(specs.netWeightKg, 1.372);
  assert.equal(specs.weightPerRollKg, 1.772);
  assert.equal(specs.targetWeightKg, 1.772);
  assert.ok(specs.minWeightKg < specs.targetWeightKg && specs.maxWeightKg > specs.targetWeightKg);
});

test('ejemplo real completo: 18-60-16030, 700 ft, centro 18.5" de 0.400 kg, 78 tarimas x 500 rollos en 1.2x1.2', () => {
  const orderProduct = EXAMPLE_PRODUCTS[0];
  const result = calculateProductPallets(
    orderProduct,
    DEFAULT_PALLET_CONFIG,
    EXAMPLE_ORDER_METADATA
  );

  assert.equal(result.filmMeasureCode, '18-60-16030');
  assert.equal(result.feetPerRoll, 700);
  assert.equal(result.totalRolls, 39000); // 78 * 500
  assert.equal(result.clientPallets, 78);
  assert.equal(result.palletDimLabel, '1.20 × 1.20 m');
  assert.equal(result.totalCores, 39000);
  assert.equal(result.corePallets, 52); // 39000 / 750 = 52 tarimas exactas
  assert.equal(result.surplusCoresForNextShift, 0);
  assert.equal(result.rollsPerJumboCoil, 21.43); // 15,000 ft jumbo / 700 ft rollo cliente
  assert.equal(result.motherCoilsNeeded, 1820); // 27,300,000 / 15,000
  assert.equal(result.motherCoilPallets, 102); // Math.ceil(1820 / 18)
});

test('estima peso de centro de rebobinado desde 0.270 kg (3mm) hasta 0.965 kg (10mm)', () => {
  assert.equal(estimateRebobinadoCoreWeightKg(3), 0.27);
  assert.equal(estimateRebobinadoCoreWeightKg(10), 0.965);
  assert.ok(estimateRebobinadoCoreWeightKg(6) > 0.5 && estimateRebobinadoCoreWeightKg(6) < 0.6);
});

test('estima peso neto de rollo de stretch film según pulgadas, pies y calibre', () => {
  const kg = estimateStretchRollNetWeightKg(20, 1500, 80);
  assert.equal(kg, 4.354);
});

test('centros 20.4" de Rebobinado traen 600 centros por tarima y redondean con Math.ceil', () => {
  const product: ProductItem = {
    ...createEmptyProduct('reb-204'),
    productionArea: 'rebobinado',
    widthInches: 20,
    gauge: 80,
    feetPerRoll: 1500,
    quantityUnit: 'rollos',
    quantity: 650,
    rollsPerClientPallet: 40,
    ...computeRollWeightSpecs(20, 1500, 80, 0.45),
    ...getCorePresetPatch('reb_20.4', 5),
  };

  const result = calculateProductPallets(product, DEFAULT_PALLET_CONFIG, EXAMPLE_ORDER_METADATA);
  assert.equal(result.coresPerSupplyPallet, 600);
  assert.equal(result.totalCores, 650);
  assert.equal(result.corePallets, 2);
  assert.equal(result.surplusCoresForNextShift, 550);
});

test('Preestirado 19-69-60 (da 16") y 20-25-60 (da 17") con centros 17.5" (0.375kg) y 18" (0.385kg)', () => {
  const pre19 = {
    ...createEmptyProduct('pre-19'),
    ...getPrestretchPresetPatch('19-69-60', 25),
    feetPerRoll: 2000,
    quantityUnit: 'tarimas_cliente' as const,
    quantity: 8,
    rollsPerClientPallet: 60,
  };

  assert.equal(pre19.widthInches, 16);
  assert.equal(pre19.coreWeightKg, 0.375);
  assert.equal(pre19.coresPerSupplyPallet, 750);
  assert.equal(pre19.jumboStretchFactor, 2.4);

  const res19 = calculateProductPallets(pre19, DEFAULT_PALLET_CONFIG, EXAMPLE_ORDER_METADATA);
  assert.equal(res19.totalRolls, 480);
  assert.equal(res19.rollsPerJumboCoil, 18); // 15,000 * 2.4 / 2,000
  assert.equal(res19.exactJumboCoilsNeeded, 26.67);
  assert.equal(res19.motherCoilsNeeded, 27);
  assert.equal(res19.motherCoilPallets, 2); // Math.ceil(27 / 18)

  const pre20 = {
    ...createEmptyProduct('pre-20'),
    ...getPrestretchPresetPatch('20-25-60', 30),
  };
  assert.equal(pre20.widthInches, 17);
  assert.equal(pre20.coreWeightKg, 0.385);
});

test('cálculo por peso de tarima en plumón descontando tara y stock previo en máquina', () => {
  const product: ProductItem = {
    ...createEmptyProduct('peso-plumon'),
    productionArea: 'rebobinado',
    widthInches: 20,
    gauge: 70,
    feetPerRoll: 1500,
    quantityUnit: 'rollos',
    quantity: 110,
    rollsPerClientPallet: 40,
    ...computeRollWeightSpecs(20, 1500, 70, 0.667),
    jumboCalcMode: 'peso_tarima',
    jumboPalletWeightKg: 832, // 810 kg netos + 22 kg tara = 45 kg/bobina jumbo
    jumboPalletIncludesTare: true,
    jumboCoilsPerPallet: 18,
    existingJumboCoilsOnMachine: 1,
    ...getCorePresetPatch('reb_20.4', 7),
    existingCoresOnMachine: 20,
  };

  const result = calculateProductPallets(product, DEFAULT_PALLET_CONFIG, EXAMPLE_ORDER_METADATA);
  assert.equal(result.motherCoilWeightKg, 45);
  assert.equal(result.motherCoilsNeeded, 10); // 110 * 3.81 = 419.1 kg / 45 = 9.31 -> 10 bobinas
  assert.equal(result.netJumboCoilsToRequest, 9);
  assert.equal(result.motherCoilPallets, 1);
  assert.equal(result.surplusClosedJumboCoils, 9);
  assert.equal(result.netCoresToRequest, 90);
  assert.equal(result.corePallets, 1);
});

test('indica 0 centros cuando un producto no usa centros', () => {
  const coreless: ProductItem = {
    ...createEmptyProduct('coreless'),
    widthInches: 20,
    gauge: 70,
    feetPerRoll: 5000,
    quantityUnit: 'rollos',
    quantity: 70,
    rollsPerClientPallet: 30,
    usesCore: false,
    ...computeRollWeightSpecs(20, 5000, 70, 0),
  };

  const result = calculateProductPallets(coreless, DEFAULT_PALLET_CONFIG, EXAMPLE_ORDER_METADATA);
  assert.equal(result.usesCore, false);
  assert.equal(result.totalCores, 0);
  assert.equal(result.corePallets, 0);
});

test('resumen completo exporta CSV y texto con medida, pesos y tarimas', () => {
  const summary = calculateOrderSummary(
    EXAMPLE_PRODUCTS,
    DEFAULT_PALLET_CONFIG,
    EXAMPLE_ORDER_METADATA
  );
  const csv = buildOrderCsv(EXAMPLE_ORDER_METADATA, summary, DEFAULT_PALLET_CONFIG);
  assert.ok(csv.includes('18-60-16030'));
  assert.ok(csv.includes('Peso Objetivo (kg)'));
  assert.ok(csv.includes('Ø Centro Int.'));
  assert.ok(csv.includes('Rendimiento (rollos/bob. jumbo)'));

  const text = buildOrderTextSummary(EXAMPLE_ORDER_METADATA, summary);
  assert.ok(text.includes('18-60-16030'));
  assert.ok(text.includes('78 tarimas'));
});

test('considera dimensiones de tarima CC (1.1 x 1.1) cuando validación geométrica está activa', () => {
  const geomConfig: PalletConfig = {
    ...DEFAULT_PALLET_CONFIG,
    considerGeometryFit: true,
    maxPalletHeightMm: 1150,
    palletBaseHeightMm: 150,
  };

  const cap = calculateGeometricMaxRolls(250, 20, 1100, 1100, geomConfig);
  assert.equal(cap, 32);
});

test('líneas de catálogo: Coreless desactiva centro y Manual Banding ajusta ancho 3"-12"', () => {
  const corelessProduct: ProductItem = {
    ...createEmptyProduct('go-coreless'),
    ...getProductLinePatch('coreless'),
    quantityUnit: 'rollos',
    quantity: 120,
    rollsPerClientPallet: 40,
  };
  const resCoreless = calculateProductPallets(
    corelessProduct,
    DEFAULT_PALLET_CONFIG,
    EXAMPLE_ORDER_METADATA
  );
  assert.equal(resCoreless.usesCore, false);
  assert.equal(resCoreless.corePallets, 0);
  assert.equal(resCoreless.productLineLabel, 'Coreless (Sin centro)');

  const bandingPatch = getProductLinePatch('manual_banding');
  assert.equal(bandingPatch.widthInches, 5);
  assert.equal(bandingPatch.usesCore, true);
  assert.equal(bandingPatch.coreInnerDiameterInches, '2');

  const autoPatch = getProductLinePatch('automatico');
  assert.equal(autoPatch.coreInnerDiameterInches, '3');
});

