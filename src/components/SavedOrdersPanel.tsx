import { FolderOpen, Trash2 } from 'lucide-react';
import type { SavedOrder } from '../types/pallet';

interface SavedOrdersPanelProps {
  orders: SavedOrder[];
  onLoadOrder: (order: SavedOrder) => void;
  onDeleteOrder: (id: string) => void;
}

/**
 * Historial de órdenes guardadas localmente en el dispositivo (localStorage).
 */
export function SavedOrdersPanel({
  orders,
  onLoadOrder,
  onDeleteOrder,
}: SavedOrdersPanelProps) {
  return (
    <section aria-labelledby="saved-orders-heading" className="space-y-4">
      <div>
        <h2 id="saved-orders-heading" className="text-lg sm:text-xl font-bold text-slate-900">
          Órdenes guardadas ({orders.length})
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Las órdenes se almacenan en este dispositivo para consultarlas o recalcularlas en
          cualquier momento sin internet.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-900">Aún no hay órdenes guardadas</p>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Captura tu orden de producción y presiona «Guardar orden» para conservar una copia en
            el historial.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orders.map((order) => {
            const title = order.metadata.orderNumber.trim() || 'Orden sin número';
            const savedDate = new Date(order.savedAt).toLocaleString('es-MX', {
              dateStyle: 'medium',
              timeStyle: 'short',
            });

            return (
              <article
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {order.metadata.clientName.trim() || 'Sin cliente'}
                        {' · '}
                        Tarima CC: {(order.metadata.qcPalletLengthMm / 1000).toFixed(2)}×
                        {(order.metadata.qcPalletWidthMm / 1000).toFixed(2)} m
                        {' · '}
                        {savedDate}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                    <div>
                      <div className="text-slate-500">Tar. jumbo</div>
                      <div className="font-mono tabular-nums font-bold text-amber-700">
                        {order.summarySnapshot.totalMotherCoilPallets} ({order.summarySnapshot.totalNetMotherCoilsToRequest ?? order.summarySnapshot.totalMotherCoils} bob.)
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Tar. centros</div>
                      <div className="font-mono tabular-nums font-bold text-slate-900">
                        {order.summarySnapshot.totalCorePallets}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Tar. cliente</div>
                      <div className="font-mono tabular-nums font-bold text-slate-900">
                        {order.summarySnapshot.totalClientPallets}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onLoadOrder(order)}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <FolderOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <span>Cargar orden</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteOrder(order.id)}
                    aria-label={`Eliminar orden ${title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 min-h-[44px] text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Eliminar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
