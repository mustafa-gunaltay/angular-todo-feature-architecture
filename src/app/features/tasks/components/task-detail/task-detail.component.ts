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
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { TaskService } from '../../services/task.service';
import { TaskModel, TaskModelHelper } from '../../models/task.model';
import { PriorityHelper } from '../../models/priority.model';
import { TaskCategoryManagerModalComponent } from '../task-category-manager-modal/task-category-manager-modal.component';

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
 * Task Detail Component (Page Component)
 * 
 * Sorumluluklar:
 * - Route parametresinden task ID'sini alır
 * - Backend'den task detayını yükler
 * - Task bilgilerini gösterir
 * - Geri dön, düzenle, sil ve kategorileri yönet navigasyonları sağlar
 * 
 * Route: /tasks/:id
 * Örnek: /tasks/123
 */
@Component({
  selector: 'app-task-detail',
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
    NzModalModule,
    ListErrorsComponent
  ],
  templateUrl: './task-detail.component.html',
  styleUrls: ['./task-detail.component.css']
})
export class TaskDetailComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen veri
  task: TaskModel | null = null;
  
  // UI STATE: Loading state
  loadingState: LoadingState = LoadingState.NOT_LOADED;
  readonly LoadingState = LoadingState;
  
  // ERROR STATE: Hata yönetimi
  errors: Errors | null = null;

  // Helper classes'ı template'te kullanmak için expose et
  readonly TaskModelHelper = TaskModelHelper;
  readonly PriorityHelper = PriorityHelper;
  readonly Math = Math; // Math objesini template'te kullanmak için
  
  // ==========================================================================
  // COMPUTED PROPERTIES (Derived State)
  // ==========================================================================
  
  get isLoading(): boolean {
    return this.loadingState === LoadingState.LOADING;
  }

  get isLoaded(): boolean {
    return this.loadingState === LoadingState.LOADED;
  }

  get isNotLoaded(): boolean {
    return this.loadingState === LoadingState.NOT_LOADED;
  }

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  private readonly taskService = inject(TaskService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly modal = inject(NzModalService);

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  ngOnInit(): void {
    const taskId = this.route.snapshot.params['id'];
    
    this.logger.debug('TaskDetailComponent initialized', { taskId });
    
    if (!taskId || isNaN(Number(taskId))) {
      this.logger.error('Geçersiz task ID\'si', { taskId });
      this.errors = { errors: ['Geçersiz task ID\'si'] };
      return;
    }

    this.loadTaskDetail(Number(taskId));
  }

  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  private loadTaskDetail(id: number): void {
    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.debug('Task detayı yükleniyor', { id });

    this.taskService.getTaskById(id)
      .pipe(
        catchError((err) => {
          this.logger.error('Task detay yükleme hatası', { id, error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (task) => {
          this.logger.info('Task detayı başarıyla yüklendi', { task });
          this.task = task;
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
   * Task listesine geri dön
   */
  goBack(): void {
    this.logger.debug('Task listesine dönülüyor');
    void this.router.navigate(['/tasks']);
  }

  /**
   * Task'ı düzenleme sayfasına git
   */
  editTask(): void {
    if (this.task) {
      this.logger.debug('Task düzenleme sayfasına git', { taskId: this.task.id });
      void this.router.navigate(['/tasks', this.task.id, 'edit']);
    }
  }

  /**
   * Task'ı sil ve listeye dön
   */
  deleteTask(): void {
    if (!this.task) return;

    if (!confirm(`"${this.task.title}" task'ını silmek istediğinizden emin misiniz?`)) {
      return;
    }

    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.info('Task siliniyor', { taskId: this.task.id, taskTitle: this.task.title });

    this.taskService.deleteById(this.task.id)
      .pipe(
        catchError((err) => {
          this.logger.error('Task silme hatası', { taskId: this.task!.id, error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (message) => {
          this.logger.info('Task başarıyla silindi', { 
            taskTitle: this.task!.title,
            message 
          });
          // Task listesine geri dön
          void this.router.navigate(['/tasks']);
        },
        error: (error) => {
          this.logger.error('Subscribe error', { error });
          this.loadingState = LoadingState.LOADED;
        }
      });
  }

  /**
   * Kategorileri yönet modal'ını aç
   */
  manageCategories(): void {
    if (!this.task) {
      this.logger.warn('Task bulunamadı, modal açılamıyor');
      return;
    }

    this.logger.debug('Kategori yönetim modal\'ı açılıyor', { 
      taskId: this.task.id,
      taskTitle: this.task.title,
      currentCategories: this.task.categories
    });

    const modalRef = this.modal.create({
      nzTitle: 'Kategori Yönetimi',
      nzContent: TaskCategoryManagerModalComponent,
      nzData: { 
        task: this.task,
        onSuccess: () => {
          // Kategoriler güncellendiğinde task'ı yeniden yükle
          this.logger.info('Kategoriler güncellendi, task yeniden yükleniyor', {
            taskId: this.task!.id
          });
          this.loadTaskDetail(this.task!.id);
        }
      },
      nzWidth: 900,
      nzFooter: null,
      nzClosable: true,
      nzMaskClosable: false
    });

    this.logger.debug('Modal oluşturuldu', { modalRef });
  }
}
