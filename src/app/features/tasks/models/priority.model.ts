/**
 * Priority Enum - Backend'deki Priority enum'ına karşılık gelir
 * Task öncelik seviyelerini tanımlar
 */
export enum Priority {
  Low = 0,
  Medium = 1,
  High = 2
}

/**
 * Priority yardımcı fonksiyonları
 */
export class PriorityHelper {
  /**
   * Priority enum değerini insan okunabilir metne çevirir
   */
  static getPriorityText(priority: Priority): string {
    switch (priority) {
      case Priority.Low:
        return 'Düşük';
      case Priority.Medium:
        return 'Orta';
      case Priority.High:
        return 'Yüksek';
      default:
        return 'Bilinmiyor';
    }
  }

  /**
   * Priority'ye göre renk sınıfı döner
   */
  static getPriorityClass(priority: Priority): string {
    switch (priority) {
      case Priority.Low:
        return 'priority-low';
      case Priority.Medium:
        return 'priority-medium';
      case Priority.High:
        return 'priority-high';
      default:
        return '';
    }
  }

  /**
   * Priority'ye göre ng-zorro tag rengi döner
   * Template'te [nzColor] ile kullanılır
   */
  static getPriorityColor(priority: Priority): string {
    switch (priority) {
      case Priority.High:
        return 'red';
      case Priority.Medium:
        return 'orange';
      case Priority.Low:
        return 'blue';
      default:
        return 'default';
    }
  }
}
