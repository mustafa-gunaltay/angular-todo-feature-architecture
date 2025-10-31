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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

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

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { CategoryService } from '../../services/category.service';
import { CategoryViewModel } from '../../models/category-view.model';

// ============================================================================
// SHARED COMPONENTS
// ============================================================================
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';

// ============================================================================
// CORE MODELS
// ============================================================================
import { Errors } from '../../../../core/models/errors.model';
import { LoadingState } from '../../../../core/models/loading-state.model';
import { LoggerService } from '../../../../core/logging';
import { ErrorHandlerService } from '../../../../core/error-handling';

/**
 * Category Detail Component (Page Component)
 * 
 * Sorumluluklar:
 * - Route parametresinden kategori ID'sini alır
 * - Backend'den kategori detayını yükler
 * - Kategori bilgilerini gösterir
 * - Geri dön navigasyonu sağlar
 * 
 * Route: /categories/:id
 * Örnek: /categories/10133
 */
@Component({
  selector: 'app-category-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NzCardModule,
    NzButtonModule,
    NzDescriptionsModule,
    NzSpinModule,
    NzAlertModule,
    NzTagModule,
    NzBreadCrumbModule,
    ListErrorsComponent
  ],
  templateUrl: './category-detail.component.html',
  styleUrls: ['./category-detail.component.css']
})
export class CategoryDetailComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen veri
  category: CategoryViewModel | null = null;
  
  // UI STATE: Loading state (LoadingState enum kullanımı)
  loadingState: LoadingState = LoadingState.NOT_LOADED;
  // LoadingState enum'unu template'te kullanabilmek için expose et
  readonly LoadingState = LoadingState;
  
  // ERROR STATE: Hata yönetimi (ListErrorsComponent ile uyumlu)
  errors: Errors | null = null;

  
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

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu
  private readonly categoryService = inject(CategoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  /**
   * Component ilk yüklendiğinde çalışır
   * Route parametresinden ID'yi alır ve detayı yükler
   */
  ngOnInit(): void {
    // Route parametresinden ID'yi al (string olarak gelir)
    const categoryId = this.route.snapshot.params['id'];
    
    this.logger.debug('CategoryDetailComponent initialized', { categoryId });
    
    // ID geçerli mi kontrol et
    if (!categoryId || isNaN(Number(categoryId))) {
      this.logger.error('Geçersiz kategori ID\'si', { categoryId });
      this.errors = { errors: ['Geçersiz kategori ID\'si'] };
      return;
    }

    // Number'a çevir ve detayı yükle
    this.loadCategoryDetail(Number(categoryId));
  }

  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  /**
   * Kategori detayını backend'den yükle
   * 
   * @param id - Kategori ID'si
   */
  private loadCategoryDetail(id: number): void {
    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.debug('Kategori detayı yükleniyor', { id });

    this.categoryService.getCategoryById(id)
      .pipe(
        catchError((err) => {
          this.logger.error('Kategori detay yükleme hatası', { id, error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (category) => {
          this.logger.info('Kategori detayı başarıyla yüklendi', { category });
          this.category = category;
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
   * Kategoriler listesine geri dön
   */
  goBack(): void {
    this.logger.debug('Kategoriler listesine dönülüyor');
    void this.router.navigate(['/categories']);
  }

  /**
   * Kategoriyi düzenleme sayfasına git
   */
  editCategory(): void {
    if (this.category) {
      this.logger.debug('Kategori düzenleme sayfasına git', { categoryId: this.category.id });
      void this.router.navigate(['/categories', this.category.id, 'edit']);
    }
  }

  /**
   * Kategoriyi sil ve listeye dön
   */
  deleteCategory(): void {
    if (!this.category) return;

    if (!confirm(`"${this.category.name}" kategorisini silmek istediğinizden emin misiniz?`)) {
      return;
    }

    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.info('Kategori siliniyor', { categoryId: this.category.id, categoryName: this.category.name });

    this.categoryService.deleteCategory(this.category.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.logger.info('Kategori başarıyla silindi', { categoryName: this.category!.name });
          // Silme başarılı, listeye dön
          void this.router.navigate(['/categories']);
        },
        error: (error) => {
          this.logger.error('Kategori silme hatası', { error });
          this.errors = this.errorHandler.handleHttpError(error);
          this.loadingState = LoadingState.LOADED; // Hata sonrası loaded'a dön (category data hala var)
        }
      });
  }
}
