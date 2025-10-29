import { Injectable } from '@angular/core';
import { LogEntry } from '../models/log-entry.model';
import { LogLevel } from '../models/log-level.enum';
import { loggerConfig } from '../config/logger.config';
import { ConsoleLoggerService } from './console-logger.service';

/**
 * Merkezi logger servisi (Facade Pattern)
 * 
 * @description
 * Uygulamanın tüm loglama işlemlerini yöneten ana servis.
 * Component ve servisler sadece bu servisi inject ederek kullanır.
 * 
 * Sorumlulukları:
 * ✅ Public API sağlama (debug, info, warn, error)
 * ✅ Log seviyesi kontrolü (environment'a göre)
 * ✅ LogEntry objesi oluşturma
 * ✅ Source tracking (hangi service'ten geldi)
 * ✅ Strategy'lere delege etme (ConsoleLogger, FileLogger vb.)
 * 
 * Sorumlu olmadığı şeyler:
 * ❌ Console API kullanımı (ConsoleLoggerService yapar)
 * ❌ Formatlama/renklendirme (Strategy'ler yapar)
 * ❌ Platform-specific implementasyon detayları
 * 
 * @example
 * // Constructor injection:
 * constructor(private logger: LoggerService) {}
 * 
 * // Kullanım:
 * this.logger.debug('Token alındı', { token: 'abc123' });
 * this.logger.info('Kategori yüklendi', { count: 5 });
 * this.logger.warn('Deprecated metod kullanıldı');
 * this.logger.error('API hatası', { error });
 */
@Injectable({
  providedIn: 'root'
})
export class LoggerService {

  constructor(
    private consoleLogger: ConsoleLoggerService
  ) {}

  /**
   * DEBUG seviyesinde log yazar
   * 
   * @description
   * En detaylı log seviyesi. Sadece development environment'ta yazılır.
   * Hassas veriler (token, password, request body) burada loglanabilir.
   * 
   * @param message - Log mesajı
   * @param data - Opsiyonel veri (obje, array vb.)
   * @param source - Hangi service/component'ten geldiği (opsiyonel)
   * 
   * @example
   * this.logger.debug('JWT token alındı', { token: 'eyJhbG...' }, 'AuthService');
   * this.logger.debug('Request body:', { body: requestData });
   */
  debug(message: string, data?: any, source?: string): void {
    this.log(LogLevel.DEBUG, message, data, source);
  }

  /**
   * INFO seviyesinde log yazar
   * 
   * @description
   * Genel bilgilendirme mesajları için kullanılır.
   * Başarılı işlemler, veri yükleme gibi durumlar.
   * 
   * @param message - Log mesajı
   * @param data - Opsiyonel veri
   * @param source - Hangi service/component'ten geldiği (opsiyonel)
   * 
   * @example
   * this.logger.info('Kategoriler yüklendi', { count: 10 }, 'CategoryService');
   * this.logger.info('Kullanıcı giriş yaptı', { userId: 123 });
   */
  info(message: string, data?: any, source?: string): void {
    this.log(LogLevel.INFO, message, data, source);
  }

  /**
   * WARN seviyesinde log yazar
   * 
   * @description
   * Uyarı mesajları için kullanılır.
   * Deprecated metodlar, eksik data, beklenmeyen durumlar.
   * 
   * @param message - Log mesajı
   * @param data - Opsiyonel veri
   * @param source - Hangi service/component'ten geldiği (opsiyonel)
   * 
   * @example
   * this.logger.warn('Response başarılı ama value yok', { response });
   * this.logger.warn('Deprecated metod kullanıldı: getOldData()');
   */
  warn(message: string, data?: any, source?: string): void {
    this.log(LogLevel.WARN, message, data, source);
  }

  /**
   * ERROR seviyesinde log yazar
   * 
   * @description
   * Hata mesajları için kullanılır.
   * Catch blokları, API hataları, kritik durumlar.
   * 
   * @param message - Log mesajı
   * @param data - Opsiyonel veri (genellikle error objesi)
   * @param source - Hangi service/component'ten geldiği (opsiyonel)
   * 
   * @example
   * this.logger.error('API hatası', { error, endpoint: '/categories' }, 'CategoryService');
   * this.logger.error('Kategori silinemedi', { categoryId, error });
   */
  error(message: string, data?: any, source?: string): void {
    this.log(LogLevel.ERROR, message, data, source);
  }

  /**
   * Ana log metodu (private)
   * 
   * @description
   * - Log seviyesi kontrolü yapar
   * - LogEntry objesi oluşturur
   * - Strategy'lere delege eder
   * 
   * @param level - Log seviyesi
   * @param message - Log mesajı
   * @param data - Opsiyonel veri
   * @param source - Source bilgisi
   */
  private log(level: LogLevel, message: string, data?: any, source?: string): void {
    // ✅ BUSINESS LOGIC: Log seviyesi kontrolü
    if (!this.shouldLog(level)) {
      return; // Bu seviye yazılmamalı (örn: prod'da DEBUG)
    }

    // ✅ DATA TRANSFORMATION: LogEntry objesi oluştur
    const entry: LogEntry = {
      level,
      message,
      data,
      source,
      timestamp: new Date()
    };

    // ✅ ORCHESTRATION: Strategy'lere delege et
    if (loggerConfig.enableConsole) {
      this.consoleLogger.log(entry);
    }

    // Future: Diğer strategy'ler
    // if (loggerConfig.enableServer) {
    //   this.serverLogger.log(entry);
    // }
  }

  /**
   * Log seviyesi kontrolü
   * 
   * @description
   * Verilen log seviyesinin yazılıp yazılmayacağına karar verir.
   * Environment'tan gelen minLevel ile karşılaştırır.
   * 
   * @param level - Kontrol edilecek log seviyesi
   * @returns Log yazılmalı mı?
   * 
   * @example
   * // Development (minLevel = DEBUG):
   * shouldLog(LogLevel.DEBUG)  // true
   * shouldLog(LogLevel.INFO)   // true
   * shouldLog(LogLevel.WARN)   // true
   * shouldLog(LogLevel.ERROR)  // true
   * 
   * // Production (minLevel = WARN):
   * shouldLog(LogLevel.DEBUG)  // false (yazılmaz)
   * shouldLog(LogLevel.INFO)   // false (yazılmaz)
   * shouldLog(LogLevel.WARN)   // true
   * shouldLog(LogLevel.ERROR)  // true
   */
  private shouldLog(level: LogLevel): boolean {
    return level >= loggerConfig.minLevel;
  }
}
