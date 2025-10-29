import { LogLevel } from './log-level.enum';

/**
 * Log entry model - Her log mesajının yapısı
 * 
 * @interface LogEntry
 * @description
 * LoggerService tarafından oluşturulur ve strategy'lere (ConsoleLogger, FileLogger vb.) iletilir
 * 
 * @example
 * const entry: LogEntry = {
 *   level: LogLevel.INFO,
 *   message: 'Kategori başarıyla yüklendi',
 *   timestamp: new Date(),
 *   data: { categoryCount: 5 },
 *   source: 'CategoryService'
 * };
 */
export interface LogEntry {
  /** Log seviyesi (DEBUG, INFO, WARN, ERROR) */
  level: LogLevel;
  
  /** Log mesajı (ana açıklama) */
  message: string;
  
  /** Log zamanı (ISO 8601 formatında) */
  timestamp: Date;
  
  /** Opsiyonel veri (obje, array, primitive types) */
  data?: any;
  
  /** Hangi service/component'ten geldiği (tracking için) */
  source?: string;
}
