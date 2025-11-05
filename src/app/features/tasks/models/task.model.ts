import { LightCategoryModel } from '../../categories/models/light-category.model';
import { Priority } from './priority.model';

/**
 * Backend'den dönen Task View Model
 * TaskItemViewModel'a karşılık gelir
 */
export interface TaskModel {
  /**
   * Task'ın benzersiz ID'si
   */
  id: number;

  /**
   * Task başlığı
   */
  title: string;

  /**
   * Task açıklaması (opsiyonel)
   */
  description: string | null;

  /**
   * Task öncelik seviyesi (Low, Medium, High)
   */
  priority: Priority;

  /**
   * Task'ın tamamlanması gereken tarih (opsiyonel)
   * ISO 8601 formatında string olarak gelir
   */
  dueDate: string | null;

  /**
   * Task'ın tamamlandığı tarih (opsiyonel)
   * ISO 8601 formatında string olarak gelir
   */
  completedAt: string | null;

  /**
   * Task'ın tamamlanıp tamamlanmadığını belirtir
   */
  isCompleted: boolean;

  /**
   * Task'ı oluşturan kullanıcının ID'si (opsiyonel)
   */
  userId: number | null;

  /**
   * Task'ı oluşturan kullanıcının email'i (opsiyonel)
   */
  userEmail?: string | null;
  
  /**
   * Task'ın oluşturulma tarihi
   * ISO 8601 formatında string olarak gelir
   */
  createdAt: string;

  /**
   * Task'ın son güncellenme tarihi (opsiyonel)
   * ISO 8601 formatında string olarak gelir
   */
  updatedAt: string | null;

  /**
   * Task'a ait kategoriler listesi
   */
  categories: LightCategoryModel[];
}

/**
 * TaskModel yardımcı fonksiyonları
 */
export class TaskModelHelper {
  /**
   * ISO string tarihini Date objesine çevirir
   */
  static parseCreatedAt(task: TaskModel): Date {
    return new Date(task.createdAt);
  }

  /**
   * ISO string tarihini Date objesine çevirir
   * Null ise undefined döner
   */
  static parseUpdatedAt(task: TaskModel): Date | undefined {
    return task.updatedAt ? new Date(task.updatedAt) : undefined;
  }

  /**
   * ISO string tarihini Date objesine çevirir
   * Null ise undefined döner
   */
  static parseDueDate(task: TaskModel): Date | undefined {
    return task.dueDate ? new Date(task.dueDate) : undefined;
  }

  /**
   * ISO string tarihini Date objesine çevirir
   * Null ise undefined döner
   */
  static parseCompletedAt(task: TaskModel): Date | undefined {
    return task.completedAt ? new Date(task.completedAt) : undefined;
  }

  /**
   * Task güncellenmiş mi kontrol eder
   */
  static isUpdated(task: TaskModel): boolean {
    return task.updatedAt !== null;
  }

  /**
   * Task'ın son teslim tarihi geçmiş mi kontrol eder
   */
  static isOverdue(task: TaskModel): boolean {
    if (!task.dueDate || task.isCompleted) {
      return false;
    }
    const dueDate = new Date(task.dueDate);
    const now = new Date();
    return dueDate < now;
  }

  /**
   * Task'ın son teslim tarihine kalan süreyi döner
   */
  static getDaysUntilDue(task: TaskModel): number | null {
    if (!task.dueDate) {
      return null;
    }
    const dueDate = new Date(task.dueDate);
    const now = new Date();
    const diffTime = dueDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  /**
   * Kategori isimlerini virgülle ayrılmış string olarak döner
   */
  static getCategoryNames(task: TaskModel): string {
    if (task.categories.length === 0) {
      return 'Kategorisiz';
    }
    return task.categories.map((cat: LightCategoryModel) => cat.name).join(', ');
  }

  /**
   * Task'ın durumunu insan okunabilir formatta döner
   */
  static getStatusText(task: TaskModel): string {
    if (task.isCompleted) {
      return 'Tamamlandı';
    }
    if (this.isOverdue(task)) {
      return 'Gecikmiş';
    }
    return 'Devam Ediyor';
  }

  /**
   * Task'ın durumuna göre renk sınıfı döner
   */
  static getStatusClass(task: TaskModel): string {
    if (task.isCompleted) {
      return 'status-completed';
    }
    if (this.isOverdue(task)) {
      return 'status-overdue';
    }
    return 'status-pending';
  }

  /**
   * Due date'e göre CSS class döner
   * Gecikmiş, yaklaşan veya normal tarih için farklı class'lar
   */
  static getDueDateClass(task: TaskModel): string {
    if (this.isOverdue(task)) {
      return 'overdue-date';
    }
    
    const daysUntilDue = this.getDaysUntilDue(task);
    if (daysUntilDue !== null && daysUntilDue <= 3 && daysUntilDue >= 0) {
      return 'soon-date';
    }
    
    return 'normal-date';
  }
}
