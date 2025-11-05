/**
 * Hafif Kategori Modeli
 * Task içinde gösterilen basit kategori bilgisi
 * Backend'deki CategorySummaryViewModel'a karşılık gelir
 */
export interface LightCategoryModel {
  /**
   * Kategorinin benzersiz ID'si
   */
  id: number;

  /**
   * Kategori adı
   */
  name: string;
}
