// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component, DestroyRef, inject, OnInit } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
import { CommonModule } from '@angular/common';

// ============================================================================
// ANGULAR FORMS IMPORTS
// ============================================================================
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

// ============================================================================
// ANGULAR ROUTER IMPORTS
// ============================================================================
import { Router, RouterLink } from '@angular/router';

// ============================================================================
// RXJS IMPORTS
// ============================================================================
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

// ============================================================================
// NG-ZORRO (UI LIBRARY) IMPORTS
// ============================================================================
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzBreadCrumbModule } from 'ng-zorro-antd/breadcrumb';
import { NzIconModule } from 'ng-zorro-antd/icon';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { CategoryService } from '../../services/category.service';
import { Errors } from '../../../../core/models/errors.model';
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';
import { LoggerService } from '../../../../core/logging';

/**
 * Category Form Interface
 * Reactive form için type-safe interface
 */
interface CategoryForm {
  name: FormControl<string>;
  description: FormControl<string>;
}

/**
 * Category Create Component (Page Component)
 * 
 * Sorumluluklar:
 * - Yeni kategori oluşturma formu
 * - Form validation (name required, max length)
 * - Backend hatalarını ListErrorsComponent ile gösterir
 * - Başarılı oluşturma sonrası yeni kategorinin detay sayfasına yönlendirir
 * 
 * Route: /categories/create
 * 
 * Backend Validation Rules:
 * - Name: Required, max 100 chars, XSS-safe HTML
 * - Description: Required, max 500 chars, XSS-safe HTML
 * - UserId: Otomatik (JWT token'dan alınır)
 * 
 * Success Flow:
 * 1. Form submit edilir
 * 2. Backend'e POST /api/category isteği gönderilir
 * 3. Backend yeni kategori ID'si döner (örn: 10135)
 * 4. /categories/10135 sayfasına yönlendirilir
 */
@Component({
  selector: 'app-category-create',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    NzCardModule,
    NzButtonModule,
    NzFormModule,
    NzInputModule,
    NzBreadCrumbModule,
    NzIconModule,
    ListErrorsComponent
  ],
  templateUrl: './category-create.component.html',
  styleUrls: ['./category-create.component.css']
})
export class CategoryCreateComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // FORM STATE: Reactive form (type-safe FormGroup)
  categoryForm!: FormGroup<CategoryForm>;
  
  // UI STATE: Loading durumu
  isSubmitting: boolean = false;
  
  // ERROR STATE: Backend hatalarını göstermek için
  errors: Errors | null = null;
  
  // ==========================================================================
  // LIFECYCLE & DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu ile DI
  private readonly categoryService = inject(CategoryService);
  private readonly router = inject(Router);
  private readonly logger = inject(LoggerService);
  
  // Memory leak prevention: Component destroy olunca otomatik cleanup
  private readonly destroyRef = inject(DestroyRef);

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  /**
   * Component ilk yüklendiğinde çalışır
   * Form'u initialize eder
   * 
   * Best Practice: Constructor'da değil ngOnInit'te initialization yapılır
   */
  ngOnInit(): void {
    this.logger.debug('CategoryCreateComponent initialized');
    this.initializeForm();
  }
  
  // ==========================================================================
  // FORM INITIALIZATION
  // ==========================================================================
  
  /**
   * Form'u oluştur ve validation kurallarını tanımla
   * 
   * Validation Rules:
   * - Name: Required, max 100 chars (backend'le senkronize)
   * - Description: Required, max 500 chars (backend'le senkronize)
   */
  private initializeForm(): void {
    this.categoryForm = new FormGroup<CategoryForm>({
      name: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.maxLength(100)
        ]
      }),
      description: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.maxLength(500)
        ]
      })
    });
    
    this.logger.debug('Form initialized with validation rules', {
      validations: {
        name: 'required, maxLength(100)',
        description: 'required, maxLength(500)'
      }
    });
  }
  
  // ==========================================================================
  // FORM SUBMISSION
  // ==========================================================================
  
  /**
   * Form submit handler
   * 
   * Flow:
   * 1. Form validation kontrolü
   * 2. Backend'e kategori oluşturma isteği
   * 3. Başarılı ise: Yeni kategorinin detay sayfasına yönlendir
   * 4. Hatalı ise: Hataları göster
   */
  submitForm(): void {
    // Form invalid ise submit etme
    if (this.categoryForm.invalid) {
      this.logger.warn('Form invalid - validation hatası', {
        errors: this.categoryForm.errors,
        controls: {
          name: this.categoryForm.controls.name.errors,
          description: this.categoryForm.controls.description.errors
        }
      });
      
      // Tüm kontrolları "touched" yap ki validation mesajları görünsün
      Object.values(this.categoryForm.controls).forEach(control => {
        control.markAsTouched();
        control.updateValueAndValidity();
      });
      
      return;
    }
    
    // Önceki hataları temizle
    this.errors = null;
    this.isSubmitting = true;
    
    // Form değerlerini al
    const formData = {
      name: this.categoryForm.value.name!,
      description: this.categoryForm.value.description!
    };
    
    this.logger.info('Kategori oluşturuluyor', { formData });
    
    // Backend'e kategori oluşturma isteği gönder
    this.categoryService.createCategory(formData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categoryId) => {
          this.logger.info('Kategori başarıyla oluşturuldu', { categoryId });
          
          // Yeni kategorinin detay sayfasına yönlendir
          void this.router.navigate(['/categories', categoryId]);
        },
        error: (err) => {
          this.logger.error('Kategori oluşturma hatası', { error: err });
          
          // Hataları göster (ListErrorsComponent ile)
          this.errors = this.handleError(err);
          this.isSubmitting = false;
        }
      });
  }
  
  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================
  
  /**
   * HTTP hatasını Errors interface'ine dönüştürür
   * Backend'den dönen BaseResponse<T> yapısını parse eder
   * Validation errors veya genel hata mesajlarını ayırır
   */
  private handleError(error: any): Errors {
    this.logger.debug('handleError çağrıldı', { error });
    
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
  
  /**
   * HTTP error'u kullanıcı dostu mesaja çevir
   */
  private getErrorMessage(error: any): string {
    if (error.status === 0) {
      return 'Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.';
    }
    if (error.status === 401) {
      return 'Oturum süresi dolmuş. Lütfen tekrar giriş yapın.';
    }
    if (error.status === 403) {
      return 'Bu işlemi gerçekleştirme yetkiniz yok.';
    }
    if (error.status === 409) {
      return 'Bu isimde bir kategori zaten mevcut.';
    }
    if (error.status >= 500) {
      return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
    }
    return error.error?.message || error.message || 'Bilinmeyen bir hata oluştu.';
  }
  
  // ==========================================================================
  // UTILITY METHODS
  // ==========================================================================
  
  /**
   * İptal butonuna tıklandığında kategoriler sayfasına dön
   */
  cancel(): void {
    this.logger.debug('Kategori oluşturma iptal edildi');
    void this.router.navigate(['/categories']);
  }
}
