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
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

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
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzBreadCrumbModule } from 'ng-zorro-antd/breadcrumb';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { CategoryService } from '../../services/category.service';
import { CategoryViewModel } from '../../models/category-view.model';
import { Errors } from '../../../../core/models/errors.model';
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';
import { LoggerService } from '../../../../core/logging';

/**
 * Category Edit Component (Page Component)
 * 
 * Sorumluluklar:
 * - Route parametresinden kategori ID'sini alır
 * - Mevcut kategori bilgilerini yükler ve forma doldurur
 * - Kullanıcının sadece değişen alanları güncellemesine izin verir (Selective Update)
 * - Validation hatalarını gösterir
 * - Backend hatalarını ListErrorsComponent ile gösterir
 * - Güncelleme başarılı olursa detail sayfasına yönlendirir
 * 
 * Route: /categories/:id/edit
 * Örnek: /categories/10133/edit
 * 
 * Selective Update Pattern:
 * - Sadece değişen alanlar backend'e gönderilir
 * - Form dirty kontrolü yapılır
 * - name değişmemişse null gönderilir
 * - description değişmemişse null gönderilir
 */
@Component({
  selector: 'app-category-edit',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    NzCardModule,
    NzButtonModule,
    NzFormModule,
    NzInputModule,
    NzSpinModule,
    NzAlertModule,
    NzBreadCrumbModule,
    ListErrorsComponent
  ],
  templateUrl: './category-edit.component.html',
  styleUrls: ['./category-edit.component.css']
})
export class CategoryEditComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen mevcut kategori verisi
  category: CategoryViewModel | null = null;
  
  // FORM STATE: Reactive form
  editForm!: FormGroup;
  
  // UI STATE: Loading durumları
  loading: boolean = false;      // Kategori yüklenirken
  submitting: boolean = false;   // Form gönderilirken
  
  // ERROR STATE: Backend hatalarını göstermek için
  errors: Errors | null = null;

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  private readonly categoryService = inject(CategoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logger = inject(LoggerService);

  // ==========================================================================
  // COMPUTED PROPERTIES
  // ==========================================================================
  
  /**
   * Form geçerli mi?
   */
  get isFormValid(): boolean {
    return this.editForm.valid;
  }

  /**
   * Form değişmiş mi? (En az bir alan değişmiş olmalı)
   */
  get isFormDirty(): boolean {
    return this.editForm.dirty;
  }

  /**
   * Kaydet butonu disabled mi?
   * - Form geçersiz ise disabled
   * - Form değişmemiş ise disabled
   * - Submit işlemi devam ediyorsa disabled
   */
  get isSaveDisabled(): boolean {
    return !this.isFormValid || !this.isFormDirty || this.submitting;
  }

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  ngOnInit(): void {
    // Form'u oluştur
    this.initializeForm();
    
    // Route parametresinden ID'yi al
    const categoryId = this.route.snapshot.params['id'];
    
    this.logger.debug('CategoryEditComponent initialized', { categoryId });
    
    // ID geçerli mi kontrol et
    if (!categoryId || isNaN(Number(categoryId))) {
      this.logger.error('Geçersiz kategori ID\'si', { categoryId });
      this.errors = { errors: ['Geçersiz kategori ID\'si'] };
      return;
    }

    // Kategoriyi yükle ve forma doldur
    this.loadCategory(Number(categoryId));
  }

  // ==========================================================================
  // FORM INITIALIZATION
  // ==========================================================================
  
  /**
   * Reactive form'u oluştur
   * 
   * Validation Rules:
   * - name: Zorunlu, min 1 karakter, max 200 karakter
   * - description: Opsiyonel, max 400 karakter
   */
  private initializeForm(): void {
    this.editForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(1), Validators.maxLength(200)]],
      description: ['', [Validators.maxLength(400)]]
    });

    this.logger.debug('Edit form initialized', {
      validations: {
        name: 'required, minLength(1), maxLength(200)',
        description: 'maxLength(400)'
      }
    });
  }

  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  /**
   * Kategoriyi backend'den yükle ve forma doldur
   */
  private loadCategory(id: number): void {
    this.loading = true;
    this.errors = null;

    this.logger.debug('Kategori yükleniyor', { id });

    this.categoryService.getCategoryById(id)
      .pipe(
        catchError((err) => {
          this.logger.error('Kategori yükleme hatası', { id, error: err });
          this.errors = { errors: [this.getErrorMessage(err)] };
          this.loading = false;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (category) => {
          this.logger.info('Kategori başarıyla yüklendi', { category });
          this.category = category;
          this.populateForm(category);
          this.loading = false;
        }
      });
  }

  /**
   * Forma mevcut kategori bilgilerini doldur
   */
  private populateForm(category: CategoryViewModel): void {
    this.editForm.patchValue({
      name: category.name,
      description: category.description
    });

    // İlk değerlerden sonra pristine yap
    // Böylece kullanıcı değişiklik yapmadan kaydet butonunu görmez
    this.editForm.markAsPristine();

    this.logger.debug('Form dolduruldu', { formValue: this.editForm.value });
  }

  // ==========================================================================
  // FORM SUBMISSION
  // ==========================================================================
  
  /**
   * Formu gönder ve kategoriyi güncelle
   * 
   * Selective Update Pattern:
   * - Sadece değişen alanları backend'e gönder
   * - name değişmemişse null gönder
   * - description değişmemişse null gönder
   */
  onSubmit(): void {
    // Guard: Form geçersiz veya değişmemiş ise işlem yapma
    if (!this.isFormValid || !this.isFormDirty || !this.category) {
      this.logger.warn('Form geçersiz veya değişmemiş', {
        isValid: this.isFormValid,
        isDirty: this.isFormDirty,
        hasCategory: !!this.category
      });
      return;
    }

    this.submitting = true;
    this.errors = null;

    // Form değerlerini al
    const formValue = this.editForm.value;

    // Selective Update: Sadece değişen alanları gönder
    const updateData: { name?: string | null, description?: string | null } = {};

    // name değişti mi?
    if (formValue.name !== this.category.name) {
      updateData.name = formValue.name;
      this.logger.debug('Name değişti', { 
        old: this.category.name, 
        new: formValue.name 
      });
    }

    // description değişti mi?
    if (formValue.description !== this.category.description) {
      updateData.description = formValue.description;
      this.logger.debug('Description değişti', { 
        old: this.category.description, 
        new: formValue.description 
      });
    }

    this.logger.info('Kategori güncelleniyor', {
      id: this.category.id,
      updateData
    });

    // Backend'e güncelleme isteği gönder
    this.categoryService.updateCategory(this.category.id, updateData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.logger.info('Kategori başarıyla güncellendi', { categoryId: this.category!.id });
          // Başarılı ise detail sayfasına yönlendir
          void this.router.navigate(['/categories', this.category!.id]);
        },
        error: (error) => {
          this.logger.error('Kategori güncelleme hatası', { error });
          this.handleError(error);
          this.submitting = false;
        }
      });
  }

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================
  
  /**
   * HTTP hatasını işle ve errors state'ine ata
   * ListErrorsComponent bu errors'ı gösterecek
   */
  private handleError(error: any): void {
    // Backend BaseResponse hatası mı?
    if (error.error && error.error.hasValidationErrors) {
      // Validation errors var
      this.errors = {
        validationErrors: error.error.validationErrors
      };
      return;
    }

    if (error.error && !error.error.isSuccess && error.error.errors) {
      // Genel backend hataları
      this.errors = {
        errors: error.error.errors
      };
      return;
    }

    // HTTP status code'a göre hata mesajı
    const errorMessage = this.getErrorMessage(error);
    this.errors = {
      errors: [errorMessage]
    };
  }

  /**
   * HTTP hatasını kullanıcı dostu mesaja çevir
   */
  private getErrorMessage(error: any): string {
    if (error.message) return error.message;
    
    if (error.status === 0) {
      return 'Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.';
    }
    if (error.status === 404) {
      return 'Kategori bulunamadı. Kategori silinmiş veya mevcut olmayabilir.';
    }
    if (error.status === 400) {
      return 'Geçersiz veri girdiniz. Lütfen formu kontrol edin.';
    }
    if (error.status === 401) {
      return 'Yetkilendirme hatası. Lütfen tekrar giriş yapın.';
    }
    if (error.status === 403) {
      return 'Bu kategoriyi güncelleme yetkiniz yok.';
    }
    if (error.status === 409) {
      return 'Bu isimde bir kategori zaten mevcut.';
    }
    if (error.status >= 500) {
      return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
    }
    return 'Kategori güncellenirken bir hata oluştu.';
  }

  // ==========================================================================
  // NAVIGATION METHODS
  // ==========================================================================
  
  /**
   * İptal et ve detail sayfasına geri dön
   */
  cancel(): void {
    if (!this.category) {
      void this.router.navigate(['/categories']);
      return;
    }

    // Form değişmişse onay sor
    if (this.isFormDirty) {
      if (!confirm('Değişiklikler kaydedilmedi. Çıkmak istediğinizden emin misiniz?')) {
        return;
      }
    }

    this.logger.debug('Güncelleme iptal edildi, detail sayfasına dönülüyor');
    void this.router.navigate(['/categories', this.category.id]);
  }
}
