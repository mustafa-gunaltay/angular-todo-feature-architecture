// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component, DestroyRef, inject, OnInit } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
import { CommonModule } from '@angular/common';

// ============================================================================
// ANGULAR ROUTER IMPORTS
// ============================================================================
import { Router, RouterLink } from '@angular/router';

// ============================================================================
// RXJS IMPORTS
// ============================================================================
import { catchError, throwError } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

// ============================================================================
// NG-ZORRO (UI LIBRARY) IMPORTS
// ============================================================================
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzBreadCrumbModule } from 'ng-zorro-antd/breadcrumb';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { ProfileService } from '../../services/profile.service';
import { ProfileModel, ProfileModelHelper } from '../../models/profile.model';
import { ProfileDeleteConfirmModalComponent } from '../profile-delete-confirm-modal/profile-delete-confirm-modal.component';

// ============================================================================
// SHARED COMPONENTS
// ============================================================================
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';

// ============================================================================
// CORE SERVICES & MODELS
// ============================================================================
import { UserService } from '../../../../core/auth/services/user.service';
import { Errors } from '../../../../core/models/errors.model';
import { LoadingState } from '../../../../core/models/loading-state.model';
import { LoggerService } from '../../../../core/logging';
import { ErrorHandlerService } from '../../../../core/error-handling';

/**
 * Profile Detail Component (Page Component)
 * 
 * Sorumluluklar:
 * - Mevcut kullanıcının profil bilgilerini gösterir
 * - Profil düzenleme sayfasına yönlendirir
 * - Kullanıcı hesabını silme işlemi yapar
 * - Güvenli silme onayı ile kullanıcı deneyimi sağlar
 * 
 * Route: /profile veya /profile/detail
 * 
 * Özellikler:
 * - Current user ID'si otomatik alınır (UserService)
 * - ProfileService.getUserById ile profil yüklenir
 * - Edit Profile butonu ile düzenleme sayfasına geçiş
 * - Delete Profile butonu (sol alt köşe) ile hesap silme
 * - Silme işlemi sonrası otomatik logout ve login'e yönlendirme
 */
@Component({
  selector: 'app-profile-detail',
  standalone: true,
  imports: [
    CommonModule,
    NzCardModule,
    NzButtonModule,
    NzDescriptionsModule,
    NzSpinModule,
    NzAlertModule,
    NzTagModule,
    NzBreadCrumbModule,
    NzModalModule,
    ListErrorsComponent,
    RouterLink
  ],
  templateUrl: './profile-detail.component.html',
  styleUrls: ['./profile-detail.component.css']
})
export class ProfileDetailComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen veri
  profile: ProfileModel | null = null;
  
  // UI STATE: Loading state (LoadingState enum kullanımı)
  loadingState: LoadingState = LoadingState.NOT_LOADED;
  // LoadingState enum'unu template'te kullanabilmek için expose et
  readonly LoadingState = LoadingState;
  
  // ERROR STATE: Hata yönetimi (ListErrorsComponent ile uyumlu)
  errors: Errors | null = null;

  // DELETE STATE: Silme işlemi yükleme durumu
  isDeleting = false;

  
  // ==========================================================================
  // COMPUTED PROPERTIES (Derived State)
  // ==========================================================================
  
  /**
   * Loading durumunu boolean olarak döndürür
   * Template'te kullanım kolaylığı için
   */
  get isLoading(): boolean {
    return this.loadingState === LoadingState.LOADING;
  }

  /**
   * Data yüklü mü kontrolü
   * Template'te kullanım kolaylığı için
   */
  get isLoaded(): boolean {
    return this.loadingState === LoadingState.LOADED;
  }

  /**
   * Henüz yükleme başlamadı mı kontrolü
   */
  get isNotLoaded(): boolean {
    return this.loadingState === LoadingState.NOT_LOADED;
  }

  /**
   * ProfileModelHelper'ı template'te kullanabilmek için expose et
   */
  readonly ProfileHelper = ProfileModelHelper;

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu
  private readonly profileService = inject(ProfileService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly modal = inject(NzModalService);

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  /**
   * Component ilk yüklendiğinde çalışır
   * Mevcut kullanıcının ID'sini alır ve profili yükler
   */
  ngOnInit(): void {
    this.logger.debug('ProfileDetailComponent initialized');
    
    // Mevcut kullanıcının ID'sini al
    const currentUserId = this.userService.getCurrentUserId();
    
    if (!currentUserId) {
      this.logger.error('Kullanıcı ID\'si alınamadı, kullanıcı giriş yapmamış olabilir');
      this.errors = { errors: ['Kullanıcı girişi gerekli. Lütfen giriş yapın.'] };
      // Login sayfasına yönlendir
      setTimeout(() => {
        void this.router.navigate(['/login']);
      }, 2000);
      return;
    }

    this.logger.debug('Current user ID alındı', { userId: currentUserId });
    
    // Profil detayını yükle
    this.loadProfileDetail(currentUserId);
  }

  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  /**
   * Kullanıcı profilini backend'den yükle
   * 
   * @param userId - Kullanıcı ID'si
   */
  private loadProfileDetail(userId: number): void {
    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.debug('Profil detayı yükleniyor', { userId });

    this.profileService.getUserById(userId)
      .pipe(
        catchError((err) => {
          this.logger.error('Profil detay yükleme hatası', { userId, error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (profile) => {
          this.logger.info('Profil detayı başarıyla yüklendi', { profile }, 'ProfileDetailComponent');
          this.profile = profile;
          this.loadingState = LoadingState.LOADED;
        },
        error: (error) => {
          this.logger.error('Subscribe error', { error });
          this.loadingState = LoadingState.NOT_LOADED;
        }
      });
  }

  // ==========================================================================
  // NAVIGATION METHODS
  // ==========================================================================
  
  /**
   * Ana sayfaya geri dön
   */
  goBack(): void {
    this.logger.debug('Ana sayfaya dönülüyor');
    void this.router.navigate(['/']);
  }

  /**
   * Profili düzenleme sayfasına git
   */
  editProfile(): void {
    if (this.profile) {
      this.logger.debug('Profil düzenleme sayfasına git', { userId: this.profile.id });
      void this.router.navigate(['/profile', 'edit']);
    }
  }

  // ==========================================================================
  // DELETE METHODS
  // ==========================================================================
  
  /**
   * Profili sil (Hesabı Sil)
   * 
   * Self-Contained Component Modal Pattern:
   * - Modal component kendi butonlarını ve mantığını yönetir
   * - Callback pattern ile parent'a sonuç bildirilir
   * - Footer null olarak ayarlanır (component içinde yönetiliyor)
   * 
   * Güvenlik:
   * - Modal onay penceresi gösterir
   * - Kullanıcıdan email onayı ister
   * - Silme işlemi sonrası logout yapar
   * - Login sayfasına yönlendirir
   * 
   * Backend:
   * - User silindiğinde ilişkili tüm task'lar ve kategoriler de silinir
   * - Soft delete kullanılır
   * - Transaction içinde gerçekleşir
   */
  deleteProfile(): void {
    if (!this.profile) return;

    const userEmail = this.profile.email;
    const userId = this.profile.id;

    // Self-Contained Component Modal Pattern
    // Modal component kendi footer'ını ve buton mantığını yönetir
    this.modal.create({
      nzTitle: '⚠️ Hesabınızı Silmek İstediğinizden Emin misiniz?',
      nzContent: ProfileDeleteConfirmModalComponent,
      nzData: {
        email: userEmail,
        userId: userId,
        onConfirm: (id: number, email: string) => {
          // Modal'dan onay geldiğinde bu fonksiyon modal component tarafından çalistirilir
          this.performDeleteProfile(id, email); 
        }
      },
      nzWidth: 520,
      nzClosable: true,
      nzMaskClosable: false,
      nzKeyboard: false, // ESC ile kapatmayı engelle
      nzFooter: null // Footer modal component içinde yönetiliyor
    });
  }

  /**
   * Silme işlemini gerçekleştir
   * Modal onayından sonra çağrılır
   */
  private performDeleteProfile(userId: number, userEmail: string): void {
    this.isDeleting = true;
    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.info('Profil siliniyor', { userId, userEmail });

    this.profileService.deleteUserById(userId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (successMessage) => {
          this.isDeleting = false;
          this.logger.info('Profil başarıyla silindi', { userId, message: successMessage });
          
          // Başarı modal'ı göster (NG-Zorro built-in - basit mesaj için ideal)
          this.modal.success({
            nzTitle: '✅ Hesabınız Başarıyla Silindi',
            nzContent: `
              <div style="padding: 8px 0;">
                <p style="margin-bottom: 12px; font-size: 15px;">${successMessage}</p>
                <p style="color: #52c41a; font-weight: 500; margin: 0;">
                  Giriş sayfasına yönlendiriliyorsunuz...
                </p>
              </div>
            `,
            nzOkText: 'Tamam',
            nzOnOk: () => {
              // Logout yap ve login sayfasına yönlendir
              this.logoutAndRedirect();
            }
          });

        },
        error: (error) => {
          this.isDeleting = false;
          this.loadingState = LoadingState.LOADED;
          this.logger.error('Profil silme hatası', { error, userId });
          
          // Hata mesajını al ve göster
          this.errors = this.errorHandler.handleHttpError(error);
          
          // Hata modal'ı göster (NG-Zorro built-in - basit mesaj için ideal)
          const errorMessage = error.message || 'Bilinmeyen bir hata oluştu';
          
          this.modal.error({
            nzTitle: '❌ Hesap Silinemedi',
            nzContent: `
              <div style="padding: 8px 0;">
                <p style="margin-bottom: 12px; font-size: 14px;">
                  Hesabınız silinirken bir hata oluştu:
                </p>
                <div style="background-color: #fff2f0; border-left: 3px solid #ff4d4f; padding: 12px; margin-bottom: 12px; border-radius: 4px;">
                  <p style="color: #ff4d4f; font-weight: 500; margin: 0;">
                    ${errorMessage}
                  </p>
                </div>
                <p style="color: #8c8c8c; font-size: 13px; margin: 0;">
                  Lütfen tekrar deneyin veya destek ekibi ile iletişime geçin.
                </p>
              </div>
            `,
            nzOkText: 'Tamam',
            nzWidth: 480
          });
        }
      });
  }

  /**
   * Logout yap ve login sayfasına yönlendir
   */
  private logoutAndRedirect(): void {
    this.logger.info('Kullanıcı çıkış yapıyor ve login sayfasına yönlendiriliyor');
    
    // UserService.logout metodu zaten token'ı temizler ve login'e yönlendirir
    this.userService.logout(true);
  }
}
