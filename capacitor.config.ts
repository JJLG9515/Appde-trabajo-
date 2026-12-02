/**
 * Configuración de Capacitor para compilar la aplicación web (dist/)
 * como app híbrida nativa en Android o iOS desde tu entorno local (userland).
 */

export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    androidScheme?: string;
  };
}

const config: CapacitorConfig = {
  appId: 'com.planta.calculadoratarimas',
  appName: 'Tarimas Stretch Film',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
