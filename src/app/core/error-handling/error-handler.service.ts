import { Injectable } from '@angular/core';
import { Errors } from '../models/errors.model';

/**
 * Error Handler Service
 * 
 * Merkezi error handling servisi.
 * Tüm HTTP hatalarını Errors interface'ine dönüştürür.
 * 
 * Sorumluluklar:
 * - HTTP error response'larını parse eder
 * - Backend BaseResponse hatalarını işler
 * - Validation errors'ları extract eder
 * - HTTP status code'larını kullanıcı dostu mesajlara çevirir
 * - Component'lerde tekrar eden boilerplate kodu elimine eder
 * 
 * Kullanım:
 * ```typescript
 * constructor(private errorHandler: ErrorHandlerService) {}
 * 
 * this.service.someMethod().subscribe({
 *   error: (error) => {
 *     this.errors = this.errorHandler.handleHttpError(error);
 *   }
 * });
 * ```
 */
@Injectable({
  providedIn: 'root'
})
export class ErrorHandlerService {

  /**
   * HTTP hatasını Errors interface'ine dönüştür
   * 
   * Bu method üç tür hatayı handle eder:
   * 1. Backend BaseResponse validation errors (validationErrors object)
   * 2. Backend BaseResponse general errors (errors array)
   * 3. HTTP status code based errors (0, 400, 401, 404, 500, vb.)
   * 
   * @param error - HTTP error response
   * @returns Errors interface - ListErrorsComponent ile uyumlu format
   */
  handleHttpError(error: any): Errors {
    const errors: Errors = {};

    // Backend BaseResponse hatası mı kontrol et
    if (error.error && typeof error.error === 'object') {
      const backendError = error.error;

      // 1) Validation errors var mı? (hasValidationErrors: true)
      if (backendError.hasValidationErrors && backendError.validationErrors) {
        errors.validationErrors = backendError.validationErrors;
        
        // Validation errors varsa, genel errors'ı da ekle (varsa)
        if (backendError.errors && Array.isArray(backendError.errors) && backendError.errors.length > 0) {
          errors.errors = backendError.errors;
        }
        
        return errors;
      }

      // 2) Genel backend hataları var mı? (isSuccess: false, errors array)
      if (backendError.isSuccess === false && backendError.errors) {
        if (Array.isArray(backendError.errors) && backendError.errors.length > 0) {
          errors.errors = backendError.errors;
          return errors;
        }
      }

      // 3) Backend'den gelen message field'ı
      if (backendError.message && typeof backendError.message === 'string') {
        errors.errors = [backendError.message];
        return errors;
      }
    }

    // HTTP status code'a göre kullanıcı dostu mesaj
    const errorMessage = this.getHttpStatusMessage(error);
    errors.errors = [errorMessage];

    return errors;
  }

  /**
   * HTTP status code'a göre kullanıcı dostu hata mesajı döndür
   * 
   * @param error - HTTP error response
   * @returns Kullanıcı dostu hata mesajı
   */
  private getHttpStatusMessage(error: any): string {
    // Önce error.message varsa onu kullan
    if (error.message && typeof error.message === 'string') {
      return error.message;
    }

    // HTTP status code'a göre mesaj
    switch (error.status) {
      case 0:
        return 'Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.';
      
      case 400:
        return 'Geçersiz veri girdiniz. Lütfen formu kontrol edin.';
      
      case 401:
        return 'Yetkilendirme hatası. Lütfen tekrar giriş yapın.';
      
      case 403:
        return 'Bu işlemi gerçekleştirme yetkiniz yok.';
      
      case 404:
        return 'İstenen kaynak bulunamadı. Kayıt silinmiş veya mevcut olmayabilir.';
      
      case 409:
        return 'Bu kayıt zaten mevcut. Lütfen farklı bir değer deneyin.';
      
      case 500:
        return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
      
      case 502:
        return 'Gateway hatası. Backend servisi yanıt vermiyor.';
      
      case 503:
        return 'Servis geçici olarak kullanılamıyor. Lütfen daha sonra tekrar deneyin.';
      
      case 504:
        return 'Gateway timeout. İstek zaman aşımına uğradı.';
      
      default:
        if (error.status >= 500) {
          return 'Sunucu hatası oluştu. Lütfen daha sonra tekrar deneyin.';
        }
        return 'Bilinmeyen bir hata oluştu.';
    }
  }
}
