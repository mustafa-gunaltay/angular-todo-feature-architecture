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
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';

// ============================================================================
// FEATURE SPECIFIC IMPORTS
// ============================================================================
import { TaskService } from '../../services/task.service';
import { Priority, PriorityHelper } from '../../models/priority.model';
import { Errors } from '../../../../core/models/errors.model';
import { LoadingState } from '../../../../core/models/loading-state.model';
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';
import { LoggerService } from '../../../../core/logging';
import { ErrorHandlerService } from '../../../../core/error-handling';

/**
 * Task Form Interface
 * Reactive form için type-safe interface
 */
interface TaskForm {
  title: FormControl<string>;
  description: FormControl<string>;
  priority: FormControl<Priority>;
  dueDate: FormControl<Date | null>;
}

/**
 * Priority Select Option Interface
 * ng-zorro select için option yapısı
 */
interface PriorityOption {
  label: string;
  value: Priority;
  color: string;
}

/**
 * Task Create Component (Page Component)
 * 
 * Sorumluluklar:
 * - Yeni görev oluşturma formu
 * - Form validation (title required, max length)
 * - Priority seçimi (nz-select ile)
 * - DueDate seçimi (nz-date-picker ile)
 * - Backend hatalarını ListErrorsComponent ile gösterir
 * - Başarılı oluşturma sonrası görevler sayfasına yönlendirir
 * 
 * Route: /tasks/create
 * 
 * Backend Validation Rules:
 * - Title: Required, max 200 chars, XSS-safe HTML
 * - Description: Optional, max 1000 chars, XSS-safe HTML
 * - Priority: Valid enum (Low=0, Medium=1, High=2)
 * - DueDate: Optional, future date, required if priority is High
 * - UserId: Otomatik (getCurrentUserId() ile alınır)
 * 
 * Success Flow:
 * 1. Form submit edilir
 * 2. Backend'e POST /api/taskitem isteği gönderilir
 * 3. Backend yeni task ID'si döner
 * 4. /tasks sayfasına yönlendirilir
 */
@Component({
  selector: 'app-task-create',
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
    NzSelectModule,
    NzDatePickerModule,
    ListErrorsComponent
  ],
  templateUrl: './task-create.component.html',
  styleUrls: ['./task-create.component.css']
})
export class TaskCreateComponent implements OnInit {
  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================
  
  // FORM STATE: Reactive form (type-safe FormGroup)
  taskForm!: FormGroup<TaskForm>;
  
  // UI STATE: Loading durumu
  submitState: LoadingState = LoadingState.NOT_LOADED;
  // LoadingState enum'unu template'te kullanmak için expose et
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
  
  // ==========================================================================
  // LIFECYCLE & DEPENDENCY INJECTION
  // ==========================================================================
  
  // Modern approach: inject() fonksiyonu ile DI
  private readonly taskService = inject(TaskService);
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
   * Form'u initialize eder
   * 
   * Best Practice: Constructor'da değil ngOnInit'te initialization yapılır
   */
  ngOnInit(): void {
    this.logger.debug('TaskCreateComponent initialized');
    this.initializeForm();
  }
  
  // ==========================================================================
  // FORM INITIALIZATION
  // ==========================================================================
  
  /**
   * Form'u oluştur ve validation kurallarını tanımla
   * 
   * Validation Rules:
   * - Title: Required, max 200 chars (backend'le senkronize)
   * - Description: Optional, max 1000 chars (backend'le senkronize)
   * - Priority: Required, valid enum value
   * - DueDate: Optional, but required if Priority is High (backend rule)
   */
  private initializeForm(): void {
    this.taskForm = new FormGroup<TaskForm>({
      title: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.maxLength(200)
        ]
      }),
      description: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.maxLength(1000)
        ]
      }),
      priority: new FormControl(Priority.Medium, {
        nonNullable: true,
        validators: [Validators.required]
      }),
      dueDate: new FormControl<Date | null>(null, {
        nonNullable: false
      })
    });
    
    this.logger.debug('Form initialized with validation rules', {
      validations: {
        title: 'required, maxLength(200)',
        description: 'maxLength(1000)',
        priority: 'required',
        dueDate: 'optional (required if priority is High)'
      }
    });


    this.setupPriorityValidation();
  }
  
  // ==========================================================================
  // DYNAMIC VALIDATION SETUP
  // ==========================================================================
  
  /**
   * Priority alanı değiştiğinde dueDate validasyonunu dinamik olarak günceller
   * 
   * Business Rule: 
   * - Priority = High ise: dueDate ZORUNLU (required)
   * - Priority = Low/Medium ise: dueDate opsiyonel
   * 
   * Reactive Pattern:
   * 1. priority.valueChanges Observable'ına abone ol
   * 2. Her değişiklikte yeni priority değerini al
   * 3. High ise: dueDate'e required validator ekle
   * 4. Değilse: dueDate'in tüm validator'larını temizle
   * 5. updateValueAndValidity() ile değişikliği uygula
   * 
   * Memory Management:
   * - takeUntilDestroyed() ile component destroy olunca abonelik otomatik iptal edilir
   */
  private setupPriorityValidation(): void {
    const priorityControl = this.taskForm.controls.priority;
    const dueDateControl = this.taskForm.controls.dueDate;
    
    this.logger.debug('Priority validation setup başlatılıyor');
    
    // Priority alanının değer akışına (valueChanges) abone ol
    priorityControl.valueChanges
      .pipe(
        // Component destroy olduğunda bu aboneliği otomatik bitir
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(newPriority => {
        // Reaksiyon: Yeni seçilen öncelik 'Yüksek' mi?
        if (newPriority === Priority.High) {
          // 'Yüksek' ise: dueDate alanına 'zorunlu' kuralını ekle
          this.logger.debug('Priority High seçildi - DueDate artık zorunlu');
          dueDateControl.setValidators([Validators.required]);
        } else {
          // 'Yüksek' değilse: dueDate alanındaki tüm kuralları temizle
          this.logger.debug('Priority Low/Medium seçildi - DueDate artık opsiyonel');
          dueDateControl.clearValidators();
        }
        
        // Değişikliğin geçerli olması için kontrolü güncelle
        dueDateControl.updateValueAndValidity();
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
   * 2. Backend'e task oluşturma isteği
   * 3. Başarılı ise: Tasks sayfasına yönlendir
   * 4. Hatalı ise: Hataları göster
   */
  submitForm(): void {
    // Form invalid ise submit etme
    // invalid alani = taskForm FormGroup'u icindeki tum FormControl'lerin
    // Validation durumunu kontrol eder herhangi bir validation false olmussa
    // true döner
    if (this.taskForm.invalid) {
      this.logger.warn('Form invalid - validation hatası', {
        errors: this.taskForm.errors,
        controls: {
          title: this.taskForm.controls.title.errors,
          description: this.taskForm.controls.description.errors,
          priority: this.taskForm.controls.priority.errors,
          dueDate: this.taskForm.controls.dueDate.errors
        }
      });
      
      // Tüm kontrolları "touched" yap ki validation mesajları görünsün
      Object.values(this.taskForm.controls).forEach(control => {
        control.markAsTouched(); // Her form alanını "dokunulmuş" olarak işaretler
        control.updateValueAndValidity(); // Validation kurallarını yeniden kontrol eder
      });
      
      return;
    }
    
    // Önceki hataları temizle
    this.errors = null;
    this.submitState = LoadingState.LOADING;
    
    // Form değerlerini al
    const title = this.taskForm.value.title!;
    const description = this.taskForm.value.description || null;
    const priority = this.taskForm.value.priority!;
    const dueDate = this.taskForm.value.dueDate || null;
    
    this.logger.info('Task oluşturuluyor', { 
      title, 
      priority: PriorityHelper.getPriorityText(priority),
      hasDueDate: !!dueDate 
    });
    
    // Backend'e task oluşturma isteği gönder
    this.taskService.createTask(title, description, priority, dueDate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (taskId) => {
          this.logger.info('Task başarıyla oluşturuldu', { taskId });
          this.submitState = LoadingState.LOADED;
          
          // Tasks Detail sayfasına yönlendir
          void this.router.navigate(['/tasks', taskId]);
        },
        error: (err) => {
          this.logger.error('Task oluşturma hatası', { error: err });
          
          // Hataları göster (ListErrorsComponent ile)
          this.errors = this.errorHandler.handleHttpError(err);
          this.submitState = LoadingState.NOT_LOADED;
        }
      });
  }
  
  // ==========================================================================
  // UTILITY METHODS
  // ==========================================================================
  
  /**
   * İptal butonuna tıklandığında tasks sayfasına dön
   */
  cancel(): void {
    this.logger.debug('Task oluşturma iptal edildi');
    void this.router.navigate(['/tasks']);
  }
  
  /**
   * DatePicker için gelecek tarihleri devre dışı bırak
   * Backend validation: DueDate gelecek tarih olmalı
   */
  disabledDate = (current: Date): boolean => {
    // Bugünden önceki tarihleri disable et
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return current < today;
  };
}
