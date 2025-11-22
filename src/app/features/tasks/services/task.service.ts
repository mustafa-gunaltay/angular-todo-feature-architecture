import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { TaskModel } from '../models/task.model';
import { Priority, PriorityHelper, PriorityNumeric } from '../models/priority.model';
import { TaskFilterParams } from '../models/filter/task-filter-params.model';
import { BaseResponse, BaseResponseHelper, PagedList, PagedListHelper, ExtendedPagedList } from '../../../core/models';
import { UserService } from '../../../core/auth/services/user.service';
import { LoggerService } from '../../../core/logging';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class TaskService {
  private apiUrl = `${environment.apiUrl}/taskitem`;

  constructor(
    private http: HttpClient,
    private userService: UserService,
    private logger: LoggerService
  ) {}

  /**
   * Yeni task oluştur (Create Task)
   * 
   * @param title - Task başlığı (zorunlu, max 200 karakter)
   * @param description - Task açıklaması (opsiyonel, max 1000 karakter)
   * @param priority - Öncelik seviyesi (Low, Medium, High)
   * @param dueDate - Son teslim tarihi (opsiyonel, gelecek tarih olmalı)
   * @returns Observable<number> - Oluşturulan task'ın ID'si
   * 
   * Backend Endpoint: POST /api/taskitem
   * Backend Command Model: CreateTaskItemCommand { Title, Description?, Priority, DueDate?, UserId }
   * 
   * Backend Response:
   * - Başarılı: 201 Created + Result<int> { isSuccess: true, value: taskId, successes: ["Task created successfully"] }
   * - Validation Error: 400 Bad Request + Result<int> { hasValidationErrors: true, errors: [...] }
   * - User Not Found: 400 Bad Request + Result<int> { errors: ["User not found"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - Title: Zorunlu, max 200 karakter, güvenli HTML
   * - Description: Opsiyonel, max 1000 karakter, güvenli HTML
   * - Priority: Valid enum (Low=0, Medium=1, High=2)
   * - DueDate: Gelecek tarih olmalı (bugünden sonra)
   * - High Priority Tasks: DueDate zorunlu
   * - UserId: > 0
   * 
   * Backend Implementation Details:
   * - XSS koruması için input sanitization yapılır
   * - User existence ve active status kontrol edilir
   * - Yüksek öncelikli task'lar için DueDate zorunludur
   * - DueDate gelecek tarih olmalıdır
   * - Task domain constructor ile oluşturulur
   * - Başarılı oluşturma sonrası Location header ile task URI döner
   * 
   * @example
   * // Basit task oluştur
   * this.taskService.createTask('Yeni Görev', null, Priority.Medium, null).subscribe({
   *   next: (taskId) => console.log('Task ID:', taskId),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Detaylı task oluştur
   * const dueDate = new Date();
   * dueDate.setDate(dueDate.getDate() + 7); // 7 gün sonra
   * this.taskService.createTask(
   *   'Önemli Görev',
   *   'Detaylı açıklama',
   *   Priority.High,
   *   dueDate
   * ).subscribe({
   *   next: (taskId) => {
   *     console.log('Yüksek öncelikli task oluşturuldu:', taskId);
   *     this.router.navigate(['/tasks', taskId]);
   *   },
   *   error: (err) => console.error('Hata:', err)
   * });
   */
  createTask(
    title: string,
    description: string | null,
    priority: Priority,
    dueDate: Date | null
  ): Observable<number> {
    // Mevcut kullanıcının ID'sini al
    const userId = this.userService.getCurrentUserId();
    
    if (!userId) {
      this.logger.error('UserId bulunamadı - kullanıcı oturum açmamış', {}, 'TaskService');
      return throwError(() => new Error('Kullanıcı oturumu bulunamadı. Lütfen tekrar giriş yapın.'));
    }

    this.logger.debug('Yeni task oluşturuluyor', { 
      title, 
      priority,
      hasDueDate: !!dueDate,
      userId 
    }, 'TaskService');

    const body = {
      title: title,
      description: description,
      priority: PriorityHelper.toNumeric(priority), // Backend numeric priority bekliyor
      dueDate: dueDate ? dueDate.toISOString() : null,
      userId: userId
    };

    return this.http.post<BaseResponse<number>>(`${this.apiUrl}`, body).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          const taskId = response.value;
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task başarıyla oluşturuldu';
          
          this.logger.info('Task başarıyla oluşturuldu', { 
            taskId,
            title,
            priority,
            userId,
            message: successMessage
          }, 'TaskService');
          
          return taskId;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { 
          errorMessage, 
          title,
          userId 
        }, 'TaskService');
        throw new Error(errorMessage || 'Task oluşturulamadı');
      }),
      catchError(error => {
        this.logger.error('Task oluşturma hatası', { 
          error, 
          title,
          userId,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası veya business rule violation
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            
            // Specific validation messages
            if (errorMessage.includes('Title is required')) {
              throw new Error('Görev başlığı zorunludur.');
            }
            if (errorMessage.includes('must not exceed 200 characters')) {
              throw new Error('Başlık en fazla 200 karakter olabilir.');
            }
            if (errorMessage.includes('must not exceed 1000 characters')) {
              throw new Error('Açıklama en fazla 1000 karakter olabilir.');
            }
            if (errorMessage.includes('High priority tasks require a due date')) {
              throw new Error('Yüksek öncelikli görevler için son tarih zorunludur.');
            }
            if (errorMessage.includes('Due date must be in the future')) {
              throw new Error('Son tarih gelecekte bir tarih olmalıdır.');
            }
            if (errorMessage.includes('dangerous content')) {
              throw new Error('Girilen içerik güvenli değil. Lütfen HTML etiketlerini kaldırın.');
            }
            
            throw new Error(errorMessage || 'Geçersiz görev bilgileri');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            
            // User not found
            if (errorMessage.includes('User not found')) {
              throw new Error('Kullanıcı bulunamadı.');
            }
            
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz görev bilgileri. Lütfen tüm alanları kontrol edin.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Görev oluşturma yetkiniz yok');
          }
          throw new Error('Görev oluşturma yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Task'ı güncelle (Update Task - Selective Update Pattern)
   * 
   * @param id - Güncellenecek task'ın ID'si
   * @param updates - Güncellenecek alanlar (sadece değiştirilecek alanlar gönderilir)
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: PUT /api/taskitem/{id}
   * Backend Command Model: UpdateTaskItemCommand { TaskItemId, Title?, Description?, Priority?, DueDate?, ClearDueDate?, ClearDescription? }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result { isSuccess: true, successes: ["Task updated successfully"] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: [...] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Selective Update Pattern:
   * - undefined/null değerler = "Bu alanı değiştirme" (mevcut değeri koru)
   * - dolu değerler = "Bu alanı güncelle"
   * - clearDueDate: true = "DueDate'i null yap"
   * - clearDescription: true = "Description'i null yap"
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * - Title: Varsa, notEmpty, max 200 chars
   * - Description: Varsa, max 1000 chars
   * - Priority: Varsa, valid enum (Low=0, Medium=1, High=2)
   * - DueDate: Varsa, future date
   * - High Priority: DueDate temizlenemez, DueDate zorunlu
   * - clearDueDate ve DueDate aynı anda set edilemez
   * - clearDescription ve Description aynı anda set edilemez
   * 
   * Backend Implementation Details:
   * - Selective update: Sadece gönderilen alanlar güncellenir
   * - Explicit flags (clearDueDate, clearDescription) ile null ayarlama
   * - High priority task'larda DueDate zorunlu (temizlenemez)
   * - XSS koruması için input sanitization
   * - Domain entity methods ile güncelleme (SetTitle, SetDescription, etc.)
   * 
   * @example
   * // Sadece title güncelle
   * this.taskService.updateTask(123, { title: 'Yeni Başlık' }).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Priority ve DueDate güncelle
   * this.taskService.updateTask(123, {
   *   priority: Priority.High,
   *   dueDate: new Date('2025-12-31')
   * }).subscribe({
   *   next: (message) => console.log('Güncellendi:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Description'ı temizle (null yap)
   * this.taskService.updateTask(123, { clearDescription: true }).subscribe({
   *   next: (message) => console.log('Açıklama temizlendi'),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // DueDate'i temizle (sadece Low/Medium priority için)
   * this.taskService.updateTask(123, { clearDueDate: true }).subscribe({
   *   next: (message) => console.log('Tarih temizlendi'),
   *   error: (err) => console.error('Hata:', err)
   * });
   */
  updateTask(
    id: number,
    updates: {
      title?: string;
      description?: string;
      priority?: Priority;
      dueDate?: Date;
      clearDueDate?: boolean;
      clearDescription?: boolean;
    }
  ): Observable<string> {
    this.logger.debug('Task güncelleniyor', { 
      taskId: id,
      updates 
    }, 'TaskService');

    // Backend'in beklediği formatta body oluştur
    const body: any = {};
    
    // Sadece tanımlı alanları ekle (selective update)
    if (updates.title !== undefined) {
      body.title = updates.title;
    }
    
    if (updates.description !== undefined) {
      body.description = updates.description;
    }
    
    if (updates.priority !== undefined) {
      body.priority = PriorityHelper.toNumeric(updates.priority); // Backend numeric priority bekliyor
    }
    
    if (updates.dueDate !== undefined) {
      body.dueDate = updates.dueDate.toISOString();
    }
    
    if (updates.clearDueDate !== undefined) {
      body.clearDueDate = updates.clearDueDate;
    }
    
    if (updates.clearDescription !== undefined) {
      body.clearDescription = updates.clearDescription;
    }

    return this.http.put<BaseResponse<void>>(`${this.apiUrl}/${id}`, body).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı kontrol et
        if (response.isSuccess) {
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task başarıyla güncellendi';
          
          this.logger.info('Task başarıyla güncellendi', { 
            taskId: id,
            updates,
            message: successMessage
          }, 'TaskService');
          
          return successMessage;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { 
          errorMessage, 
          taskId: id,
          updates 
        }, 'TaskService');
        throw new Error(errorMessage || 'Task güncellenemedi');
      }),
      catchError(error => {
        this.logger.error('Task güncelleme hatası', { 
          error, 
          taskId: id,
          updates,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası veya business rule violation
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            
            // Specific validation messages
            if (errorMessage.includes('Title cannot be empty')) {
              throw new Error('Görev başlığı boş olamaz.');
            }
            if (errorMessage.includes('must not exceed 200 characters')) {
              throw new Error('Başlık en fazla 200 karakter olabilir.');
            }
            if (errorMessage.includes('must not exceed 1000 characters')) {
              throw new Error('Açıklama en fazla 1000 karakter olabilir.');
            }
            if (errorMessage.includes('High priority tasks cannot have cleared due date')) {
              throw new Error('Yüksek öncelikli görevlerin son tarihi temizlenemez.');
            }
            if (errorMessage.includes('High priority tasks require a due date')) {
              throw new Error('Yüksek öncelikli görevler için son tarih zorunludur.');
            }
            if (errorMessage.includes('Due date must be in the future')) {
              throw new Error('Son tarih gelecekte bir tarih olmalıdır.');
            }
            if (errorMessage.includes('Cannot clear due date and set a new due date at the same time')) {
              throw new Error('Aynı anda hem tarih temizlenemez hem de yeni tarih atanamaz.');
            }
            if (errorMessage.includes('Cannot clear description and set a new description at the same time')) {
              throw new Error('Aynı anda hem açıklama temizlenemez hem de yeni açıklama atanamaz.');
            }
            if (errorMessage.includes('Priority must be a valid enum value')) {
              throw new Error('Geçersiz öncelik seviyesi.');
            }
            if (errorMessage.includes('TaskItemId must be greater than 0')) {
              throw new Error('Geçersiz görev ID\'si.');
            }
            
            throw new Error(errorMessage || 'Geçersiz güncelleme bilgileri');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            
            // Business rule violations
            if (errorMessage.includes('Cannot clear due date for high priority tasks')) {
              throw new Error('Yüksek öncelikli görevlerin son tarihi temizlenemez.');
            }
            
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz güncelleme bilgileri. Lütfen tüm alanları kontrol edin.');
        }
        
        // 404 Not Found - Task bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task bulunamadı', { errorMessage, taskId: id }, 'TaskService');
            throw new Error(errorMessage || 'Task bulunamadı');
          }
          throw new Error('Task bulunamadı. Task silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu task\'ı güncelleme yetkiniz yok');
          }
          throw new Error('Bu task\'ı güncelleme yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Kullanıcıya ait tüm task'ları getir
   * 
   * @param userId - Task'ları getirilecek kullanıcının ID'si
   * @returns Observable<TaskModel[]> - Kullanıcıya ait task'lar
   * 
   * Backend Endpoint: GET /api/taskitem/user-tasks?UserId={userId}
   * Backend Query Model: GetTaskItemsByUserIdQuery { UserId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result<IReadOnlyList<TaskItemViewModel>> { isSuccess: true, value: [...] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["UserId must be greater than 0"] }
   * - User Not Found: 404 Not Found + Result { errors: ["User not found"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - UserId: > 0
   * 
   * Response Details:
   * - Her task içinde categories dizisi bulunur (LightCategoryModel[])
   * - CompletedAt: Task tamamlanmışsa tarih, değilse null
   * - DueDate: Son teslim tarihi (opsiyonel)
   * - Priority: Low(0), Medium(1), High(2) enum değerleri
   * - IsCompleted: boolean
   * 
   * @example
   * // Mevcut kullanıcının task'larını getir
   * const userId = this.userService.getCurrentUserId();
   * this.taskService.getTasksByUserId(userId).subscribe({
   *   next: (tasks) => console.log('Task\'lar:', tasks),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Belirli bir kullanıcının task'larını getir
   * this.taskService.getTasksByUserId(1008).subscribe(tasks => {
   *   const completed = tasks.filter(t => t.isCompleted).length;
   *   const pending = tasks.filter(t => !t.isCompleted).length;
   *   console.log(`${completed} tamamlandı, ${pending} devam ediyor`);
   * });
   */
  getTasksByUserId(userId: number): Observable<TaskModel[]> {
    this.logger.debug('Kullanıcı task\'ları getiriliyor', { userId }, 'TaskService');

    // Query parameter ile gönder
    return this.http.get<BaseResponse<TaskModel[]>>(`${this.apiUrl}/user-tasks`, {
      params: { UserId: userId.toString() }
    }).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          const tasks = response.value;
          const completedCount = tasks.filter(t => t.isCompleted).length;
          const pendingCount = tasks.filter(t => !t.isCompleted).length;
          
          this.logger.info('Kullanıcı task\'ları başarıyla yüklendi', { 
            userId, 
            totalCount: tasks.length,
            completedCount,
            pendingCount
          }, 'TaskService');
          
          return tasks;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          this.logger.error('Backend hatası', { errorMessage, userId }, 'TaskService');
          throw new Error(errorMessage || 'Kullanıcı task\'ları getirilemedi');
        }
        
        // Value yoksa boş array dön
        this.logger.warn('Response başarılı ama value yok', { response, userId }, 'TaskService');
        return [];
      }),
      catchError(error => {
        this.logger.error('Kullanıcı task\'ları getirme hatası', { 
          error, 
          userId, 
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            throw new Error(errorMessage || 'Geçersiz kullanıcı ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz kullanıcı ID\'si. UserId 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Kullanıcı bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Kullanıcı bulunamadı', { errorMessage, userId }, 'TaskService');
            throw new Error(errorMessage || 'Kullanıcı bulunamadı');
          }
          throw new Error('Kullanıcı bulunamadı. Kullanıcı mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu kullanıcının task\'larını görüntüleme yetkiniz yok');
          }
          throw new Error('Bu kullanıcının task\'larını görüntüleme yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * ID'ye göre tek task getir
   * 
   * @param id - Getirilecek task'ın ID'si
   * @returns Observable<TaskModel> - Task detayları
   * 
   * Backend Endpoint: GET /api/taskitem/{id}
   * Backend Query Model: GetTaskItemByIdQuery { TaskItemId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result<TaskItemViewModel> { isSuccess: true, value: {...} }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["TaskItemId must be greater than 0"] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * 
   * @example
   * // Task detayını getir
   * this.taskService.getTaskById(123).subscribe({
   *   next: (task) => console.log('Task:', task),
   *   error: (err) => console.error('Hata:', err)
   * });
   */
  getTaskById(id: number): Observable<TaskModel> {
    this.logger.debug('Task detayı getiriliyor', { taskId: id }, 'TaskService');

    return this.http.get<BaseResponse<TaskModel>>(`${this.apiUrl}/${id}`).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          this.logger.info('Task başarıyla yüklendi', { 
            taskId: response.value.id,
            title: response.value.title,
            isCompleted: response.value.isCompleted
          }, 'TaskService');
          
          return response.value;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          this.logger.error('Backend hatası', { errorMessage, taskId: id }, 'TaskService');
          throw new Error(errorMessage || 'Task bulunamadı');
        }
        
        throw new Error('Task bulunamadı');
      }),
      catchError(error => {
        this.logger.error('Task getirme hatası', { 
          error, 
          taskId: id, 
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            throw new Error(errorMessage || 'Geçersiz task ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz task ID\'si. ID 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Task bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task bulunamadı', { errorMessage, taskId: id }, 'TaskService');
            throw new Error(errorMessage || 'Task bulunamadı');
          }
          throw new Error('Task bulunamadı. Task silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu task\'ı görüntüleme yetkiniz yok');
          }
          throw new Error('Bu task\'ı görüntüleme yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Task'ı sil (Soft Delete)
   * 
   * @param id - Silinecek task'ın ID'si
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: DELETE /api/taskitem/{id}
   * Backend Command Model: DeleteTaskItemCommand { TaskItemId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result { isSuccess: true, successes: ["Task deleted successfully"] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["TaskItemId must be greater than 0"] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * 
   * Backend Implementation Details:
   * - Soft delete yapılır (IsDeleted = true, DeletedAt = now)
   * - Task-Category ilişkileri de soft delete edilir
   * - Tüm işlemler tek transaction'da yapılır
   * - Task mevcut değilse 404 döner
   * 
   * @example
   * // Task silme
   * this.taskService.deleteById(123).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   */
  deleteById(id: number): Observable<string> {
    this.logger.debug('Task siliniyor', { taskId: id }, 'TaskService');

    return this.http.delete<BaseResponse<void>>(`${this.apiUrl}/${id}`).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı kontrol et
        if (response.isSuccess) {
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task başarıyla silindi';
          
          this.logger.info('Task başarıyla silindi', { 
            taskId: id,
            message: successMessage
          }, 'TaskService');
          
          return successMessage;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { errorMessage, taskId: id }, 'TaskService');
        throw new Error(errorMessage || 'Task silinemedi');
      }),
      catchError(error => {
        this.logger.error('Task silme hatası', { 
          error, 
          taskId: id, 
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            throw new Error(errorMessage || 'Geçersiz task ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz task ID\'si. ID 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Task bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task bulunamadı', { errorMessage, taskId: id }, 'TaskService');
            throw new Error(errorMessage || 'Task bulunamadı');
          }
          throw new Error('Task bulunamadı. Task daha önce silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu task\'ı silme yetkiniz yok');
          }
          throw new Error('Bu task\'ı silme yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Task'ı kategoriye ata (Assign Task to Category)
   * 
   * @param taskId - Atanacak task'ın ID'si
   * @param categoryId - Task'ın atanacağı kategorinin ID'si
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: POST /api/taskitem/assign-category
   * Backend Command Model: AssignTaskItemToCategoryCommand { TaskItemId: number, CategoryId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result { isSuccess: true, successes: ["Task assigned to category successfully"] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["TaskItemId must be greater than 0", "CategoryId must be greater than 0"] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Category Not Found: 404 Not Found + Result { errors: ["Category not found"] }
   * - Already Assigned: 400 Bad Request + Result { errors: ["Task is already assigned to this category"] }
   * - Deleted Category: 400 Bad Request + Result { errors: ["Cannot assign task to a deleted category"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * - CategoryId: > 0
   * 
   * Backend Implementation Details:
   * - Task ve Category'nin var olduğu kontrol edilir
   * - Silinmiş kategoriye atama yapılamaz
   * - Aynı kategori-task ilişkisi zaten varsa hata döner
   * - TaskItemCategory join tablosuna yeni kayıt eklenir
   * - Tüm işlemler tek transaction'da yapılır
   * 
   * @example
   * // Task'ı kategoriye ata
   * this.taskService.assignToCategory(123, 456).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   */
  assignToCategory(taskId: number, categoryId: number): Observable<string> {
    this.logger.debug('Task kategoriye atanıyor', { 
      taskId, 
      categoryId 
    }, 'TaskService');

    const body = {
      taskItemId: taskId,
      categoryId: categoryId
    };

    return this.http.post<BaseResponse<void>>(`${this.apiUrl}/assign-category`, body).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı kontrol et
        if (response.isSuccess) {
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task kategoriye başarıyla atandı';
          
          this.logger.info('Task kategoriye başarıyla atandı', { 
            taskId,
            categoryId,
            message: successMessage
          }, 'TaskService');
          
          return successMessage;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { 
          errorMessage, 
          taskId, 
          categoryId 
        }, 'TaskService');
        throw new Error(errorMessage || 'Task kategoriye atanamadı');
      }),
      catchError(error => {
        this.logger.error('Task kategoriye atama hatası', { 
          error, 
          taskId, 
          categoryId,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası veya business rule violation
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            throw new Error(errorMessage || 'Geçersiz task veya kategori ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            
            // Specific error messages
            if (errorMessage.includes('already assigned')) {
              throw new Error('Task zaten bu kategoriye atanmış.');
            }
            if (errorMessage.includes('deleted category')) {
              throw new Error('Silinmiş kategoriye task atanamaz.');
            }
            
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz task veya kategori ID\'si. ID\'ler 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Task veya Category bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task veya kategori bulunamadı', { 
              errorMessage, 
              taskId, 
              categoryId 
            }, 'TaskService');
            
            if (errorMessage.includes('Task not found')) {
              throw new Error('Task bulunamadı.');
            }
            if (errorMessage.includes('Category not found')) {
              throw new Error('Kategori bulunamadı.');
            }
            
            throw new Error(errorMessage || 'Task veya kategori bulunamadı');
          }
          throw new Error('Task veya kategori bulunamadı. Kayıt silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu işlem için yetkiniz yok');
          }
          throw new Error('Bu task\'ı kategoriye atama yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Task'ı tamamla (Complete Task)
   * 
   * @param taskId - Tamamlanacak task'ın ID'si
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: POST /api/taskitem/complete
   * Backend Command Model: CompleteTaskItemCommand { TaskItemId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result { isSuccess: true, successes: ["Task completed successfully"] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["TaskItemId must be greater than 0"] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Already Completed: 400 Bad Request + Result { errors: ["Task is already completed"] }
   * - Past Due Date: 400 Bad Request + Result { errors: ["Cannot complete a task with a past due date"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * 
   * Backend Implementation Details:
   * - Task'ın mevcut olduğu kontrol edilir
   * - Task'ın zaten tamamlanmış olmadığı kontrol edilir
   * - Geçmiş tarihli (past due date) task'lar tamamlanamaz (domain rule)
   * - Domain method Complete() çağrılır (IsCompleted = true, CompletedAt = now)
   * - Tüm işlemler tek transaction'da yapılır
   * 
   * Domain Rules (Gereksinim 11):
   * - Geçmiş tarihte olan bir görev tamamlanmış olarak işaretlenemez
   * - Bu kontrol domain model'de Complete() metodunda yapılır
   * 
   * @example
   * // Task'ı tamamla
   * this.taskService.completeTask(123).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Task tamamlandıktan sonra liste yenile
   * this.taskService.completeTask(taskId).subscribe({
   *   next: (message) => {
   *     console.log(message);
   *     this.loadTasks(); // Task listesini yenile
   *   },
   *   error: (err) => {
   *     console.error('Task tamamlanamadı:', err);
   *   }
   * });
   */
  completeTask(taskId: number): Observable<string> {
    this.logger.debug('Task tamamlanıyor', { taskId }, 'TaskService');

    const body = {
      taskItemId: taskId
    };

    return this.http.post<BaseResponse<void>>(`${this.apiUrl}/complete`, body).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı kontrol et
        if (response.isSuccess) {
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task başarıyla tamamlandı';
          
          this.logger.info('Task başarıyla tamamlandı', { 
            taskId,
            message: successMessage
          }, 'TaskService');
          
          return successMessage;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { errorMessage, taskId }, 'TaskService');
        throw new Error(errorMessage || 'Task tamamlanamadı');
      }),
      catchError(error => {
        this.logger.error('Task tamamlama hatası', { 
          error, 
          taskId,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası veya business rule violation
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            
            // Specific validation messages
            if (errorMessage.includes('TaskItemId must be greater than 0')) {
              throw new Error('Geçersiz task ID\'si.');
            }
            
            throw new Error(errorMessage || 'Geçersiz task ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            
            // Specific business rule violations
            if (errorMessage.includes('already completed')) {
              throw new Error('Bu task zaten tamamlanmış.');
            }
            if (errorMessage.includes('past due date')) {
              throw new Error('Geçmiş tarihli task tamamlanamaz.');
            }
            
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz task ID\'si. ID 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Task bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task bulunamadı', { errorMessage, taskId }, 'TaskService');
            throw new Error(errorMessage || 'Task bulunamadı');
          }
          throw new Error('Task bulunamadı. Task silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu task\'ı tamamlama yetkiniz yok');
          }
          throw new Error('Bu task\'ı tamamlama yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Tamamlanan task'ı tekrar aç (Reopen Task)
   * 
   * @param taskId - Tekrar açılacak task'ın ID'si
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: POST /api/taskitem/reopen
   * Backend Command Model: ReopenTaskItemCommand { TaskItemId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result { isSuccess: true, successes: ["Task reopened successfully"] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["TaskItemId must be greater than 0"] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Not Completed: 400 Bad Request + Result { errors: ["Task is not completed, cannot reopen"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * 
   * Backend Implementation Details:
   * - Task'ın mevcut olduğu kontrol edilir
   * - Task'ın tamamlanmış (completed) olması gerekir
   * - Domain method Reopen() çağrılır (IsCompleted = false, CompletedAt = null)
   * - Reopen işlemi idempotent olarak tasarlanmış (zaten açık task'a reopen yapılabilir)
   * - Tüm işlemler tek transaction'da yapılır
   * 
   * Domain Rules:
   * - Sadece tamamlanmış task'lar tekrar açılabilir
   * - Reopen işlemi CompletedAt tarihini temizler
   * 
   * @example
   * // Tamamlanmış task'ı tekrar aç
   * this.taskService.reopenTask(123).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Task tekrar açıldıktan sonra liste yenile
   * this.taskService.reopenTask(taskId).subscribe({
   *   next: (message) => {
   *     console.log(message); // "Task reopened successfully"
   *     this.loadTasks(); // Task listesini yenile
   *   },
   *   error: (err) => {
   *     console.error('Task tekrar açılamadı:', err);
   *   }
   * });
   */
  reopenTask(taskId: number): Observable<string> {
    this.logger.debug('Task tekrar açılıyor', { taskId }, 'TaskService');

    const body = {
      taskItemId: taskId
    };

    return this.http.post<BaseResponse<void>>(`${this.apiUrl}/reopen`, body).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı kontrol et
        if (response.isSuccess) {
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task başarıyla tekrar açıldı';
          
          this.logger.info('Task başarıyla tekrar açıldı', { 
            taskId,
            message: successMessage
          }, 'TaskService');
          
          return successMessage;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { errorMessage, taskId }, 'TaskService');
        throw new Error(errorMessage || 'Task tekrar açılamadı');
      }),
      catchError(error => {
        this.logger.error('Task tekrar açma hatası', { 
          error, 
          taskId,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası veya business rule violation
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            
            // Specific validation messages
            if (errorMessage.includes('TaskItemId must be greater than 0')) {
              throw new Error('Geçersiz task ID\'si.');
            }
            
            throw new Error(errorMessage || 'Geçersiz task ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            
            // Specific business rule violations
            if (errorMessage.includes('not completed')) {
              throw new Error('Bu task tamamlanmamış. Sadece tamamlanmış task\'lar tekrar açılabilir.');
            }
            if (errorMessage.includes('cannot reopen')) {
              throw new Error('Bu task tekrar açılamaz.');
            }
            
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz task ID\'si. ID 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Task bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task bulunamadı', { errorMessage, taskId }, 'TaskService');
            throw new Error(errorMessage || 'Task bulunamadı');
          }
          throw new Error('Task bulunamadı. Task silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu task\'ı tekrar açma yetkiniz yok');
          }
          throw new Error('Bu task\'ı tekrar açma yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Task'ı kategoriden çıkar (Remove Task from Category)
   * 
   * @param taskId - Çıkarılacak task'ın ID'si
   * @param categoryId - Task'ın çıkarılacağı kategorinin ID'si
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: DELETE /api/taskitem/remove-category
   * Backend Command Model: RemoveTaskItemFromCategoryCommand { TaskItemId: number, CategoryId: number }
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result { isSuccess: true, successes: ["Task removed from category successfully"] }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: ["TaskItemId must be greater than 0", "CategoryId must be greater than 0"] }
   * - Task Not Found: 404 Not Found + Result { errors: ["Task not found"] }
   * - Category Not Found: 404 Not Found + Result { errors: ["Category not found"] }
   * - Not Assigned: 400 Bad Request + Result { errors: ["Task is not assigned to this category"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - TaskItemId: > 0
   * - CategoryId: > 0
   * 
   * Backend Implementation Details:
   * - Task ve Category'nin var olduğu kontrol edilir
   * - Task'ın bu kategoriye atanmış olması gerekir, değilse hata döner
   * - TaskItemCategory join tablosundan soft delete yapılır
   * - Tüm işlemler tek transaction'da yapılır
   * 
   * @example
   * // Task'ı kategoriden çıkar
   * this.taskService.removeFromCategory(123, 456).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   */
  removeFromCategory(taskId: number, categoryId: number): Observable<string> {
    this.logger.debug('Task kategoriden çıkarılıyor', { 
      taskId, 
      categoryId 
    }, 'TaskService');

    const body = {
      taskItemId: taskId,
      categoryId: categoryId
    };

    return this.http.request<BaseResponse<void>>('DELETE', `${this.apiUrl}/remove-category`, { body }).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı kontrol et
        if (response.isSuccess) {
          const successMessage = response.successes && response.successes.length > 0
            ? response.successes[0]
            : 'Task kategoriden başarıyla çıkarıldı';
          
          this.logger.info('Task kategoriden başarıyla çıkarıldı', { 
            taskId,
            categoryId,
            message: successMessage
          }, 'TaskService');
          
          return successMessage;
        }
        
        // İşlem başarısız ise hata fırlat
        const errorMessage = BaseResponseHelper.getAllErrors(response);
        this.logger.error('Backend hatası', { 
          errorMessage, 
          taskId, 
          categoryId 
        }, 'TaskService');
        throw new Error(errorMessage || 'Task kategoriden çıkarılamadı');
      }),
      catchError(error => {
        this.logger.error('Task kategoriden çıkarma hatası', { 
          error, 
          taskId, 
          categoryId,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası veya business rule violation
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            throw new Error(errorMessage || 'Geçersiz task veya kategori ID\'si');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            
            // Specific error messages
            if (errorMessage.includes('not assigned')) {
              throw new Error('Task bu kategoriye atanmamış.');
            }
            
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz task veya kategori ID\'si. ID\'ler 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Task veya Category bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Task veya kategori bulunamadı', { 
              errorMessage, 
              taskId, 
              categoryId 
            }, 'TaskService');
            
            if (errorMessage.includes('Task not found')) {
              throw new Error('Task bulunamadı.');
            }
            if (errorMessage.includes('Category not found')) {
              throw new Error('Kategori bulunamadı.');
            }
            
            throw new Error(errorMessage || 'Task veya kategori bulunamadı');
          }
          throw new Error('Task veya kategori bulunamadı. Kayıt silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu işlem için yetkiniz yok');
          }
          throw new Error('Bu task\'ı kategoriden çıkarma yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Filtreleme ve sayfalama ile task'ları getir
   * 
   * @param filterParams - Filtreleme ve sayfalama parametreleri
   * @returns Observable<PagedList<TaskModel>> - Sayfalandırılmış task listesi
   * 
   * Backend Endpoint: GET /api/taskitem/tasks-by-filter?UserId={userId}&...
   * Backend Query Model: GetTaskItemsByFilterQuery
   * 
   * Backend Response:
   * - Başarılı: 200 OK + Result<PagedList<TaskItemViewModel>> { isSuccess: true, value: { pageSize, pageNumber, totalCount, totalPages, data, hasPrevious, hasNext } }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: [...] }
   * - User Not Found: 404 Not Found + Result { errors: ["User not found"] }
   * - Auth Error: 401 Unauthorized
   * 
   * Validation Rules:
   * - UserId: > 0 (zorunlu)
   * - PageSize: 1-100 arası (varsayılan: 10)
   * - PageNumber: > 0 (varsayılan: 1)
   * - StartDueDate: EndDueDate'den küçük veya eşit olmalı
   * - EndDueDate: StartDueDate'den büyük veya eşit olmalı
   * 
   * Filter Options:
   * - isCompleted: true/false/undefined (tamamlanma durumu)
   * - priority: Low(0)/Medium(1)/High(2)/undefined (öncelik seviyesi)
   * - startDueDate: Date (başlangıç tarihi, DueDate >= StartDueDate)
   * - endDueDate: Date (bitiş tarihi, DueDate <= EndDueDate)
   * - orderBy: Sıralama alanı (Title, Description, Priority, DueDate, CompletedAt, CreatedAt, UpdatedAt, DeletedAt)
   * - orderType: Ascending/Descending (varsayılan: Ascending)
   * 
   * Default Behavior:
   * - OrderBy belirtilmezse: CreatedAt Descending
   * - PageSize belirtilmezse: 10
   * - PageNumber belirtilmezse: 1
   * - OrderType belirtilmezse: Ascending
   * 
   * Backend Implementation Details:
   * - Specification pattern ile dinamik filtreleme
   * - Pagination desteği
   * - Kullanıcı varlık kontrolü
   * - Her task içinde categories dizisi (LightCategoryModel[])
   * - Soft delete kontrolü (silinmiş task'lar dönmez)
   * - Performance logging (>1000ms için warning)
   * 
   * @example
   * // Basit sayfalama - ilk 10 task
   * this.taskService.getTasksByFilter({ userId: 1008, pageNumber: 1, pageSize: 10 }).subscribe({
   *   next: (pagedList) => {
   *     console.log('Tasks:', pagedList.data);
   *     console.log('Total:', pagedList.totalCount);
   *     console.log('Pages:', pagedList.totalPages);
   *   },
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Tamamlanmamış task'ları yüksek öncelikten düşüğe sırala
   * this.taskService.getTasksByFilter({
   *   userId: this.userService.getCurrentUserId(),
   *   isCompleted: false,
   *   orderBy: OrderTaskItemByFilter.Priority,
   *   orderType: OrderType.Descending,
   *   pageSize: 20
   * }).subscribe(pagedList => {
   *   console.log(`Showing ${pagedList.data.length} of ${pagedList.totalCount} tasks`);
   *   console.log('Has more pages:', pagedList.hasNext);
   * });
   * 
   * @example
   * // Bu hafta içinde teslim edilecek yüksek öncelikli task'lar
   * const today = new Date();
   * const nextWeek = new Date();
   * nextWeek.setDate(today.getDate() + 7);
   * 
   * this.taskService.getTasksByFilter({
   *   userId: 1008,
   *   priority: Priority.High,
   *   isCompleted: false,
   *   startDueDate: today,
   *   endDueDate: nextWeek,
   *   orderBy: OrderTaskItemByFilter.DueDate,
   *   orderType: OrderType.Ascending
   * }).subscribe(pagedList => {
   *   console.log('Urgent tasks this week:', pagedList.data);
   * });
   * 
   * @example
   * // Pagination navigation
   * loadPage(pageNumber: number) {
   *   this.taskService.getTasksByFilter({
   *     userId: this.userId,
   *     pageNumber: pageNumber,
   *     pageSize: 15
   *   }).subscribe(pagedList => {
   *     this.tasks = pagedList.data;
   *     this.currentPage = pagedList.pageNumber;
   *     this.totalPages = pagedList.totalPages;
   *     this.canGoPrevious = pagedList.hasPrevious;
   *     this.canGoNext = pagedList.hasNext;
   *   });
   * }
   */
  getTasksByFilter(filterParams: TaskFilterParams): Observable<ExtendedPagedList<TaskModel>> {
    this.logger.debug('Filtrelenmiş task\'lar getiriliyor', { 
      userId: filterParams.userId,
      isCompleted: filterParams.isCompleted,
      priority: filterParams.priority,
      pageNumber: filterParams.pageNumber || 1,
      pageSize: filterParams.pageSize || 10,
      orderBy: filterParams.orderBy,
      orderType: filterParams.orderType
    }, 'TaskService');

    // HttpParams oluştur - Query string için
    let params = new HttpParams()
      .set('UserId', filterParams.userId.toString())
      .set('PageSize', (filterParams.pageSize || 10).toString())
      .set('PageNumber', (filterParams.pageNumber || 1).toString());

    // Opsiyonel parametreler - sadece tanımlıysa ekle
    if (filterParams.isCompleted !== undefined) {
      params = params.set('IsCompleted', filterParams.isCompleted.toString());
    }

    if (filterParams.priority !== undefined) {
      // Backend query string'de numeric priority bekliyor (0=Low, 1=Medium, 2=High)
      params = params.set('Priority', PriorityHelper.toNumeric(filterParams.priority).toString());
    }

    if (filterParams.startDueDate) {
      params = params.set('StartDueDate', filterParams.startDueDate.toISOString());
    }

    if (filterParams.endDueDate) {
      params = params.set('EndDueDate', filterParams.endDueDate.toISOString());
    }

    if (filterParams.orderBy) {
      // OrderTaskItemByFilter enum değerlerini CamelCase string olarak gönder
      params = params.set('OrderBy', filterParams.orderBy);
    }

    if (filterParams.orderType) {
      // OrderType enum değerlerini CamelCase string olarak gönder
      params = params.set('OrderType', filterParams.orderType);
    }

    return this.http.get<BaseResponse<PagedList<TaskModel>>>(`${this.apiUrl}/tasks-by-filter`, { params }).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'TaskService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          const pagedList = response.value;
          
          // Backend'den gelen PagedList'i ExtendedPagedList'e çevir (totalPages, hasPrevious, hasNext hesapla)
          const extendedPagedList = PagedListHelper.toExtended(pagedList);
          
          this.logger.info('Filtrelenmiş task\'lar başarıyla yüklendi', { 
            userId: filterParams.userId,
            pageNumber: extendedPagedList.pageNumber,
            pageSize: extendedPagedList.pageSize,
            totalCount: extendedPagedList.totalCount,
            totalPages: extendedPagedList.totalPages,
            dataCount: extendedPagedList.data.length,
            hasPrevious: extendedPagedList.hasPrevious,
            hasNext: extendedPagedList.hasNext,
            filters: {
              isCompleted: filterParams.isCompleted,
              priority: filterParams.priority,
              orderBy: filterParams.orderBy,
              orderType: filterParams.orderType
            }
          }, 'TaskService');
          
          return extendedPagedList;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          this.logger.error('Backend hatası', { 
            errorMessage, 
            userId: filterParams.userId 
          }, 'TaskService');
          throw new Error(errorMessage || 'Filtrelenmiş task\'lar getirilemedi');
        }
        
        // Value yoksa boş paged list dön
        this.logger.warn('Response başarılı ama value yok', { 
          response, 
          userId: filterParams.userId 
        }, 'TaskService');
        
        // Boş PagedList oluştur ve ExtendedPagedList'e çevir
        const emptyPagedList: PagedList<TaskModel> = {
          pageSize: filterParams.pageSize || 10,
          pageNumber: filterParams.pageNumber || 1,
          totalCount: 0,
          data: []
        };
        
        return PagedListHelper.toExtended(emptyPagedList);
      }),
      catchError(error => {
        this.logger.error('Filtrelenmiş task\'lar getirme hatası', { 
          error, 
          userId: filterParams.userId,
          filterParams,
          status: error.status 
        }, 'TaskService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'TaskService');
            
            // Specific validation messages
            if (errorMessage.includes('UserId must be greater than 0')) {
              throw new Error('Geçersiz kullanıcı ID\'si. UserId 0\'dan büyük olmalıdır.');
            }
            if (errorMessage.includes('PageSize must be between 1 and 100')) {
              throw new Error('Sayfa boyutu 1-100 arasında olmalıdır.');
            }
            if (errorMessage.includes('PageNumber must be greater than 0')) {
              throw new Error('Sayfa numarası 0\'dan büyük olmalıdır.');
            }
            if (errorMessage.includes('StartDueDate must be less than or equal to EndDueDate')) {
              throw new Error('Başlangıç tarihi bitiş tarihinden büyük olamaz.');
            }
            if (errorMessage.includes('EndDueDate must be greater than or equal to StartDueDate')) {
              throw new Error('Bitiş tarihi başlangıç tarihinden küçük olamaz.');
            }
            
            throw new Error(errorMessage || 'Geçersiz filtreleme parametreleri');
          }
          
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Geçersiz istek');
          }
          
          throw new Error('Geçersiz filtreleme parametreleri. Lütfen tüm alanları kontrol edin.');
        }
        
        // 404 Not Found - Kullanıcı bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Kullanıcı bulunamadı', { 
              errorMessage, 
              userId: filterParams.userId 
            }, 'TaskService');
            throw new Error(errorMessage || 'Kullanıcı bulunamadı');
          }
          throw new Error('Kullanıcı bulunamadı. Kullanıcı mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu kullanıcının task\'larını görüntüleme yetkiniz yok');
          }
          throw new Error('Bu kullanıcının task\'larını görüntüleme yetkiniz yok.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // 0 - Backend'e bağlanılamıyor
        if (error.status === 0) {
          throw new Error('Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }
}
