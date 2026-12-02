import type {
  LimitingFactor,
  OrderCalculationSummary,
  OrderMetadata,
  PalletConfig,
} from '../types/pallet';

interface BreakdownTableProps {
  summary: OrderCalculationSummary;
  config: PalletConfig;
  metadata: OrderMetadata;
}

const LIMITING_LABEL: Record<LimitingFactor, string> = {
  cliente: 'Tarima cliente',
  peso: 'Peso máx.',
  cantidad: 'Tope rollos',
  geometria: 'Medida CC',
  sin_carga: 'Sin carga',
};

const formatNum = (val: number, decimals = 0): string =>
  val.toLocaleString('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/**
 * Desglose detallado por partida:
 * - Medida del stretch film, pies por rollo y especificaciones de peso (Neto, Bruto, Obj, Mín/Máx)
 * - Surtido de bobinas jumbo (exacto, Math.ceil a pedir y tarimas de 18 bobinas)
 * - Centros de cartón (pzas, tarimas de 750 o 600 y sobrante)
 * - Tarimas para cliente con medida y rollos por tarima
 */
export function BreakdownTable({ summary, config, metadata }: BreakdownTableProps) {
  const defaultDim = `${(metadata.qcPalletLengthMm / 1000).toFixed(2)} × ${(metadata.qcPalletWidthMm / 1000).toFixed(2)} m`;
  const dimsSet = new Set(summary.products.map((p) => p.palletDimLabel));
  const dimsSummary = dimsSet.size > 0 ? Array.from(dimsSet).join(', ') : defaultDim;

  return (
    <section
      aria-labelledby="breakdown-heading"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="breakdown-heading" className="text-base sm:text-lg font-bold text-slate-900">
            Desglose de surtido a máquina y entrega de turno
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tarima(s) cliente: {dimsSummary} · Jumbo: {config.maxMotherCoilsPerPallet} bob/tarima ·
            Centros: 750 (18.5&quot;/18&quot;/17.5&quot;) o 600 (20.4&quot;)
          </p>
        </div>
      </div>

      {summary.products.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Agrega partidas en el formulario para ver el desglose de surtido y sobrante.
        </div>
      ) : (
        <>
          {/* Tarjetas responsivas para móvil */}
          <div className="divide-y divide-slate-100 md:hidden">
            {summary.products.map((item, idx) => (
              <div key={item.productId} className="p-4 space-y-2.5">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {idx + 1}. {item.filmMeasureCode}{' '}
                    <span className="font-normal text-slate-600">
                      ({item.productLineLabel})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                    {item.widthInches}&quot; · Cal. {item.gauge} · {formatNum(item.feetPerRoll)}{' '}
                    ft/rollo · {formatNum(item.totalRolls)} rollos
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                    Neto {item.netWeightKg} kg · Bruto {item.weightPerRollKg} kg · Obj.{' '}
                    {item.targetWeightKg} kg ({item.minWeightKg}–{item.maxWeightKg})
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-lg p-3">
                  <div>
                    <div className="text-slate-500">Bobinas jumbo (Entrada máq.)</div>
                    <div className="font-mono tabular-nums font-bold text-amber-700">
                      {item.motherCoilPallets} tar. ({item.netJumboCoilsToRequest} bob.)
                    </div>
                    <div className="text-[11px] font-mono text-slate-600">
                      Rinde {formatNum(item.rollsPerJumboCoil, 1)} rollos/bob. · Consumo:{' '}
                      {formatNum(item.exactJumboCoilsNeeded, 2)}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-500">Centros (Entrada máq.)</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900">
                      {item.usesCore
                        ? `${item.corePallets} tar. (${formatNum(item.netCoresToRequest)} pzas)`
                        : 'No usa centros'}
                    </div>
                    {item.usesCore && (
                      <div className="text-[11px] font-mono text-slate-600">
                        Ø int. {item.coreInnerDiameterInches}&quot; · {item.coresPerSupplyPallet}
                        /tarima
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-slate-500">Sobrante turno sig.</div>
                    <div className="font-mono tabular-nums font-semibold text-slate-900">
                      {item.surplusClosedJumboCoils} bob. cerradas
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {item.jumboCalcMode === 'peso_tarima'
                        ? `+${formatNum(item.surplusPartialJumboKg, 1)} kg`
                        : `+${formatNum(item.surplusPartialJumboFeet)} ft`}{' '}
                      · {formatNum(item.surplusCoresForNextShift)} centros
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-500">Tarimas cliente</div>
                    <div className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatNum(item.clientPallets)} tar. ({item.palletDimLabel})
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {item.rollsPerClientPallet}/tar. · {formatNum(item.totalRolls)} rollos
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Tabla de alta densidad para escritorio */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th scope="col" className="py-3 px-4">
                    Producto cliente (Salida)
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Área
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Bobina jumbo (Entrada máq.)
                  </th>
                  <th scope="col" className="py-3 px-3 text-right">
                    Tar. jumbo
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Centro (Entrada máq.)
                  </th>
                  <th scope="col" className="py-3 px-3 text-right">
                    Tar. centros
                  </th>
                  <th scope="col" className="py-3 px-3 text-right">
                    Sobrante sig. turno
                  </th>
                  <th scope="col" className="py-3 px-4 text-right">
                    Tar. cliente (Salida)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {summary.products.map((item) => (
                  <tr key={item.productId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 font-mono">
                        {item.filmMeasureCode}
                        <span className="font-sans font-normal text-xs text-slate-600 ml-1.5">
                          · {formatNum(item.feetPerRoll)} ft/rollo
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        Neto {item.netWeightKg} · Bruto {item.weightPerRollKg} · Obj{' '}
                        {item.targetWeightKg} ({item.minWeightKg}–{item.maxWeightKg} kg)
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {formatNum(item.totalRolls)} rollos totales
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                      <div>{item.productionArea === 'rebobinado' ? 'Rebobinado' : 'Preestirado'}</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {item.productLineLabel}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-700">
                      <div className="font-medium text-slate-800">{item.motherCoilType}</div>
                      <div className="font-mono tabular-nums text-slate-600 mt-0.5">
                        1 bob. rinde {formatNum(item.rollsPerJumboCoil, 1)} rollos · Consumo{' '}
                        {formatNum(item.exactJumboCoilsNeeded, 2)} · Pedir{' '}
                        {item.netJumboCoilsToRequest}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <span className="font-mono tabular-nums font-bold text-amber-700">
                        {formatNum(item.motherCoilPallets)}
                      </span>
                      <span className="block text-[11px] font-mono text-slate-500">
                        {item.netJumboCoilsToRequest} bob. ({item.jumboCoilsPerPallet}/tar.)
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-700">
                      {item.usesCore ? (
                        <div>
                          <div>{item.coreDescription}</div>
                          <div className="font-mono tabular-nums text-slate-500 mt-0.5">
                            Ø int. {item.coreInnerDiameterInches}&quot; · Pedir{' '}
                            {formatNum(item.netCoresToRequest)} pzas ({item.coresPerSupplyPallet}
                            /tar.)
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500 italic">No usa centros</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {item.usesCore ? formatNum(item.corePallets) : '0'}
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs whitespace-nowrap">
                      <div className="font-mono tabular-nums font-semibold text-slate-900">
                        {item.surplusClosedJumboCoils} bob. cerradas
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        {item.jumboCalcMode === 'peso_tarima'
                          ? item.surplusPartialJumboKg > 0
                            ? `+${formatNum(item.surplusPartialJumboKg, 1)} kg`
                            : '0 kg'
                          : item.surplusPartialJumboFeet > 0
                            ? `+${formatNum(item.surplusPartialJumboFeet)} ft`
                            : '0 ft'}
                        {item.usesCore ? ` · ${formatNum(item.surplusCoresForNextShift)} ctos` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {formatNum(item.clientPallets)}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {item.rollsPerClientPallet}/tar. · {item.palletDimLabel}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {LIMITING_LABEL[item.clientLimitingFactor]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 text-sm font-bold text-slate-900">
                  <td className="py-3.5 px-4" colSpan={2}>
                    Total general{' '}
                    {config.packingMode === 'consolidado' ? '(consolidado)' : '(por partida)'}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-slate-700">
                    Exacto {formatNum(summary.totalExactMotherCoils, 2)} · Pedir{' '}
                    {formatNum(summary.totalNetMotherCoilsToRequest)} bob.
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-amber-700">
                    {formatNum(summary.totalMotherCoilPallets)}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-normal text-slate-600">
                    {formatNum(summary.totalNetCoresToRequest)} centros a pedir
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                    {formatNum(summary.totalCorePallets)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-xs font-mono tabular-nums">
                    {summary.totalSurplusClosedJumboCoils} bob. ·{' '}
                    {formatNum(summary.totalSurplusCoresForNextShift)} ctos
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {formatNum(summary.totalClientPallets)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
