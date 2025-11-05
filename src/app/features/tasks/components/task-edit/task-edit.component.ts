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
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzCheckboxModule } from 'ng-zorro-antd/checkbox';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { TaskService } from '../../services/task.service';
import { TaskModel } from '../../models/task.model';
import { Priority, PriorityHelper } from '../../models/priority.model';
import { Errors } from '../../../../core/models/errors.model';
import { LoadingState } from '../../../../core/models/loading-state.model';
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';
import { LoggerService } from '../../../../core/logging';
import { ErrorHandlerService } from '../../../../core/error-handling';

/**
 * Priority Select Option Interface
 */
interface PriorityOption {
  label: string;
  value: Priority;
  color: string;
}

/**
 * Task Edit Component (Page Component)
 * 
 * Sorumluluklar:
 * - Route parametresinden task ID'sini alır
 * - Mevcut task bilgilerini yükler ve forma doldurur
 * - Kullanıcının sadece değişen alanları güncellemesine izin verir (Selective Update)
 * - Validation hatalarını gösterir
 * - Backend hatalarını ListErrorsComponent ile gösterir
 * - Güncelleme başarılı olursa detail sayfasına yönlendirir
 * 
 * Route: /tasks/:id/edit
 * Örnek: /tasks/123/edit
 * 
 * Selective Update Pattern:
 * - Sadece değişen alanlar backend'e gönderilir
 * - title değişmemişse undefined (backend'e gönderilmez)
 * - description değişmemişse undefined (backend'e gönderilmez)
 * - priority değişmemişse undefined (backend'e gönderilmez)
 * - dueDate değişmemişse undefined (backend'e gönderilmez)
 * - clearDueDate: true → DueDate'i null yap
 * - clearDescription: true → Description'ı null yap
 */
@Component({
  selector: 'app-task-edit',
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
    NzSelectModule,
    NzDatePickerModule,
    NzCheckboxModule,
    ListErrorsComponent
  ],
  templateUrl: './task-edit.component.html',
  styleUrls: ['./task-edit.component.css']
})
export class TaskEditComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // SERVER STATE: API'den gelen mevcut task verisi
  task: TaskModel | null = null;
  
  // FORM STATE: Reactive form
  editForm!: FormGroup;
  
  // UI STATE: Loading durumları
  loadingState: LoadingState = LoadingState.NOT_LOADED;  // Task yüklenirken
  submitState: LoadingState = LoadingState.NOT_LOADED;   // Form gönderilirken
  readonly LoadingState = LoadingState;
  
  // ERROR STATE: Backend hatalarını göstermek için
  errors: Errors | null = null;
  
  // DROPDOWN OPTIONS: Priority seçenekleri
  priorityOptions: PriorityOption[] = [
    {
      label: PriorityHelper.getPriorityText(Priority.Low),
      value: Priority.Low,
      color: PriorityHelper.getPriorityColor(Priority.Low)
    },
    {
      label: PriorityHelper.getPriorityText(Priority.Medium),
      value: Priority.Medium,
      color: PriorityHelper.getPriorityColor(Priority.Medium)
    },
    {
      label: PriorityHelper.getPriorityText(Priority.High),
      value: Priority.High,
      color: PriorityHelper.getPriorityColor(Priority.High)
    }
  ];
  
  // Helper classes'ı template'te kullanmak için expose et
  readonly PriorityHelper = PriorityHelper;

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  private readonly taskService = inject(TaskService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(ErrorHandlerService);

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
   */
  get isSaveDisabled(): boolean {
    return !this.isFormValid || !this.isFormDirty || this.submitState === LoadingState.LOADING;
  }

  // ==========================================================================
  // LIFECYCLE HOOKS
  // ==========================================================================
  
  ngOnInit(): void {
    // Form'u oluştur
    this.initializeForm();
    
    // Route parametresinden ID'yi al
    const taskId = this.route.snapshot.params['id'];
    
    this.logger.debug('TaskEditComponent initialized', { taskId });
    
    // ID geçerli mi kontrol et
    if (!taskId || isNaN(Number(taskId))) {
      this.logger.error('Geçersiz task ID\'si', { taskId });
      this.errors = { errors: ['Geçersiz task ID\'si'] };
      return;
    }

    // Task'ı yükle ve forma doldur
    this.loadTask(Number(taskId));
  }

  // ==========================================================================
  // FORM INITIALIZATION
  // ==========================================================================
  
  /**
   * Reactive form'u oluştur
   * 
   * Validation Rules:
   * - title: Zorunlu, min 1 karakter, max 200 karakter
   * - description: Opsiyonel, max 1000 karakter
   * - priority: Zorunlu
   * - dueDate: Opsiyonel
   * - clearDueDate: Checkbox
   * - clearDescription: Checkbox
   */
  private initializeForm(): void {
    this.editForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(1), Validators.maxLength(200)]],
      description: ['', [Validators.maxLength(1000)]],
      priority: [Priority.Medium, [Validators.required]],
      dueDate: [null],
      clearDueDate: [false],
      clearDescription: [false]
    });

    // Clear checkbox'ları izle
    this.editForm.get('clearDueDate')?.valueChanges.subscribe(checked => {
      if (checked) {
        // clearDueDate true ise dueDate'i disable et
        this.editForm.get('dueDate')?.disable();
        this.editForm.get('dueDate')?.setValue(null);
      } else {
        this.editForm.get('dueDate')?.enable();
      }
    });

    this.editForm.get('clearDescription')?.valueChanges.subscribe(checked => {
      if (checked) {
        // clearDescription true ise description'ı disable et ve temizle
        this.editForm.get('description')?.disable();
        this.editForm.get('description')?.setValue('');
      } else {
        this.editForm.get('description')?.enable();
      }
    });

    this.logger.debug('Edit form initialized');
  }

  // ==========================================================================
  // DATA LOADING METHODS
  // ==========================================================================
  
  /**
   * Task'ı backend'den yükle ve forma doldur
   */
  private loadTask(id: number): void {
    this.loadingState = LoadingState.LOADING;
    this.errors = null;

    this.logger.debug('Task yükleniyor', { id });

    this.taskService.getTaskById(id)
      .pipe(
        catchError((err) => {
          this.logger.error('Task yükleme hatası', { id, error: err });
          this.errors = this.errorHandler.handleHttpError(err);
          this.loadingState = LoadingState.NOT_LOADED;
          return throwError(() => err);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (task) => {
          this.logger.info('Task başarıyla yüklendi', { task });
          this.task = task;
          this.populateForm(task);
          this.loadingState = LoadingState.LOADED;
        }
      });
  }

  /**
   * Forma mevcut task bilgilerini doldur
   */
  private populateForm(task: TaskModel): void {
    this.editForm.patchValue({
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      dueDate: task.dueDate ? new Date(task.dueDate) : null,
      clearDueDate: false,
      clearDescription: false
    });

    // İlk değerlerden sonra pristine yap
    this.editForm.markAsPristine();

    this.logger.debug('Form dolduruldu', { formValue: this.editForm.value });
  }

  // ==========================================================================
  // FORM SUBMISSION
  // ==========================================================================
  
  /**
   * Formu gönder ve task'ı güncelle
   * 
   * Selective Update Pattern:
   * - Sadece değişen alanları backend'e gönder
   * - Unchanged fields = undefined (not sent to backend)
   */
  onSubmit(): void {
    // Guard: Form geçersiz veya değişmemiş ise işlem yapma
    if (!this.isFormValid || !this.isFormDirty || !this.task) {
      this.logger.warn('Form geçersiz veya değişmemiş', {
        isValid: this.isFormValid,
        isDirty: this.isFormDirty,
        hasTask: !!this.task
      });
      return;
    }

    this.submitState = LoadingState.LOADING;
    this.errors = null;

    // Form değerlerini al
    const formValue = this.editForm.getRawValue(); // getRawValue() disabled fields'ları da alır

    // Selective Update: Sadece değişen alanları gönder
    const updateData: {
      title?: string;
      description?: string;
      priority?: Priority;
      dueDate?: Date;
      clearDueDate?: boolean;
      clearDescription?: boolean;
    } = {};

    // Title değişti mi?
    if (formValue.title !== this.task.title) {
      updateData.title = formValue.title;
      this.logger.debug('Title değişti', { 
        old: this.task.title, 
        new: formValue.title 
      });
    }

    // Description değişikliklerini kontrol et
    const currentDescription = this.task.description || '';
    const formDescription = formValue.description || '';
    
    if (formValue.clearDescription) {
      // Description temizlenecek
      updateData.clearDescription = true;
      this.logger.debug('Description temizlenecek');
    } else if (formDescription !== currentDescription) {
      // Description değişti
      updateData.description = formDescription;
      this.logger.debug('Description değişti', { 
        old: currentDescription, 
        new: formDescription 
      });
    }

    // Priority değişti mi?
    if (formValue.priority !== this.task.priority) {
      updateData.priority = formValue.priority;
      this.logger.debug('Priority değişti', { 
        old: this.task.priority, 
        new: formValue.priority 
      });
    }

    // DueDate değişikliklerini kontrol et
    const currentDueDate = this.task.dueDate ? new Date(this.task.dueDate).toDateString() : null;
    const formDueDate = formValue.dueDate ? new Date(formValue.dueDate).toDateString() : null;
    
    if (formValue.clearDueDate) {
      // DueDate temizlenecek
      updateData.clearDueDate = true;
      this.logger.debug('DueDate temizlenecek');
    } else if (formDueDate !== currentDueDate) {
      // DueDate değişti
      if (formValue.dueDate) {
        updateData.dueDate = new Date(formValue.dueDate);
        this.logger.debug('DueDate değişti', { 
          old: currentDueDate, 
          new: formDueDate 
        });
      }
    }

    // Hiçbir alan değişmemişse uyarı ver
    if (Object.keys(updateData).length === 0) {
      this.logger.warn('Hiçbir alan değişmemiş');
      this.submitState = LoadingState.NOT_LOADED;
      return;
    }

    this.logger.info('Task güncelleniyor', {
      id: this.task.id,
      updateData
    });

    // Backend'e güncelleme isteği gönder
    this.taskService.updateTask(this.task.id, updateData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (message) => {
          this.logger.info('Task başarıyla güncellendi', { 
            taskId: this.task!.id,
            message 
          });
          this.submitState = LoadingState.LOADED;
          // Başarılı ise detail sayfasına yönlendir
          void this.router.navigate(['/tasks', this.task!.id]);
        },
        error: (error) => {
          this.logger.error('Task güncelleme hatası', { error });
          this.errors = this.errorHandler.handleHttpError(error);
          this.submitState = LoadingState.NOT_LOADED;
        }
      });
  }

  // ==========================================================================
  // NAVIGATION METHODS
  // ==========================================================================
  
  /**
   * İptal et ve detail sayfasına geri dön
   */
  cancel(): void {
    if (!this.task) {
      void this.router.navigate(['/tasks']);
      return;
    }

    // Form değişmişse onay sor
    if (this.isFormDirty) {
      if (!confirm('Değişiklikler kaydedilmedi. Çıkmak istediğinizden emin misiniz?')) {
        return;
      }
    }

    this.logger.debug('Güncelleme iptal edildi, detail sayfasına dönülüyor');
    void this.router.navigate(['/tasks', this.task.id]);
  }

  // ==========================================================================
  // UTILITY METHODS
  // ==========================================================================
  
  /**
   * DatePicker için gelecek tarihleri devre dışı bırak
   */
  disabledDate = (current: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return current < today;
  };
}
