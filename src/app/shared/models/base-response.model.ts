/**
 * Backend'den dönen standart response yapısı
 * Generic tip ile farklı veri tipleri için kullanılabilir
 * 
 * @template T - Response'un value alanında dönecek veri tipi
 * 
 * @example
 * // Tek bir kategori için
 * BaseResponse<CategoryViewModel>
 * 
 * @example
 * // Kategori listesi için
 * BaseResponse<CategoryViewModel[]>
 * 
 * @example
 * // Login token için
 * BaseResponse<string>
 */
export interface BaseResponse<T = any> {
  /**
   * Response'un içerdiği değer
   * hasValue true ise bu alan dolu gelir
   */
  value?: T;

  /**
   * Value alanının dolu olup olmadığını belirtir
   * true ise value alanı mevcuttur
   */
  hasValue: boolean;

  /**
   * İşlemin başarılı olup olmadığını belirtir
   * true: İşlem başarılı, hasValue kontrolü yapılabilir
   * false: İşlem başarısız, errors veya validationErrors kontrol edilmeli
   */
  isSuccess: boolean;

  /**
   * Genel hata mesajları listesi
   * hasErrors true ise bu liste dolu gelir
   */
  errors: string[];

  /**
   * Validasyon hatalarını içeren obje
   * Key: Field adı (örn: "email", "password")
   * Value: O field için hata mesajları dizisi
   * 
   * @example
   * {
   *   "email": ["Email is required", "Email is not valid"],
   *   "password": ["Password must be at least 8 characters"]
   * }
   */
  validationErrors: Record<string, string[]>;

  /**
   * Başarı mesajları listesi
   * İşlem başarılı olduğunda kullanıcıya gösterilebilecek mesajlar
   */
  successes: string[];

  /**
   * Validasyon hatası olup olmadığını belirtir
   * true ise validationErrors objesi kontrol edilmeli
   */
  hasValidationErrors: boolean;

  /**
   * Genel hata olup olmadığını belirtir
   * true ise errors dizisi kontrol edilmeli
   */
  hasErrors: boolean;
}

/**
 * BaseResponse kullanım yardımcı fonksiyonları
 */
export class BaseResponseHelper {
  /**
   * Response'un başarılı olup olmadığını ve value içerip içermediğini kontrol eder
   */
  static isSuccessWithValue<T>(response: BaseResponse<T>): response is BaseResponse<T> & { value: T } {
    return response.isSuccess && response.hasValue && response.value !== undefined;
  }

  /**
   * Response'dan tüm hata mesajlarını birleştirilmiş string olarak döner
   */
  static getAllErrors(response: BaseResponse<any>): string {
    const errors: string[] = [];

    // Genel hatalar
    if (response.hasErrors && response.errors.length > 0) {
      errors.push(...response.errors);
    }

    // Validasyon hataları
    if (response.hasValidationErrors && response.validationErrors) {
      Object.entries(response.validationErrors).forEach(([field, messages]) => {
        errors.push(...messages.map(msg => `${field}: ${msg}`));
      });
    }

    return errors.join(', ');
  }

  /**
   * Response'dan başarı mesajlarını birleştirilmiş string olarak döner
   */
  static getSuccessMessage(response: BaseResponse<any>): string {
    return response.successes.join(', ');
  }
}
