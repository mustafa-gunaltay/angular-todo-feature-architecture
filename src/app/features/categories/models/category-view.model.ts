import { LightProfileModel } from '../../profile/models/light-profile.model';

/**
 * Backend'den dönen Category View Model
 * Get All Categories endpoint'inden dönen kategori yapısı
 */
export interface CategoryViewModel {
  /**
   * Kategorinin benzersiz ID'si
   */
  id: number;

  /**
   * Kategori adı
   */
  name: string;

  /**
   * Kategori açıklaması
   */
  description: string;

  /**
   * Bu kategoriye ait toplam task sayısı
   */
  taskCount: number;

  /**
   * Kategoriyi oluşturan kullanıcı bilgileri
   */
  user: LightProfileModel;

  /**
   * Kategorinin oluşturulma tarihi
   * ISO 8601 formatında string olarak gelir
   */
  createdAt: string;

  /**
   * Kategorinin son güncellenme tarihi
   * Güncellenmediyse null olabilir
   */
  updatedAt: string | null;
}

/**
 * CategoryViewModel yardımcı fonksiyonları
 */
export class CategoryViewModelHelper {
  /**
   * ISO string tarihini Date objesine çevirir
   */
  static parseCreatedAt(category: CategoryViewModel): Date {
    return new Date(category.createdAt);
  }

  /**
   * ISO string tarihini Date objesine çevirir
   * Null ise undefined döner
   */
  static parseUpdatedAt(category: CategoryViewModel): Date | undefined {
    return category.updatedAt ? new Date(category.updatedAt) : undefined;
  }

  /**
   * Kategori güncellenmiş mi kontrol eder
   */
  static isUpdated(category: CategoryViewModel): boolean {
    return category.updatedAt !== null;
  }

  /**
   * Kategorinin task sayısını insan okunabilir formatta döner
   */
  static getTaskCountText(category: CategoryViewModel): string {
    if (category.taskCount === 0) return 'Görev yok';
    if (category.taskCount === 1) return '1 görev';
    return `${category.taskCount} görev`;
  }
}

