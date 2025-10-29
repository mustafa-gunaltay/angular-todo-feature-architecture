/**
 * Logging module public API
 * 
 * @description
 * Bu dosya logging modülünün dışarıya açık API'sini tanımlar.
 * Component ve servisler sadece buradan import yapar.
 * 
 * @example
 * // ✅ Doğru kullanım:
 * import { LoggerService, LogLevel } from '@core/logging';
 * 
 * // ❌ Yanlış kullanım:
 * import { LoggerService } from '@core/logging/services/logger.service';
 * import { ConsoleLoggerService } from '@core/logging/services/console-logger.service';
 */

// Models
export { LogLevel } from './models/log-level.enum';
export type { LogEntry } from './models/log-entry.model';

// Services (Sadece LoggerService public, ConsoleLoggerService internal)
export { LoggerService } from './services/logger.service';

// Config (Opsiyonel - genellikle internal)
// export { loggerConfig } from './config/logger.config';
