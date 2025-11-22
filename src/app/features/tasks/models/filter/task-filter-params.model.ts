import { Priority } from '../priority.model';
import { OrderTaskItemByFilter, OrderType } from './order-task-by-filter.model';

/**
 * Service Katmani Kullanimi icin
 * 
 * Task filtreleme parametreleri
 * Backend'deki GetTaskItemsByFilterQuery'ye karşılık gelir
 * 
 * Query string olarak gönderilir
 */
export interface TaskFilterParams {
  /**
   * Kullanıcı ID'si (zorunlu)
   */
  userId: number;

  /**
   * Tamamlanma durumu filtresi (opsiyonel)
   * - true: Sadece tamamlanmış task'lar
   * - false: Sadece tamamlanmamış task'lar
   * - undefined: Tüm task'lar
   */
  isCompleted?: boolean;

  /**
   * Öncelik filtresi (opsiyonel)
   * - Low, Medium, High
   * - undefined: Tüm öncelikler
   */
  priority?: Priority;

  /**
   * Başlangıç tarihi filtresi (opsiyonel)
   * DueDate >= StartDueDate olan task'lar döner
   */
  startDueDate?: Date;

  /**
   * Bitiş tarihi filtresi (opsiyonel)
   * DueDate <= EndDueDate olan task'lar döner
   */
  endDueDate?: Date;

  /**
   * Sıralama alanı (opsiyonel)
   * Belirtilmezse CreatedAt (Descending) kullanılır
   */
  orderBy?: OrderTaskItemByFilter;

  /**
   * Sayfa başına gösterilecek öğe sayısı (varsayılan: 10)
   * Min: 1, Max: 100
   */
  pageSize?: number;

  /**
   * Sayfa numarası (varsayılan: 1)
   * Min: 1
   */
  pageNumber?: number;

  /**
   * Sıralama yönü (varsayılan: Ascending)
   * - Ascending: Artan
   * - Descending: Azalan
   */
  orderType?: OrderType;
}
