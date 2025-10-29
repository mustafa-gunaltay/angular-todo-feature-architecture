// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
// Component: Angular component dekoratörü - Bu sınıfı bir component yapar
// OnInit: Lifecycle hook interface - Component ilk yüklendiğinde çalışacak metodu tanımlar
// DestroyRef: Component lifecycle yönetimi için modern API
// inject: Modern dependency injection fonksiyonu
import { Component, DestroyRef, inject, OnInit } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
// CommonModule: Angular'ın temel direktifleri (ngIf, ngFor, pipes vb.)
import { CommonModule } from '@angular/common';

// ============================================================================
// ANGULAR ROUTER IMPORTS
// ============================================================================
// Router: Programatik navigation için
// RouterLink: Declarative navigation (template'te routerLink directive)
import { Router, RouterLink } from '@angular/router';

// ============================================================================
// RXJS IMPORTS
// ============================================================================
// combineLatest: Birden fazla Observable'ı paralel olarak çalıştırır
// throwError: Hata fırlatmak için Observable oluşturur
import { combineLatest, throwError } from 'rxjs';
// catchError: Observable içinde hata yakalama
// takeUntilDestroyed: Component destroy olunca otomatik unsubscribe
import { catchError } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

// ============================================================================
// NG-ZORRO (UI LIBRARY) IMPORTS
// ============================================================================
// NzTableModule: Ant Design tablo componenti
import { NzTableModule } from 'ng-zorro-antd/table';
// NzButtonModule: Ant Design buton componenti
import { NzButtonModule } from 'ng-zorro-antd/button';
// NzIconModule: Ant Design icon componenti
import { NzIconModule } from 'ng-zorro-antd/icon';
// NzAlertModule: Ant Design uyarı/hata mesajı componenti
import { NzAlertModule } from 'ng-zorro-antd/alert';
// NzTagModule: Ant Design etiket componenti (görev sayısı için)
import { NzTagModule } from 'ng-zorro-antd/tag';

// ============================================================================
// FEATURE SPECIFIC IMPORTS (Kategori Feature'ına Özgü)
// ============================================================================
// CategoryService: Backend'den kategori verilerini çeken servis
import { CategoryService } from '../../services/category.service';
// CategoryViewModel: Backend'den dönen kategori veri modeli
import { CategoryViewModel } from '../../models/category-view.model';

// ============================================================================
// SHARED/CORE COMPONENT IMPORTS
// ============================================================================
// ListErrorsComponent: Hata gösterim componenti
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';

// ============================================================================
// AUTH IMPORTS
// ============================================================================
// AuthService: Token yönetimi (authentication kontrolü)
// UserService: Kullanıcı bilgileri (userId, email extraction)
// UserInfo: Kullanıcı model tipi
import { AuthService } from '../../../../core/auth/services/auth.service';
import { UserService } from '../../../../core/auth/services/user.service';
import { UserInfo } from '../../../user/models/user.model';

// ============================================================================
// CORE IMPORTS
// ============================================================================
// Errors: ListErrorsComponent ile uyumlu hata modeli
import { Errors } from '../../../../core/models/errors.model';
// LoggerService: Merkezi loglama servisi
import { LoggerService } from '../../../../core/logging';

// ============================================================================
// COMPONENT DECORATOR (Component Tanımlayıcı)
// ============================================================================
// @Component dekoratörü bu sınıfı Angular component'i yapar
// Angular bu metadata'yı kullanarak component'i oluşturur ve yönetir
@Component({
  // ============================================================================
  // SELECTOR: HTML'de nasıl kullanılacağını belirtir
  // ============================================================================
  // Kullanım: <app-category-list></app-category-list>
  selector: 'app-category-list',
  
  // ============================================================================
  // STANDALONE: Bu component bağımsız mı?
  // ============================================================================
  // true: NgModule'e kayıt gerektirmez, kendi başına çalışır
  // Angular 14+ ile gelen modern yaklaşım
  standalone: true,
  
  // ============================================================================
  // IMPORTS: Bu component'in kullanacağı modüller ve diğer component'ler
  // ============================================================================
  // Standalone component'ler bağımlılıklarını kendileri import eder
  imports: [
    CommonModule,           // *ngIf, *ngFor gibi temel direktifler
    RouterLink,             // routerLink directive (declarative navigation)
    NzTableModule,          // <nz-table> componenti
    NzButtonModule,         // <button nz-button> componenti
    NzIconModule,           // Icon gösterimi için
    NzAlertModule,          // <nz-alert> hata mesajı componenti
    NzTagModule,            // <nz-tag> etiket componenti
    ListErrorsComponent     // Hata gösterim componenti
  ],
  
  // ============================================================================
  // TEMPLATE: Component'in HTML şablonu
  // ============================================================================
  // templateUrl: Ayrı bir HTML dosyası kullan
  // Alternatif: template: `<div>...</div>` (inline HTML)
  templateUrl: './category-list.component.html',
  
  // ============================================================================
  // STYLES: Component'in CSS stilleri
  // ============================================================================
  // styleUrls: Ayrı CSS dosyası/dosyaları kullan (array olabilir)
  // Alternatif: styles: [`div { color: red; }`] (inline CSS)
  styleUrls: ['./category-list.component.css']
})
export class CategoryListComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen veriler
  categories: CategoryViewModel[] = [];
  currentUser: UserInfo | null = null;
  
  // UI STATE: Loading/işlem durumları
  loading: boolean = false;
  isDeleting: boolean = false;
  
  // ERROR STATE: Hata yönetimi (ListErrorsComponent ile uyumlu)
  errors: Errors | null = null;
  
  // ==========================================================================
  // LIFECYCLE & DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu ile DI (Constructor yerine)
  private readonly categoryService = inject(CategoryService);
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly logger = inject(LoggerService);
  
  // Memory leak prevention: Component destroy olunca otomatik cleanup
  private readonly destroyRef = inject(DestroyRef);

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  /**
   * Component ilk yüklendiğinde çalışır
   * combineLatest ile paralel veri çekme yapılır
   */
  ngOnInit(): void {
    this.loadData();
  }
  
  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  /**
   * Paralel veri çekme: Categories + CurrentUser
   * combineLatest: Her iki Observable da tamamlanınca subscribe tetiklenir
   * takeUntilDestroyed: Component destroy olunca otomatik unsubscribe
   */
  private loadData(): void {
    this.loading = true;
    this.errors = null;

    // Not: AuthService'te getCurrentUser() metodu yoksa of(null) kullanabilirsiniz
    // import { of } from 'rxjs';
    // combineLatest([this.categoryService.getCategories(), of(null)])
    
    combineLatest([
      this.categoryService.getCategoriesByUserId(this.userService.getUserIdFromToken()!),
      // this.categoryService.getCategoriesByUserId(this.userService.getCurrentUser().id), // ileride seklinde olabilir
    ])
      .pipe(
        catchError((err) => {
          this.logger.error('Veri yükleme hatası', { error: err }, 'CategoryListComponent');
          this.errors = this.handleError(err);
          this.loading = false;
          // Kritik hatalarda ana sayfaya yönlendir (opsiyonel)
          // void this.router.navigate(['/']);
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: ([categories]) => { // , currentUser eklenmeli ileride
          this.logger.info('Veriler başarıyla yüklendi', { count: categories.length }, 'CategoryListComponent');
          
          this.categories = categories;
          // this.currentUser = currentUser;
          this.loading = false;
        },
        error: (error) => {
          // catchError'dan sonra buraya düşme durumu
          this.logger.error('Subscribe error', { error }, 'CategoryListComponent');
          this.loading = false;
        }
      });
  }
  
  /**
   * Kategorileri yeniden yükle (Refresh butonu için)
   * Public metod - template'ten çağrılır
   */
  loadCategories(): void {
    this.loadData();
  }

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================
  
  /**
   * HTTP hatasını kullanıcı dostu mesaja çevir
   */
  private getErrorMessage(error: any): string {
    if (error.status === 0) {
      return 'Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.';
    }
    if (error.status === 401) {
      return 'Yetkilendirme hatası. Token geçersiz veya süresi dolmuş olabilir.';
    }
    if (error.status === 403) {
      return 'Bu kaynağa erişim izniniz yok.';
    }
    if (error.status === 404) {
      return 'API endpoint bulunamadı.';
    }
    if (error.status >= 500) {
      return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
    }
    return error.error?.message || error.message || 'Bilinmeyen bir hata oluştu.';
  }

  /**
   * HTTP hatasını Errors interface'ine dönüştürür
   * Backend'den dönen BaseResponse<T> yapısını parse eder
   * Validation errors veya genel hata mesajlarını ayırır
   */
  private handleError(error: any): Errors {
    this.logger.debug('handleError çağrıldı', { error }, 'CategoryListComponent');
    
    const errors: Errors = {};

    // Backend'den dönen yapılandırılmış hata kontrolü
    if (error.error && typeof error.error === 'object') {
      const backendError = error.error;
      
      // Validation errors var mı?
      if (backendError.errors && typeof backendError.errors === 'object') {
        errors.validationErrors = {};
        Object.keys(backendError.errors).forEach(key => {
          const messages = backendError.errors[key];
          errors.validationErrors![key] = Array.isArray(messages) ? messages : [messages];
        });
      }
      
      // Genel hata mesajı var mı?
      if (backendError.message) {
        errors.errors = [backendError.message];
      }
    }
    
    // Errors boşsa, genel bir hata mesajı ekle
    if (!errors.errors && !errors.validationErrors) {
      errors.errors = [this.getErrorMessage(error)];
    }

    return errors;
  }

  // ==========================================================================
  // USER ACTIONS
  // ==========================================================================
  
  /**
   * Kategori detaylarını göster
   * Router ile detay sayfasına yönlendir
   * 
   * @param category - Detayı gösterilecek kategori
   */
  viewCategory(category: CategoryViewModel): void {
    this.logger.debug('Kategori detayına gidiliyor', { categoryId: category.id, categoryName: category.name }, 'CategoryListComponent');
    
    // Detay sayfasına yönlendir
    void this.router.navigate(['/categories', category.id]);
  }
  
  /**
   * Kategori silme işlemi (CRUD operasyonu)
   * isDeleting flag'i ile UI feedback sağlanır
   * 
   * Pattern: Optimistic Update
   * - Kullanıcıya onay sorar
   * - isDeleting=true (loading state)
   * - Backend'e DELETE isteği gönderir
   * - Başarılı: Listeden çıkarır (filter)
   * - Hatalı: Error mesajı gösterir
   */
  deleteCategory(category: CategoryViewModel): void {
    // Onay dialogu
    if (!confirm(`"${category.name}" kategorisini silmek istediğinizden emin misiniz?`)) {
      return;
    }
    
    this.isDeleting = true;
    this.errors = null; // Önceki hataları temizle
    
    this.categoryService.deleteCategory(category.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.logger.info('Kategori başarıyla silindi', { categoryId: category.id, categoryName: category.name }, 'CategoryListComponent');
          
          // Optimistic update: Listeden çıkar
          // Backend'e tekrar istek atmadan UI'ı güncelle
          this.categories = this.categories.filter(c => c.id !== category.id);
          
          this.isDeleting = false;
          
          // Opsiyonel: Başarı mesajı göster
          // this.successMessage = `"${category.name}" kategorisi silindi`;
        },
        error: (error) => {
          this.logger.error('Kategori silme hatası', { error, categoryId: category.id, categoryName: category.name }, 'CategoryListComponent');
          
          // Hata mesajını state'e kaydet (UI'da gösterilecek)
          this.errors = this.handleError(error);
          this.isDeleting = false;
          
          // Opsiyonel: Liste yenilenmeli mi?
          // Eğer backend'de bir değişiklik olduysa:
          // this.loadData();
        }
      });
  }
}
