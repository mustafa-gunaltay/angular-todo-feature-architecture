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
import { throwError } from 'rxjs';
import { catchError, filter, switchMap } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

// ============================================================================
// NG-ZORRO (UI LIBRARY) IMPORTS
// ============================================================================
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTagModule } from 'ng-zorro-antd/tag';

// ============================================================================
// FEATURE SPECIFIC IMPORTS (Task Feature'ına Özgü)
// ============================================================================
import { TaskService } from '../../services/task.service';
import { TaskModel, TaskModelHelper } from '../../models/task.model';
import { Priority, PriorityHelper } from '../../models/priority.model';

// ============================================================================
// CORE MODEL IMPORTS (Pagination)
// ============================================================================
import { ExtendedPagedList } from '../../../../core/models/paged-list.model';

// ============================================================================
// SHARED/CORE COMPONENT IMPORTS
// ============================================================================
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';

// ============================================================================
// AUTH IMPORTS
// ============================================================================
import { UserService } from '../../../../core/auth/services/user.service';
import { User } from '../../../../core/auth/models/user.model';

// ============================================================================
// CORE IMPORTS
// ============================================================================
import { Errors } from '../../../../core/models/errors.model';
import { LoadingState } from '../../../../core/models/loading-state.model';
import { LoggerService } from '../../../../core/logging';
import { ErrorHandlerService } from '../../../../core/error-handling';

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NzTableModule,
    NzButtonModule,
    NzIconModule,
    NzAlertModule,
    NzTagModule,
    ListErrorsComponent
  ],
  templateUrl: './task-list.component.html',
  styleUrls: ['./task-list.component.css']
})
export class TaskListComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen veriler
  tasks: TaskModel[] = [];
  currentUser: User | null = null;
  
  // PAGINATION STATE: Sayfalama bilgileri (nz-table tarafından yönetilir)
  currentPage: number = 1;
  pageSize: number = 10;
  totalCount: number = 0;
  
  // UI STATE: Loading/işlem durumları
  loadingState: LoadingState = LoadingState.NOT_LOADED;
  deleteState: LoadingState = LoadingState.NOT_LOADED;
  toggleTaskStates: Map<number, LoadingState> = new Map(); // Her task için ayrı loading state
  readonly LoadingState = LoadingState;
  
  // ERROR STATE: Hata yönetimi
  errors: Errors | null = null;
  
  // Helper classes'ı template'te kullanmak için expose et
  readonly TaskModelHelper = TaskModelHelper;
  readonly PriorityHelper = PriorityHelper;
  readonly Priority = Priority;
  
  // ==========================================================================
  // LIFECYCLE & DEPENDENCY INJECTION
  // ==========================================================================
  
  private readonly taskService = inject(TaskService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);
  private readonly destroyRef = inject(DestroyRef);

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  ngOnInit(): void {
    this.initializeData();
  }
  
  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  /**
   * Sayfalama ile veri çekme: Tasks + CurrentUser
   * getTasksByFilter kullanarak sayfa sayfa task'ları getirir
   * nz-table'ın built-in pagination özelliği ile entegre çalışır
   */
  private loadPaginatedData(): void {
    if (!this.currentUser) {
      this.logger.warn('CurrentUser yok, veri yükleme iptal edildi', {}, 'TaskListComponent');
      return;
    }

    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.debug('Sayfalı task\'lar yükleniyor', { 
      userId: this.currentUser.id,
      pageNumber: this.currentPage,
      pageSize: this.pageSize
    }, 'TaskListComponent');

    this.taskService.getTasksByFilter({
      userId: this.currentUser.id,
      pageNumber: this.currentPage,
      pageSize: this.pageSize
      // NOT: Filtreleme yok, sıralama yok - sadece pagination
    })
      .pipe(
        catchError((err) => {
          this.logger.error('Veri yükleme hatası', { error: err }, 'TaskListComponent');
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (pagedList: ExtendedPagedList<TaskModel>) => {
          const completedCount = pagedList.data.filter(t => t.isCompleted).length;
          const pendingCount = pagedList.data.filter(t => !t.isCompleted).length;
          
          this.logger.info('Sayfalı task\'lar başarıyla yüklendi', { 
            currentPage: pagedList.pageNumber,
            pageSize: pagedList.pageSize,
            totalCount: pagedList.totalCount,
            dataCount: pagedList.data.length,
            completedCount,
            pendingCount,
            userId: this.currentUser?.id 
          }, 'TaskListComponent');
          
          // Task'ları ve pagination bilgilerini güncelle
          this.tasks = pagedList.data;
          this.totalCount = pagedList.totalCount;
          this.loadingState = LoadingState.LOADED;
        },
        error: (error) => {
          this.logger.error('Subscribe error', { error }, 'TaskListComponent');
          this.loadingState = LoadingState.NOT_LOADED;
        }
      });
  }
  
  /**
   * İlk yükleme: CurrentUser alındığında otomatik task yükle
   */
  private initializeData(): void {
    this.userService.currentUser
      .pipe(
        filter((user) => {
          if (!user) {
            this.logger.warn('Kullanıcı bilgisi yok, task\'lar temizleniyor', {}, 'TaskListComponent');
            this.tasks = [];
            this.currentUser = null;
            this.currentPage = 1;
            this.totalCount = 0;
            this.loadingState = LoadingState.NOT_LOADED;
          }
          return !!user;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((user) => {
        this.currentUser = user;
        this.logger.debug('CurrentUser alındı, task\'lar yüklenecek', { 
          userId: user.id, 
          email: user.email 
        }, 'TaskListComponent');
        
        // İlk sayfayı yükle
        this.loadPaginatedData();
      });
  }
  
  /**
   * Task'ları yeniden yükle (Refresh butonu için)
   * Mevcut sayfayı yeniden yükler
   */
  refreshTasks(): void {
    this.loadPaginatedData();
  }
  
  /**
   * nz-table pagination event handler: Sayfa değiştiğinde
   * nz-table otomatik olarak pageIndex'i günceller ve bu eventi tetikler
   * @param pageIndex - Yeni sayfa numarası (1-indexed)
   */
  onPageIndexChange(pageIndex: number): void {
    this.logger.debug('Sayfa değişti', { 
      oldPage: this.currentPage, 
      newPage: pageIndex 
    }, 'TaskListComponent');
    
    this.currentPage = pageIndex;
    this.loadPaginatedData();
  }
  
  /**
   * nz-table pagination event handler: Sayfa boyutu değiştiğinde
   * nz-table otomatik olarak pageSize'ı günceller ve bu eventi tetikler
   * @param pageSize - Yeni sayfa boyutu
   */
  onPageSizeChange(pageSize: number): void {
    this.logger.debug('Sayfa boyutu değişti', { 
      oldPageSize: this.pageSize, 
      newPageSize: pageSize 
    }, 'TaskListComponent');
    
    this.pageSize = pageSize;
    this.currentPage = 1; // Sayfa boyutu değişince ilk sayfaya dön
    this.loadPaginatedData();
  }

  // ==========================================================================
  // USER ACTIONS
  // ==========================================================================
  
  /**
   * Task detaylarını göster
   * Router ile detay sayfasına yönlendir
   */
  viewTask(task: TaskModel): void {
    this.logger.debug('Task detayına gidiliyor', { 
      taskId: task.id, 
      taskTitle: task.title 
    }, 'TaskListComponent');
    
    void this.router.navigate(['/tasks', task.id]);
  }
  
  /**
   * Task silme işlemi
   */
  deleteTask(task: TaskModel): void {
    if (!confirm(`"${task.title}" task'ını silmek istediğinizden emin misiniz?`)) {
      return;
    }
    
    this.logger.info('Task siliniyor', { 
      taskId: task.id, 
      taskTitle: task.title 
    }, 'TaskListComponent');
    
    this.taskService.deleteById(task.id)
      .pipe(
        catchError((err) => {
          this.logger.error('Task silme hatası', { 
            error: err, 
            taskId: task.id, 
            taskTitle: task.title 
          }, 'TaskListComponent');
          
          this.errors = this.errorHandler.handleHttpError(err);
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (message) => {
          this.logger.info('Task başarıyla silindi', { 
            taskId: task.id, 
            taskTitle: task.title,
            message 
          }, 'TaskListComponent');
          
          // Silinen task'ı listeden çıkar
          this.tasks = this.tasks.filter(t => t.id !== task.id);
        },
        error: (error) => {
          this.logger.error('Subscribe error', { error }, 'TaskListComponent');
        }
      });
  }
  
  /**
   * Task tamamlama/tekrar açma toggle işlemi (Optimistic Update Pattern)
   * 
   * Optimistic Update Pattern:
   * 1. UI'ı hemen güncelle (kullanıcı anında sonucu görür)
   * 2. Backend'e istek at
   * 3. Başarılı olursa UI zaten güncel
   * 4. Hata olursa UI'ı eski haline geri döndür
   * 
   * Bu pattern sayesinde:
   * - Kullanıcı deneyimi çok daha hızlı (anında feedback)
   * - Gereksiz API çağrısı yok (getTaskById çağırmaya gerek yok)
   * - Tüm listeyi yeniden yükleme yok (performans artışı)
   */
  toggleTaskCompletion(task: TaskModel): void {
    // Bu task için loading state'i başlat
    this.toggleTaskStates.set(task.id, LoadingState.LOADING);
    this.errors = null;
    
    const action = task.isCompleted ? 'reopen' : 'complete';
    const actionText = task.isCompleted ? 'tekrar açılıyor' : 'tamamlanıyor';
    
    this.logger.info(`Task ${actionText}`, { 
      taskId: task.id, 
      taskTitle: task.title,
      currentStatus: task.isCompleted ? 'completed' : 'pending',
      action
    }, 'TaskListComponent');
    
    // OPTIMISTIC UPDATE: UI'ı hemen güncelle (backend response'u beklemeden)
    const originalTask = { ...task }; // Hata durumunda geri döndürmek için orijinal kopyayı sakla
    const taskIndex = this.tasks.findIndex(t => t.id === task.id);
    
    if (taskIndex !== -1) {
      // ÖNEMLI: Angular change detection için array referansını değiştir
      // Sadece array[index] = newValue yapmak yeterli değil!
      const updatedTask: TaskModel = {
        ...this.tasks[taskIndex],
        isCompleted: !task.isCompleted,
        completedAt: task.isCompleted ? null : new Date().toISOString()
      };
      
      // Yeni array referansı oluştur (spread operator ile)
      this.tasks = [
        ...this.tasks.slice(0, taskIndex), // Onceki tasklar
        updatedTask, // Guncellenen task
        ...this.tasks.slice(taskIndex + 1) // Sonraki tasklar
      ];
      
      this.logger.debug('Optimistic update uygulandı', {
        taskId: task.id,
        newIsCompleted: updatedTask.isCompleted,
        newCompletedAt: updatedTask.completedAt
      }, 'TaskListComponent');
    }
    
    // Task durumuna göre ilgili servisi çağır
    const operation$ = originalTask.isCompleted 
      ? this.taskService.reopenTask(task.id)
      : this.taskService.completeTask(task.id);
    
    operation$
      .pipe(
        catchError((err) => {
          this.logger.error(`Task ${action} hatası - Optimistic update geri alınıyor`, { 
            error: err, 
            taskId: task.id, 
            taskTitle: task.title 
          }, 'TaskListComponent');
          
          // ROLLBACK: Hata durumunda UI'ı eski haline geri döndür
          if (taskIndex !== -1) {
            // ÖNEMLI: Array referansını değiştir (change detection için)
            this.tasks = [
              ...this.tasks.slice(0, taskIndex),
              originalTask,
              ...this.tasks.slice(taskIndex + 1)
            ];
            this.logger.debug('Optimistic update geri alındı (rollback)', {
              taskId: task.id,
              restoredIsCompleted: originalTask.isCompleted,
              restoredCompletedAt: originalTask.completedAt
            }, 'TaskListComponent');
          }
          
          this.errors = this.errorHandler.handleHttpError(err);
          this.toggleTaskStates.set(task.id, LoadingState.NOT_LOADED);
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (message) => {
          this.logger.info(`Task başarıyla ${originalTask.isCompleted ? 'tekrar açıldı' : 'tamamlandı'}`, { 
            taskId: task.id, 
            taskTitle: task.title,
            message,
            optimisticUpdateConfirmed: true
          }, 'TaskListComponent');
          
          // Loading state'i temizle
          this.toggleTaskStates.set(task.id, LoadingState.LOADED);
          
          // NOT: refreshTasks() ÇAĞRILMIYOR!
          // Çünkü UI zaten optimistic update ile güncel durumda
          // Backend'den başarı mesajı geldiğine göre değişiklik onaylandı
        },
        error: (error) => {
          this.logger.error('Subscribe error', { error }, 'TaskListComponent');
          this.toggleTaskStates.set(task.id, LoadingState.NOT_LOADED);
        }
      });
  }
  
  /**
   * Belirli bir task'ın toggle işleminde loading durumunda olup olmadığını kontrol et
   */
  isTaskToggling(taskId: number): boolean {
    return this.toggleTaskStates.get(taskId) === LoadingState.LOADING;
  }
}
