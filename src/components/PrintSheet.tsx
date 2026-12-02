import type { OrderCalculationSummary, OrderMetadata, PalletConfig } from '../types/pallet';

interface PrintSheetProps {
  metadata: OrderMetadata;
  summary: OrderCalculationSummary;
  config: PalletConfig;
}

/**
 * Vista exclusiva para impresión (@media print).
 * Presenta el surtido a máquina (tarimas de bobinas jumbo y centros),
 * tarimas para cliente y sobrante para entrega al siguiente turno.
 */
export function PrintSheet({ metadata, summary, config }: PrintSheetProps) {
  const palletDimLabel = `${(metadata.qcPalletLengthMm / 1000).toFixed(2)} m × ${(metadata.qcPalletWidthMm / 1000).toFixed(2)} m`;

  return (
    <div className="hidden print:block text-slate-900 text-xs">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3 mb-4">
        <div>
          <h1 className="text-lg font-bold">
            Orden de Surtido Stretch Film — Bobinas Jumbo, Centros y Tarimas
          </h1>
          <p className="text-slate-600 mt-0.5">
            Orden: <strong>{metadata.orderNumber || 'Sin número'}</strong> · Cliente:{' '}
            <strong>{metadata.clientName || 'N/A'}</strong> · Fecha:{' '}
            <strong>{metadata.orderDate || 'N/A'}</strong>
          </p>
        </div>
        <div className="text-right font-mono">
          <div>Tarima CC: {palletDimLabel}</div>
          <div>
            Modo: {config.packingMode === 'separado' ? 'Separado por partida' : 'Consolidado'}
          </div>
          <div>Jumbo estándar: {config.maxMotherCoilsPerPallet} bob/tarima</div>
        </div>
      </div>

      {metadata.qcObservations && (
        <p className="mb-4 text-slate-700 border border-slate-300 p-2 rounded">
          <strong>Observaciones Control de Calidad (CC):</strong> {metadata.qcObservations}
        </p>
      )}

      <div className="grid grid-cols-4 gap-3 mb-4 border border-slate-300 p-3 rounded">
        <div>
          <div className="text-slate-500">Tarimas Bobinas Jumbo</div>
          <div className="text-base font-bold font-mono">{summary.totalMotherCoilPallets} tar.</div>
          <div className="font-mono">{summary.totalNetMotherCoilsToRequest} bob. a pedir</div>
        </div>
        <div>
          <div className="text-slate-500">Tarimas de Centros</div>
          <div className="text-base font-bold font-mono">{summary.totalCorePallets} tar.</div>
          <div className="font-mono">{summary.totalNetCoresToRequest} centros a pedir</div>
        </div>
        <div>
          <div className="text-slate-500">Tarimas para Cliente</div>
          <div className="text-base font-bold font-mono">{summary.totalClientPallets} tar.</div>
          <div className="font-mono">{summary.totalRolls} rollos</div>
        </div>
        <div>
          <div className="text-slate-500">Entrega Sig. Turno</div>
          <div className="text-base font-bold font-mono">
            {summary.totalSurplusClosedJumboCoils} bob. cerradas
          </div>
          <div className="font-mono">{summary.totalSurplusCoresForNextShift} centros</div>
        </div>
      </div>

      <table className="w-full border-collapse border border-slate-300">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-300 p-2 text-left">Producto Cliente (Salida)</th>
            <th className="border border-slate-300 p-2 text-left">Área</th>
            <th className="border border-slate-300 p-2 text-left">Bobina Jumbo (Entrada Máq.)</th>
            <th className="border border-slate-300 p-2 text-right">Tar. Jumbo</th>
            <th className="border border-slate-300 p-2 text-left">Centro (Entrada Máq.)</th>
            <th className="border border-slate-300 p-2 text-right">Tar. Centros</th>
            <th className="border border-slate-300 p-2 text-right">Sobrante Turno</th>
            <th className="border border-slate-300 p-2 text-right">Tar. Cliente (Salida)</th>
          </tr>
        </thead>
        <tbody>
          {summary.products.map((item) => (
            <tr key={item.productId}>
              <td className="border border-slate-300 p-2">
                <div className="font-semibold font-mono">{item.filmMeasureCode}</div>
                <div className="text-[10px] text-slate-600">
                  {item.widthInches}&quot; · Cal. {item.gauge} · {item.feetPerRoll} ft/rollo ·{' '}
                  {item.totalRolls} rollos
                </div>
                <div className="text-[10px] font-mono text-slate-600">
                  Neto {item.netWeightKg} / Bruto {item.weightPerRollKg} / Obj {item.targetWeightKg}{' '}
                  ({item.minWeightKg}–{item.maxWeightKg} kg)
                </div>
              </td>
              <td className="border border-slate-300 p-2">
                <div>{item.productionArea === 'rebobinado' ? 'Rebobinado' : 'Preestirado'}</div>
                <div className="text-[10px] text-slate-600">{item.productLineLabel}</div>
              </td>
              <td className="border border-slate-300 p-2">
                <div>{item.motherCoilType}</div>
                <div className="text-[10px] font-mono">
                  Rinde {item.rollsPerJumboCoil} rollos/bob. · Exacto: {item.exactJumboCoilsNeeded}{' '}
                  · Pedir: {item.netJumboCoilsToRequest} bob.
                </div>
              </td>
              <td className="border border-slate-300 p-2 text-right font-mono font-bold">
                {item.motherCoilPallets}
              </td>
              <td className="border border-slate-300 p-2">
                {item.usesCore ? (
                  <>
                    <div>{item.coreDescription}</div>
                    <div className="text-[10px] font-mono">
                      Ø int. {item.coreInnerDiameterInches}&quot; · {item.netCoresToRequest} pzas
                    </div>
                  </>
                ) : (
                  'No usa centros'
                )}
              </td>
              <td className="border border-slate-300 p-2 text-right font-mono font-bold">
                {item.usesCore ? item.corePallets : 0}
              </td>
              <td className="border border-slate-300 p-2 text-right font-mono">
                {item.surplusClosedJumboCoils} bob. · {item.surplusCoresForNextShift} ctos
              </td>
              <td className="border border-slate-300 p-2 text-right font-mono font-bold">
                {item.clientPallets} ({item.rollsPerClientPallet}/tar. · {item.palletDimLabel})
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
