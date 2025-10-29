import { Injectable } from '@angular/core';
import { LogEntry } from '../models/log-entry.model';
import { LogLevel } from '../models/log-level.enum';

/**
 * Console'a log yazan strategy servisi
 * 
 * @description
 * - Console'a formatlanmış şekilde log yazar
 * - Emoji ve renklerle log türlerini ayırt eder
 * - LoggerService tarafından kullanılır (dependency)
 * 
 * Sorumlulukları:
 * ✅ Console API ile çalışma (console.log/warn/error)
 * ✅ Mesaj formatlama (emoji, renk, timestamp)
 * ✅ Log seviyesine göre doğru console metodunu seçme
 * 
 * Sorumlu olmadığı şeyler:
 * ❌ Log seviyesi kontrolü (LoggerService yapar)
 * ❌ Environment kontrolü (LoggerService yapar)
 * ❌ LogEntry oluşturma (LoggerService yapar)
 */
@Injectable({
  providedIn: 'root'
})
export class ConsoleLoggerService {

  /**
   * Log entry'yi console'a yazar
   * 
   * @param entry - Yazılacak log entry
   * 
   * @example
   * const entry: LogEntry = {
   *   level: LogLevel.DEBUG,
   *   message: 'Token alındı',
   *   data: { token: 'abc123' },
   *   source: 'AuthService',
   *   timestamp: new Date()
   * };
   * this.log(entry);
   * // Output: 🐛 [DEBUG] [AuthService] [14:30:25] Token alındı { token: 'abc123' }
   */
  log(entry: LogEntry): void {
    const emoji = this.getEmoji(entry.level);
    const levelName = LogLevel[entry.level];
    const time = this.formatTime(entry.timestamp);
    const source = entry.source ? `[${entry.source}]` : '';
    
    // Formatlanmış mesaj
    const formatted = `${emoji} [${levelName}] ${source} [${time}] ${entry.message}`;
    
    // Log seviyesine göre doğru console metodunu kullan
    switch (entry.level) {
      case LogLevel.DEBUG:
      case LogLevel.INFO:
        if (entry.data !== undefined) {
          console.log(formatted, entry.data);
        } else {
          console.log(formatted);
        }
        break;
        
      case LogLevel.WARN:
        if (entry.data !== undefined) {
          console.warn(formatted, entry.data);
        } else {
          console.warn(formatted);
        }
        break;
        
      case LogLevel.ERROR:
        if (entry.data !== undefined) {
          console.error(formatted, entry.data);
        } else {
          console.error(formatted);
        }
        break;
    }
  }

  /**
   * Log seviyesine göre emoji döndürür
   */
  private getEmoji(level: LogLevel): string {
    switch (level) {
      case LogLevel.DEBUG:
        return '🐛';
      case LogLevel.INFO:
        return '🟢';
      case LogLevel.WARN:
        return '⚠️';
      case LogLevel.ERROR:
        return '❌';
      default:
        return '📝';
    }
  }

  /**
   * Timestamp'i HH:mm:ss formatına çevirir
   * 
   * @example
   * formatTime(new Date('2025-10-25T14:30:25'))
   * // Returns: "14:30:25"
   */
  private formatTime(timestamp: Date): string {
    const hours = timestamp.getHours().toString().padStart(2, '0');
    const minutes = timestamp.getMinutes().toString().padStart(2, '0');
    const seconds = timestamp.getSeconds().toString().padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  }
}
