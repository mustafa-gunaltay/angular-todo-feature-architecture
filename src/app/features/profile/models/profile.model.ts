/**
 * Backend'den dönen User View Model
 * Get User endpoint'inden dönen kullanıcı yapısı
 */
export interface ProfileModel {
  /**
   * Kullanıcının benzersiz ID'si
   */
  id: number;

  /**
   * Kullanıcı email adresi
   */
  email: string;

  /**
   * Kullanıcının oluşturulma tarihi
   * ISO 8601 formatında string olarak gelir
   */
  createdAt: string;

  /**
   * Kullanıcının son güncellenme tarihi
   * Güncellenmediyse null olabilir
   */
  updatedAt: string | null;

  /**
   * Kullanıcının toplam task sayısı
   */
  taskCount: number;
}




/**
 * ProfileModel yardımcı fonksiyonları
 */
export class ProfileModelHelper {
  /**
   * ISO string tarihini Date objesine çevirir
   */
  static parseCreatedAt(profile: ProfileModel): Date {
    return new Date(profile.createdAt);
  }

  /**
   * ISO string tarihini Date objesine çevirir
   * Null ise undefined döner
   */
  static parseUpdatedAt(profile: ProfileModel): Date | undefined {
    return profile.updatedAt ? new Date(profile.updatedAt) : undefined;
  }

  /**
   * Profil güncellenmiş mi kontrol eder
   */
  static isUpdated(profile: ProfileModel): boolean {
    return profile.updatedAt !== null;
  }

  /**
   * Kullanıcının task sayısını insan okunabilir formatta döner
   */
  static getTaskCountText(profile: ProfileModel): string {
    if (profile.taskCount === 0) return 'Henüz görev yok';
    if (profile.taskCount === 1) return '1 görev';
    return `${profile.taskCount} görev`;
  }

}



