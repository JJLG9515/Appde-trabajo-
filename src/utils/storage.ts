import { DEFAULT_PALLET_CONFIG } from '../data/defaults';
import type { PalletConfig, SavedOrder } from '../types/pallet';

const CONFIG_STORAGE_KEY = 'tarimas_stretch_config_v4';
const ORDERS_STORAGE_KEY = 'tarimas_stretch_orders_v4';

export function loadPalletConfig(): PalletConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_PALLET_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PalletConfig>;
    return { ...DEFAULT_PALLET_CONFIG, ...parsed };
  } catch {
    return DEFAULT_PALLET_CONFIG;
  }
}

export function savePalletConfig(config: PalletConfig): void {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignorar errores de cuota
  }
}

export function loadSavedOrders(): SavedOrder[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedOrder[]) : [];
  } catch {
    return [];
  }
}

export function persistSavedOrders(orders: SavedOrder[]): void {
  try {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignorar errores de cuota
  }
}
