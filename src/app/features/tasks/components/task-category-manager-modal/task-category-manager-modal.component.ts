// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component, DestroyRef, inject, OnInit } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
import { CommonModule } from '@angular/common';

// ============================================================================
// RXJS IMPORTS
// ============================================================================
import { forkJoin, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

// ============================================================================
// NG-ZORRO IMPORTS
// ============================================================================
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzDividerModule } from 'ng-zorro-antd/divider';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { TaskService } from '../../services/task.service';
import { CategoryService } from '../../../categories/services/category.service';
import { TaskModel } from '../../models/task.model';
import { CategoryViewModel } from '../../../categories/models/category-view.model';

// ============================================================================
// SHARED COMPONENTS
// ============================================================================
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';

// ============================================================================
// CORE SERVICES
// ============================================================================
import { LoggerService } from '../../../../core/logging';
import { ErrorHandlerService } from '../../../../core/error-handling';
import { UserService } from '../../../../core/auth/services/user.service';
import { Errors } from '../../../../core/models/errors.model';
import { LoadingState } from '../../../../core/models/loading-state.model';

/**
 * Task Category Manager Modal Component
 * 
 * Bu modal kullanıcının bir task'a kategori eklemesine/çıkarmasına izin verir.
 * 
 * Özellikler:
 * - İki bölümlü tasarım:
 *   1. Üst Bölüm (Havuz): Task'a atanmış kategoriler (nz-tag)
 *   2. Alt Bölüm (Liste): Kullanıcının tüm kategorileri (nz-table)
 * - Tag'lara tıklayarak kategorileri havuzdan çıkar
 * - Liste'den "Ekle" butonu ile kategorileri havuza ekle
 * - "Uygula" butonu ile değişiklikleri kaydet (assignToCategory / removeFromCategory)
 * - "İptal" butonu ile değişiklikleri kaydetmeden çık
 * 
 * Kullanım:
 * ```typescript
 * const modalRef = this.modal.create({
 *   nzTitle: 'Kategori Yönetimi',
 *   nzContent: TaskCategoryManagerModalComponent,
 *   nzData: { 
 *     task: taskModel,
 *     onSuccess: () => {
 *       // Kategoriler güncellendiğinde
 *       this.loadTaskDetail(taskId);
 *     }
 *   },
 *   nzWidth: 900,
 *   nzFooter: null
 * });
 * ```
 */
@Component({
  selector: 'app-task-category-manager-modal',
  standalone: true,
  imports: [
    CommonModule,
    NzButtonModule,
    NzTableModule,
    NzTagModule,
    NzAlertModule,
    NzSpinModule,
    NzIconModule,
    NzDividerModule,
    ListErrorsComponent
  ],
  templateUrl: './task-category-manager-modal.component.html',
  styleUrls: ['./task-category-manager-modal.component.css']
})
export class TaskCategoryManagerModalComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  /**
   * Modal'a parent component'ten gelen data
   */
  readonly data: {
    task: TaskModel;
    onSuccess: () => void;
  } = inject(NZ_MODAL_DATA);
  
  /**
   * Kullanıcının tüm kategorileri
   */
  allCategories: CategoryViewModel[] = [];
  
  /**
   * Task'a atanmış kategoriler (Havuz - değiştirilebilir)
   * İlk değer: task.categories
   * Kullanıcı ekleyip çıkardıkça değişir
   */
  selectedCategoryIds: Set<number> = new Set();
  
  /**
   * Task'ın başlangıçtaki kategorileri (değişmez)
   * Karşılaştırma için saklanır
   */
  initialCategoryIds: Set<number> = new Set();
  
  /**
   * Loading state
   */
  loadingState: LoadingState = LoadingState.NOT_LOADED;
  applyingState: LoadingState = LoadingState.NOT_LOADED;
  readonly LoadingState = LoadingState;
  
  /**
   * Error state
   */
  errors: Errors | null = null;
  
  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  private readonly modalRef = inject(NzModalRef);
  private readonly taskService = inject(TaskService);
  private readonly categoryService = inject(CategoryService);
  private readonly userService = inject(UserService);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);
  
  // ==========================================================================
  // COMPUTED PROPERTIES
  // ==========================================================================
  
  /**
   * Havuzdaki kategori ID'lerine göre kategori listesi
   */
  get selectedCategories(): CategoryViewModel[] {
    // allCategories içinden, ID'si selectedCategoryIds Set'inde olan 
    // kategorileri filtrele
    return this.allCategories.filter(cat => this.selectedCategoryIds.has(cat.id));
  }
  
  /**
   * Değişiklik var mı kontrolü
   */
  get hasChanges(): boolean {
    // Set'leri karşılaştır
    if (this.selectedCategoryIds.size !== this.initialCategoryIds.size) {
      return true;
    }
    
    for (const id of this.selectedCategoryIds) {
      if (!this.initialCategoryIds.has(id)) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Uygula butonu disabled mi?
   */
  get isApplyDisabled(): boolean {
    return !this.hasChanges || this.applyingState === LoadingState.LOADING;
  }
  
  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  ngOnInit(): void {
    this.logger.debug('TaskCategoryManagerModalComponent initialized', {
      taskId: this.data.task.id,
      taskTitle: this.data.task.title,
      currentCategories: this.data.task.categories
    });
    
    // Başlangıç kategorilerini sakla
    this.data.task.categories.forEach(cat => {
      this.selectedCategoryIds.add(cat.id);
      this.initialCategoryIds.add(cat.id);
    });
    
    // Kullanıcının tüm kategorilerini yükle
    this.loadUserCategories();
  }
  
  // ==========================================================================
  // DATA LOADING
  // ==========================================================================
  
  /**
   * Kullanıcının tüm kategorilerini yükle
   */
  private loadUserCategories(): void {
    this.loadingState = LoadingState.LOADING;
    this.errors = null;
    
    const userId = this.userService.getCurrentUserId();
    if (!userId) {
      this.logger.error('UserId bulunamadı');
      this.errors = { errors: ['Kullanıcı oturumu bulunamadı'] };
      this.loadingState = LoadingState.NOT_LOADED;
      return;
    }
    
    this.logger.debug('Kategoriler yükleniyor', { userId });
    
    this.categoryService.getCategoriesByUserId(userId)
      .pipe(
        catchError(err => {
          this.logger.error('Kategori yükleme hatası', { error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (categories) => {
          this.logger.info('Kategoriler başarıyla yüklendi', { 
            count: categories.length 
          });
          this.allCategories = categories;
          this.loadingState = LoadingState.LOADED;
        }
      });
  }
  
  // ==========================================================================
  // USER ACTIONS
  // ==========================================================================
  
  /**
   * Kategoriyi havuza ekle
   */
  addCategory(categoryId: number): void {
    if (this.selectedCategoryIds.has(categoryId)) {
      this.logger.warn('Kategori zaten havuzda', { categoryId });
      return;
    }
    
    this.selectedCategoryIds.add(categoryId);
    this.logger.debug('Kategori havuza eklendi', { categoryId });
  }
  
  /**
   * Kategoriyi havuzdan çıkar (Tag'a tıklanınca)
   */
  removeCategory(categoryId: number): void {
    if (!this.selectedCategoryIds.has(categoryId)) {
      this.logger.warn('Kategori havuzda değil', { categoryId });
      return;
    }
    
    this.selectedCategoryIds.delete(categoryId);
    this.logger.debug('Kategori havuzdan çıkarıldı', { categoryId });
  }
  
  /**
   * Kategorinin havuzda olup olmadığını kontrol et
   */
  isCategorySelected(categoryId: number): boolean {
    return this.selectedCategoryIds.has(categoryId);
  }
  
  // ==========================================================================
  // APPLY CHANGES
  // ==========================================================================
  
  /**
   * Değişiklikleri uygula
   * - Eklenen kategoriler için assignToCategory
   * - Çıkarılan kategoriler için removeFromCategory
   */
  onApply(): void {
    if (!this.hasChanges) {
      this.logger.warn('Değişiklik yok');
      return;
    }
    
    this.applyingState = LoadingState.LOADING;
    this.errors = null;
    
    // Eklenecek kategoriler (yeni olan)
    const categoriesToAdd = Array.from(this.selectedCategoryIds)
      .filter(id => !this.initialCategoryIds.has(id));
    
    // Çıkarılacak kategoriler (kaldırılan)
    const categoriesToRemove = Array.from(this.initialCategoryIds)
      .filter(id => !this.selectedCategoryIds.has(id));
    
    this.logger.info('Değişiklikler uygulanıyor', {
      taskId: this.data.task.id,
      toAdd: categoriesToAdd,
      toRemove: categoriesToRemove
    });
    
    // Assign operations (Ekleme işlemleri)
    const assignOperations = categoriesToAdd.map(categoryId =>
      this.taskService.assignToCategory(this.data.task.id, categoryId)
    );
    
    // Remove operations (Çıkarma işlemleri)
    const removeOperations = categoriesToRemove.map(categoryId =>
      this.taskService.removeFromCategory(this.data.task.id, categoryId)
    );
    
    // Tüm işlemleri birleştir
    const allOperations = [...assignOperations, ...removeOperations];
    
    // Hiç işlem yoksa direkt kapat
    if (allOperations.length === 0) {
      this.logger.warn('Uygulanacak işlem yok');
      this.applyingState = LoadingState.NOT_LOADED;
      this.modalRef.close();
      return;
    }

    // forkJoin ile tüm işlemleri paralel çalıştırılır ve her bir islem
    // problemsiz tamamlandığında subscribe tetiklenir
    /* Örnek:
    allOperations = [
        assignToCategory(3),  // Observable
        assignToCategory(5),  // Observable
        removeFromCategory(2) // Observable
    ];
    */
    forkJoin(allOperations)
      .pipe(
        catchError(err => {
          this.logger.error('Kategori güncelleme hatası', { error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.applyingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.logger.info('Kategoriler başarıyla güncellendi', {
            taskId: this.data.task.id,
            added: categoriesToAdd.length,
            removed: categoriesToRemove.length
          });
          
          this.applyingState = LoadingState.LOADED;
          
          // Parent'a başarı bildirimi
          if (this.data.onSuccess) {
            this.data.onSuccess();
          }
          
          // Modal'ı kapat
          this.modalRef.close();
        }
      });
  }
  
  /**
   * İptal et ve modal'ı kapat
   */
  onCancel(): void {
    // Değişiklik varsa onay sor
    if (this.hasChanges) {
      if (!confirm('Değişiklikler kaydedilmedi. Çıkmak istediğinizden emin misiniz?')) {
        return;
      }
    }
    
    this.logger.debug('Kategori yönetimi iptal edildi');
    this.modalRef.close();
  }
}
