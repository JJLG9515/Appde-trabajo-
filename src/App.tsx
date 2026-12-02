import { useEffect, useMemo, useState } from 'react';
import { BreakdownTable } from './components/BreakdownTable';
import { Header, type ActiveTab, type MobileSubTab } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OrderMetadataForm, QcObservationsForm } from './components/OrderMetadataForm';
import { ParametersPanel } from './components/ParametersPanel';
import { PrintSheet } from './components/PrintSheet';
import { ProductListEditor } from './components/ProductListEditor';
import { ResultsSummary } from './components/ResultsSummary';
import { SavedOrdersPanel } from './components/SavedOrdersPanel';
import {
  DEFAULT_PALLET_CONFIG,
  EXAMPLE_ORDER_METADATA,
  EXAMPLE_PRODUCTS,
  createEmptyMetadata,
  createEmptyProduct,
} from './data/defaults';
import type {
  OrderMetadata,
  PalletConfig,
  ProductCalculationResult,
  ProductItem,
  SavedOrder,
} from './types/pallet';
import {
  buildOrderCsv,
  buildOrderTextSummary,
  calculateOrderSummary,
} from './utils/palletCalculator';
import {
  loadPalletConfig,
  loadSavedOrders,
  persistSavedOrders,
  savePalletConfig,
} from './utils/storage';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Aplicación principal híbrida (Web + Capacitor Android/iOS) para órdenes de Stretch Film.
 */
export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculadora');
  const [mobileTab, setMobileTab] = useState<MobileSubTab>('captura');

  const [config, setConfig] = useState<PalletConfig>(() => loadPalletConfig());
  const [metadata, setMetadata] = useState<OrderMetadata>(() => EXAMPLE_ORDER_METADATA);
  const [products, setProducts] = useState<ProductItem[]>(() => EXAMPLE_PRODUCTS);
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>(() => loadSavedOrders());

  const [justSaved, setJustSaved] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    savePalletConfig(config);
  }, [config]);

  const summary = useMemo(
    () => calculateOrderSummary(products, config, metadata),
    [products, config, metadata]
  );

  const resultsById = useMemo(() => {
    const map = new Map<string, ProductCalculationResult>();
    for (const item of summary.products) {
      map.set(item.productId, item);
    }
    return map;
  }, [summary]);

  const handleSelectDesktopTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'calculadora') setMobileTab('captura');
    if (tab === 'parametros') setMobileTab('parametros');
    if (tab === 'historial') setMobileTab('historial');
  };

  const handleSelectMobileTab = (tab: MobileSubTab) => {
    setMobileTab(tab);
    if (tab === 'captura' || tab === 'resultados') setActiveTab('calculadora');
    if (tab === 'parametros') setActiveTab('parametros');
    if (tab === 'historial') setActiveTab('historial');
  };

  const handleAddProduct = () => {
    const newItem = createEmptyProduct(generateId('sf'));
    setProducts((prev) => [...prev, newItem]);
  };

  const handleUpdateProduct = (id: string, patch: Partial<ProductItem>) => {
    setProducts((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleDuplicateProduct = (id: string) => {
    const source = products.find((p) => p.id === id);
    if (!source) return;
    const copy: ProductItem = {
      ...source,
      id: generateId('sf'),
      codeOrName: source.codeOrName ? `${source.codeOrName} (copia)` : '',
    };
    setProducts((prev) => [...prev, copy]);
  };

  const handleRemoveProduct = (id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSaveOrder = () => {
    const newSaved: SavedOrder = {
      id: generateId('ord'),
      savedAt: new Date().toISOString(),
      metadata: { ...metadata },
      products: products.map((p) => ({ ...p })),
      configSnapshot: { ...config },
      summarySnapshot: summary,
    };

    const nextOrders = [newSaved, ...savedOrders];
    setSavedOrders(nextOrders);
    persistSavedOrders(nextOrders);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  const handleLoadSavedOrder = (order: SavedOrder) => {
    setMetadata({ ...createEmptyMetadata(), ...order.metadata });
    setProducts(order.products.map((p) => ({ ...createEmptyProduct(p.id), ...p })));
    setConfig({ ...DEFAULT_PALLET_CONFIG, ...order.configSnapshot });
    setActiveTab('calculadora');
    setMobileTab('captura');
  };

  const handleDeleteSavedOrder = (id: string) => {
    const nextOrders = savedOrders.filter((o) => o.id !== id);
    setSavedOrders(nextOrders);
    persistSavedOrders(nextOrders);
  };

  const handleClearOrder = () => {
    setMetadata(createEmptyMetadata());
    setProducts([createEmptyProduct(generateId('sf'))]);
  };

  const handleLoadExample = () => {
    setMetadata(EXAMPLE_ORDER_METADATA);
    setProducts(EXAMPLE_PRODUCTS);
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_PALLET_CONFIG);
  };

  const handleExportCsv = () => {
    const csvContent = buildOrderCsv(metadata, summary, config);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const fileOrder = (metadata.orderNumber || 'orden-stretch-film')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_');

    const link = document.createElement('a');
    link.href = url;
    link.download = `tarimas_${fileOrder}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopySummary = async () => {
    const text = buildOrderTextSummary(metadata, summary);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectDesktopTab}
        savedCount={savedOrders.length}
        onSaveOrder={handleSaveOrder}
        justSaved={justSaved}
      />

      <main className="no-print flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 lg:pb-12">
        {activeTab === 'calculadora' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  Surtido de Bobinas Jumbo, Centros y Tarimas
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Diferencia la materia prima que alimenta la máquina (bobinas jumbo de 18/tarima y
                  centros de cartón) de los sub-rollos terminados en tarima para el cliente.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div
                className={`lg:col-span-7 space-y-6 ${
                  mobileTab === 'captura' ? 'block' : 'hidden lg:block'
                }`}
              >
                <OrderMetadataForm metadata={metadata} onChange={setMetadata} />
                <ProductListEditor
                  products={products}
                  resultsById={resultsById}
                  onAddProduct={handleAddProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onDuplicateProduct={handleDuplicateProduct}
                  onRemoveProduct={handleRemoveProduct}
                />
                <QcObservationsForm metadata={metadata} onChange={setMetadata} />
              </div>

              <div
                className={`lg:col-span-5 lg:sticky lg:top-22 ${
                  mobileTab === 'resultados' ? 'block' : 'hidden lg:block'
                }`}
              >
                <ResultsSummary
                  metadata={metadata}
                  summary={summary}
                  config={config}
                  onPrint={handlePrint}
                  onExportCsv={handleExportCsv}
                  onCopySummary={handleCopySummary}
                  copiedSummary={copiedSummary}
                  onClearOrder={handleClearOrder}
                  onLoadExample={handleLoadExample}
                />
              </div>
            </div>

            <div className={mobileTab === 'resultados' ? 'block' : 'hidden lg:block'}>
              <BreakdownTable summary={summary} config={config} metadata={metadata} />
            </div>
          </div>
        )}

        {activeTab === 'parametros' && (
          <ParametersPanel
            config={config}
            metadata={metadata}
            onChange={setConfig}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {activeTab === 'historial' && (
          <SavedOrdersPanel
            orders={savedOrders}
            onLoadOrder={handleLoadSavedOrder}
            onDeleteOrder={handleDeleteSavedOrder}
          />
        )}
      </main>

      <MobileBottomNav
        activeMobileTab={mobileTab}
        onSelectMobileTab={handleSelectMobileTab}
        totalCombinedPallets={summary.totalSupplyPallets}
        savedCount={savedOrders.length}
      />

      <PrintSheet metadata={metadata} summary={summary} config={config} />
    </div>
  );
}
