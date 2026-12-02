import type { OrderMetadata } from '../types/pallet';

interface OrderMetadataFormProps {
  metadata: OrderMetadata;
  onChange: (updated: OrderMetadata) => void;
}

/**
 * Paso 1 de captura: Datos generales de la orden de producción y del cliente.
 * Aparece al inicio de la pantalla antes de capturar las partidas de stretch film.
 */
export function OrderMetadataForm({ metadata, onChange }: OrderMetadataFormProps) {
  const updateField = <K extends keyof OrderMetadata>(field: K, value: OrderMetadata[K]) => {
    onChange({ ...metadata, [field]: value });
  };

  return (
    <section
      aria-labelledby="order-metadata-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
    >
      <div className="pb-4 border-b border-slate-100">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
          Paso 1 · Encabezado
        </div>
        <h2 id="order-metadata-heading" className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
          Datos de la orden y del cliente
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Captura primero el número de orden, nombre del cliente y fecha de producción.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="order-number"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Número de orden
          </label>
          <input
            id="order-number"
            type="text"
            value={metadata.orderNumber}
            onChange={(e) => updateField('orderNumber', e.target.value)}
            placeholder="Ej. OP-2026-0842"
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="client-name"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Cliente
          </label>
          <input
            id="client-name"
            type="text"
            value={metadata.clientName}
            onChange={(e) => updateField('clientName', e.target.value)}
            placeholder="Nombre o razón social"
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="order-date"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Fecha (opcional)
          </label>
          <input
            id="order-date"
            type="date"
            value={metadata.orderDate}
            onChange={(e) => updateField('orderDate', e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono tabular-nums focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Observaciones generales de Control de Calidad (CC), ubicadas después de capturar las partidas.
 */
export function QcObservationsForm({ metadata, onChange }: OrderMetadataFormProps) {
  return (
    <section
      aria-labelledby="qc-observations-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
    >
      <div>
        <label
          id="qc-observations-heading"
          htmlFor="qc-observations"
          className="block text-sm font-bold text-slate-900 mb-1"
        >
          Observaciones de Control de Calidad (CC)
        </label>
        <p className="text-xs text-slate-500 mb-3">
          Indicaciones de empaque, estiba, limpieza de tarimas o entrega al siguiente turno.
        </p>
        <textarea
          id="qc-observations"
          rows={2}
          value={metadata.qcObservations}
          onChange={(e) => onChange({ ...metadata, qcObservations: e.target.value })}
          placeholder="Ej. Usar tarima limpia 1.20 m × 1.20 m sin astillas, verificar peso dentro de tolerancia..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
        />
      </div>
    </section>
  );
}
