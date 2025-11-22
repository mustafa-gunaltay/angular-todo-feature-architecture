/**
 * Sayfalandırılmış liste modeli
 * Backend'deki PagedList<T> yapısına karşılık gelir
 * 
 * Backend Response Example:
 * {
 *   "pageSize": 5,
 *   "pageNumber": 1,
 *   "totalCount": 13,
 *   "data": [...]
 * }
 */
export interface PagedList<T> {
  /**
   * Sayfa başına gösterilecek öğe sayısı
   */
  pageSize: number;

  /**
   * Mevcut sayfa numarası (1-indexed)
   */
  pageNumber: number;

  /**
   * Toplam öğe sayısı
   */
  totalCount: number;

  /**
   * Mevcut sayfanın verileri
   */
  data: T[];
}

/**
 * PagedList helper fonksiyonları
 * Frontend'de pagination işlemleri için yardımcı metodlar
 */
export class PagedListHelper {
  /**
   * Toplam sayfa sayısını hesaplar
   * @param totalCount - Toplam öğe sayısı
   * @param pageSize - Sayfa başına öğe sayısı
   * @returns Toplam sayfa sayısı
   */
  static getTotalPages(totalCount: number, pageSize: number): number {
    return Math.ceil(totalCount / pageSize);
  }

  /**
   * Önceki sayfa var mı kontrol eder
   * @param pageNumber - Mevcut sayfa numarası
   * @returns true ise önceki sayfa var
   */
  static hasPrevious(pageNumber: number): boolean {
    return pageNumber > 1;
  }

  /**
   * Sonraki sayfa var mı kontrol eder
   * @param pageNumber - Mevcut sayfa numarası
   * @param totalCount - Toplam öğe sayısı
   * @param pageSize - Sayfa başına öğe sayısı
   * @returns true ise sonraki sayfa var
   */
  static hasNext(pageNumber: number, totalCount: number, pageSize: number): boolean {
    return pageNumber < this.getTotalPages(totalCount, pageSize);
  }

  /**
   * Pagination bilgilerini içeren genişletilmiş model oluşturur
   * @param pagedList - Backend'den gelen PagedList
   * @returns Hesaplanmış pagination bilgileri ile birlikte PagedList
   */
  static toExtended<T>(pagedList: PagedList<T>): ExtendedPagedList<T> {
    const totalPages = this.getTotalPages(pagedList.totalCount, pagedList.pageSize);
    const hasPrevious = this.hasPrevious(pagedList.pageNumber);
    const hasNext = this.hasNext(pagedList.pageNumber, pagedList.totalCount, pagedList.pageSize);

    return {
      ...pagedList,
      totalPages,
      hasPrevious,
      hasNext
    };
  }
}

/**
 * Genişletilmiş PagedList modeli
 * Backend'den gelen PagedList + hesaplanmış pagination bilgileri
 * 
 * Frontend'de kullanım için önerilir
 */
export interface ExtendedPagedList<T> extends PagedList<T> {
  /**
   * Toplam sayfa sayısı (hesaplanmış)
   */
  totalPages: number;

  /**
   * Önceki sayfa var mı? (hesaplanmış)
   */
  hasPrevious: boolean;

  /**
   * Sonraki sayfa var mı? (hesaplanmış)
   */
  hasNext: boolean;
}
