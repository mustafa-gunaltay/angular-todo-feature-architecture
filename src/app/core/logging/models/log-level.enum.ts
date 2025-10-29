/**
 * Log seviyeleri (düşükten yükseğe doğru)
 * 
 * @enum {number}
 * @description
 * - DEBUG: Detaylı debug bilgileri (token, request body vb.) - Sadece development
 * - INFO: Genel bilgilendirme mesajları (işlem başarılı, veri yüklendi)
 * - WARN: Uyarı mesajları (deprecated metod, eksik data)
 * - ERROR: Hata mesajları (catch bloklarında)
 * 
 * @example
 * // Development environment:
 * logLevel: LogLevel.DEBUG  // Tüm loglar görünür
 * 
 * // Production environment:
 * logLevel: LogLevel.WARN   // Sadece WARN ve ERROR görünür
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}
