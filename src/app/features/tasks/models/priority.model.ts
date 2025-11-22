/**
 * Priority Enum - Backend'deki Priority enum'ına karşılık gelir
 * Task öncelik seviyelerini tanımlar
 * 
 * Backend JsonSerializer ile string olarak serialize eder ("Low", "Medium", "High")
 */
export enum Priority {
  Low = 'Low',
  Medium = 'Medium',
  High = 'High'
}

/**
 * Priority numeric değerleri
 * Backend'e POST/PUT isteklerinde numeric değer göndermek için kullanılır
 */
export enum PriorityNumeric {
  Low = 0,
  Medium = 1,
  High = 2
}

/**
 * Priority yardımcı fonksiyonları
 */
export class PriorityHelper {
  /**
   * Priority string değerini numeric değere çevirir
   * Backend'e POST/PUT isteklerinde kullanılır
   */
  static toNumeric(priority: Priority): PriorityNumeric {
    switch (priority) {
      case Priority.Low:
        return PriorityNumeric.Low;
      case Priority.Medium:
        return PriorityNumeric.Medium;
      case Priority.High:
        return PriorityNumeric.High;
      default:
        return PriorityNumeric.Low;
    }
  }

  /**
   * Priority numeric değerini string değere çevirir
   */
  static fromNumeric(priority: PriorityNumeric): Priority {
    switch (priority) {
      case PriorityNumeric.Low:
        return Priority.Low;
      case PriorityNumeric.Medium:
        return Priority.Medium;
      case PriorityNumeric.High:
        return Priority.High;
      default:
        return Priority.Low;
    }
  }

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
