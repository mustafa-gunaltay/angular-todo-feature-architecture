// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component, inject } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
import { CommonModule } from '@angular/common';

// ============================================================================
// NG-ZORRO IMPORTS
// ============================================================================
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { NzButtonModule } from 'ng-zorro-antd/button';

// ============================================================================
// CORE SERVICES
// ============================================================================
import { LoggerService } from '../../../../core/logging';

/**
 * Profile Delete Confirmation Modal Component
 * 
 * Bu modal kullanıcının hesabını silmeden önce onay alır.
 * Self-contained pattern: Kendi butonlarını ve mantığını yönetir.
 * 
 * Özellikler:
 * - Silme işleminin sonuçlarını açıkça gösterir
 * - Kullanıcı email'ini gösterir
 * - Geri alınamaz işlem uyarısı yapar
 * - NZ_MODAL_DATA ile parent'tan veri alır
 * - NzModalRef ile kendi close/confirm davranışını yönetir
 * - onConfirm callback ile parent'a sonuç bildirir
 * 
 * Kullanım:
 * ```typescript
 * const modalRef = this.modal.create({
 *   nzTitle: 'Hesap Silme Onayı',
 *   nzContent: ProfileDeleteConfirmModalComponent,
 *   nzData: { 
 *     email: 'user@example.com',
 *     userId: 1008,
 *     onConfirm: (userId: number, email: string) => {
 *       // Silme işlemini başlat
 *       this.performDelete(userId, email);
 *     }
 *   },
 *   nzFooter: null // Footer'ı component içinde yönetiyoruz
 * });
 * ```
 */
@Component({
  selector: 'app-profile-delete-confirm-modal',
  standalone: true,
  imports: [CommonModule, NzButtonModule],
  templateUrl: './profile-delete-confirm-modal.component.html',
  styleUrls: ['./profile-delete-confirm-modal.component.css']
})
export class ProfileDeleteConfirmModalComponent {
  /**
   * Modal'a parent component'ten gelen data
   * NZ_MODAL_DATA injection token ile alınır
   * 
   * Beklenen format:
   * {
   *   email: string,
   *   userId: number,
   *   onConfirm: (userId: number, email: string) => void
   * }
   */
  readonly data: {
    email: string;
    userId: number;
    onConfirm: (userId: number, email: string) => void; // parentdan gelecek olan fonksiyon referansı
  } = inject(NZ_MODAL_DATA);

  /**
   * Modal referansı - Modal'ı kapatmak için kullanılır
   */
  private readonly modalRef = inject(NzModalRef);

  /**
   * Logger servisi
   */
  private readonly logger = inject(LoggerService);

  /**
   * İptal butonu tıklandığında
   * Modal'ı kapatır
   */
  onCancel(): void {
    this.logger.debug('Hesap silme işlemi iptal edildi', { userId: this.data.userId }, 'ProfileDeleteConfirmModalComponent');
    this.modalRef.close();
  }

  /**
   * Modal üstünde Onayla butonu tıklandığında cagrılır
   */
  onModalConfirm(): void {
    this.logger.debug('Hesap silme onaylandı', { userId: this.data.userId, email: this.data.email });
    
    
    // this.data.onConfirm = Parent'dan gelecek olan fonksiyon referansı
    if (this.data.onConfirm) {
      // Parent component'te tanimli arrow function'ı çağır
      this.data.onConfirm(this.data.userId, this.data.email);
    }
    
    // Modal'ı kapat
    this.modalRef.close();
  }
}
