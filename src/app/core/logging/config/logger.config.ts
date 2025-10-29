import { LogLevel } from '../models/log-level.enum';
import { environment } from '../../../../environments/environment';

/**
 * Logger konfigürasyonu
 * 
 * @description
 * Environment'a göre log ayarlarını belirler
 * 
 * Development:
 * - Minimum level: DEBUG (tüm loglar görünür)
 * - Console logging: Aktif
 * 
 * Production:
 * - Minimum level: WARN (sadece WARN ve ERROR görünür)
 * - Console logging: Kapalı (opsiyonel)
 */
export interface LoggerConfig {
  /** Minimum log seviyesi - Bu seviyenin altındaki loglar yazılmaz */
  minLevel: LogLevel;
  
  /** Console'a log yazılsın mı? */
  enableConsole: boolean;
  
  /** Gelecekte: Backend'e log gönderilsin mi? */
  enableServer?: boolean;
}

/**
 * Logger konfigürasyonu
 */
export const loggerConfig: LoggerConfig = {
  minLevel: environment.production ? LogLevel.WARN : LogLevel.DEBUG,
  enableConsole: true, // Her zaman aktif (production'da da hatalar görülmeli)
  enableServer: environment.production // Future: Prod'da backend'e gönder
};
