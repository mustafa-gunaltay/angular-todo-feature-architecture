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
// switchMap: Bir Observable'ın değerini kullanarak başka bir Observable'a geçiş yapar
import { combineLatest, throwError } from 'rxjs';
// catchError: Observable içinde hata yakalama
// takeUntilDestroyed: Component destroy olunca otomatik unsubscribe
// filter: Observable stream'ini filtreler
// switchMap: Inner Observable'a geçiş yapar (önceki istekleri iptal eder)
import { catchError, filter, switchMap } from 'rxjs/operators';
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
// UserService: Kullanıcı bilgileri (currentUser observable, userId, email)
// UserInfo: Kullanıcı model tipi
import { UserService } from '../../../../core/auth/services/user.service';
import { UserInfo } from '../../../user/models/user.model';

// ============================================================================
// CORE IMPORTS
// ============================================================================
// Errors: ListErrorsComponent ile uyumlu hata modeli
import { Errors } from '../../../../core/models/errors.model';
// LoadingState: Merkezi loading state enum'u
import { LoadingState } from '../../../../core/models/loading-state.model';
// LoggerService: Merkezi loglama servisi
import { LoggerService } from '../../../../core/logging';
// ErrorHandlerService: Merkezi error handling servisi
import { ErrorHandlerService } from '../../../../core/error-handling';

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
  loadingState: LoadingState = LoadingState.NOT_LOADED;
  deleteState: LoadingState = LoadingState.NOT_LOADED;
  // LoadingState enum'unu template'te kullanmak için expose et
  readonly LoadingState = LoadingState;
  
  // ERROR STATE: Hata yönetimi (ListErrorsComponent ile uyumlu)
  errors: Errors | null = null;
  
  // ==========================================================================
  // LIFECYCLE & DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu ile DI (Constructor yerine)
  private readonly categoryService = inject(CategoryService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);
  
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
   * switchMap: currentUser değiştiğinde kategorileri otomatik yeniden yükler
   * takeUntilDestroyed: Component destroy olunca otomatik unsubscribe
   * 
   * Pattern: Reactive User State Management with switchMap
   * - currentUser observable'ına subscribe edilir
   * - filter ile null değerler engellenir (logout durumu)
   * - switchMap ile userId kullanılarak kategoriler yüklenir
   * - User değiştiğinde (login/logout) otomatik olarak kategoriler güncellenir
   * 
   * Avantajlar:
   * - Daha temiz ve okunabilir kod
   * - Nested subscribe'dan kaçınır
   * - User değiştiğinde eski kategori istekleri otomatik iptal edilir
   */
  private loadData(): void {
    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.userService.currentUser
      .pipe(
        // currentUser her degistiginde null mi diye kontrol et 
        // (herhangi bir kullanici login degilse ayni null'sa) ise 
        // kategorileri temizle
        filter((user) => {
          // Kullanıcı yoksa (logout durumu) kategorileri temizle
          if (!user) {
            this.logger.warn('Kullanıcı bilgisi yok, kategoriler temizleniyor', {}, 'CategoryListComponent');
            this.categories = [];
            this.currentUser = null;
            this.loadingState = LoadingState.NOT_LOADED;
          }
          return !!user; // Sadece user varsa devam et
        }),
        // currentUser her değiştiğinde currentUser seklinde akan stream'i 
        // "this.categoryService.getCategoriesByUserId(currentUser.id)" den
        // donen stream ile degistir. 
        // Eski currentUser stream'i iptal edilir ve yerine 
        // yeni kategori stream'i gelerek stream devam eder
        // Ornegin catchError kategori stream'inden gelen hatalari yakalar
        switchMap((currentUser) => {
          // currentUser state'ini güncelle
          this.currentUser = currentUser;
          
          this.logger.debug('CurrentUser alındı, kategoriler yükleniyor', { 
            userId: currentUser.id, 
            email: currentUser.email 
          }, 'CategoryListComponent');
          
          // userId ile kategorileri yükle
          return this.categoryService.getCategoriesByUserId(currentUser.id);
        }),
        catchError((err) => {
          this.logger.error('Veri yükleme hatası', { error: err }, 'CategoryListComponent');
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (categories) => {
          this.logger.info('Veriler başarıyla yüklendi', { 
            count: categories.length,
            userId: this.currentUser?.id 
          }, 'CategoryListComponent');
          
          this.categories = categories;
          this.loadingState = LoadingState.LOADED;
        },
        error: (error) => {
          this.logger.error('Subscribe error', { error }, 'CategoryListComponent');
          this.loadingState = LoadingState.NOT_LOADED;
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
   * deleteState ile UI feedback sağlanır
   * 
   * Pattern: Optimistic Update
   * - Kullanıcıya onay sorar
   * - deleteState=LOADING (loading state)
   * - Backend'e DELETE isteği gönderir
   * - Başarılı: Listeden çıkarır (filter)
   * - Hatalı: Error mesajı gösterir
   */
  deleteCategory(category: CategoryViewModel): void {
    // Onay dialogu
    if (!confirm(`"${category.name}" kategorisini silmek istediğinizden emin misiniz?`)) {
      return;
    }
    
    this.deleteState = LoadingState.LOADING;
    this.errors = null; // Önceki hataları temizle
    
    this.categoryService.deleteCategory(category.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.logger.info('Kategori başarıyla silindi', { categoryId: category.id, categoryName: category.name }, 'CategoryListComponent');
          
          // Optimistic update: Listeden çıkar
          // Backend'e tekrar istek atmadan UI'ı güncelle
          this.categories = this.categories.filter(c => c.id !== category.id);
          
          this.deleteState = LoadingState.LOADED;
          
          // Opsiyonel: Başarı mesajı göster
          // this.successMessage = `"${category.name}" kategorisi silindi`;
        },
        error: (error) => {
          this.logger.error('Kategori silme hatası', { error, categoryId: category.id, categoryName: category.name }, 'CategoryListComponent');
          
          // Hata mesajını state'e kaydet (UI'da gösterilecek)
          this.errors = this.errorHandler.handleHttpError(error);
          this.deleteState = LoadingState.NOT_LOADED;
          
          // Opsiyonel: Liste yenilenmeli mi?
          // Eğer backend'de bir değişiklik olduysa:
          // this.loadData();
        }
      });
  }
}
