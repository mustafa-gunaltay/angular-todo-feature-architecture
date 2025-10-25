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
  
  // UI STATE: Loading durumu
  loading: boolean = false;
  
  // ERROR STATE: Hata yönetimi (ListErrorsComponent ile uyumlu)
  errors: Errors | null = null;

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu
  private readonly categoryService = inject(CategoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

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
    
    console.log('📋 Category Detail Component initialized');
    console.log('🔗 Route parameter ID:', categoryId);
    
    // ID geçerli mi kontrol et
    if (!categoryId || isNaN(Number(categoryId))) {
      console.error('❌ Geçersiz kategori ID\'si:', categoryId);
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
    this.loading = true;
    this.errors = null;

    console.log('🔄 Kategori detayı yükleniyor, ID:', id);

    this.categoryService.getCategoryById(id)
      .pipe(
        catchError((err) => {
          console.error('❌ Kategori detay yükleme hatası:', err);
          this.errors = this.handleError(err);
          this.loading = false;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (category) => {
          console.log('✅ Kategori detayı başarıyla yüklendi:', category);
          this.category = category;
          this.loading = false;
        },
        error: (error) => {
          console.error('❌ Subscribe error:', error);
          this.loading = false;
        }
      });
  }

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================
  
  /**
   * HTTP hatasını Errors interface'ine çevir
   * ListErrorsComponent ile uyumlu format
   * 
   * @param error - HTTP error response
   * @returns Errors object
   */
  private handleError(error: any): Errors {
    const errorMessage = this.getErrorMessage(error);
    return { errors: [errorMessage] };
  }

  /**
   * HTTP hatasını kullanıcı dostu mesaja çevir
   * 
   * @param error - HTTP error response
   * @returns User-friendly error message
   */
  private getErrorMessage(error: any): string {
    // Backend BaseResponse hatası
    if (error.error && !error.error.isSuccess) {
      // Validation errors varsa
      if (error.error.hasValidationErrors && error.error.validationErrors) {
        const validationMessages = Object.entries(error.error.validationErrors)
          .flatMap(([field, messages]) => 
            Array.isArray(messages) 
              ? messages.map(msg => `${field}: ${msg}`)
              : [`${field}: ${messages}`]
          );
        return validationMessages.join(', ');
      }
      
      // Genel backend hataları
      if (error.error.errors && error.error.errors.length > 0) {
        return error.error.errors.join(', ');
      }
    }

    // HTTP status code'a göre
    if (error.status === 0) {
      return 'Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.';
    }
    if (error.status === 404) {
      return 'Kategori bulunamadı. Kategori silinmiş veya mevcut olmayabilir.';
    }
    if (error.status === 401) {
      return 'Yetkilendirme hatası. Lütfen tekrar giriş yapın.';
    }
    if (error.status === 403) {
      return 'Bu kategoriyi görüntüleme yetkiniz yok.';
    }
    if (error.status >= 500) {
      return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
    }
    
    return error.message || 'Kategori yüklenirken bir hata oluştu.';
  }

  // ==========================================================================
  // NAVIGATION METHODS
  // ==========================================================================
  
  /**
   * Kategoriler listesine geri dön
   */
  goBack(): void {
    console.log('⬅️ Kategoriler listesine dönülüyor');
    void this.router.navigate(['/categories']);
  }

  /**
   * Kategoriyi düzenleme sayfasına git
   */
  editCategory(): void {
    if (this.category) {
      console.log('✏️ Kategori düzenleme sayfasına git:', this.category.id);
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

    this.loading = true;
    this.errors = null;

    this.categoryService.deleteCategory(this.category.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          console.log('✅ Kategori başarıyla silindi:', this.category!.name);
          // Silme başarılı, listeye dön
          void this.router.navigate(['/categories']);
        },
        error: (error) => {
          console.error('❌ Kategori silme hatası:', error);
          this.errors = this.handleError(error);
          this.loading = false;
        }
      });
  }
}
