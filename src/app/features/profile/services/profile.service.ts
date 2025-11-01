import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { ProfileModel } from '../models/profile.model';
import { BaseResponse, BaseResponseHelper } from '../../../core/models';
import { LoggerService } from '../../../core/logging';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private apiUrl = `${environment.apiUrl}/user`;

  constructor(
    private http: HttpClient,
    private logger: LoggerService
  ) {}

  /**
   * ID'ye göre kullanıcı profilini getir
   * 
   * @param id - Getirilecek kullanıcının ID'si
   * @returns Observable<ProfileModel> - Kullanıcı profil bilgileri
   * 
   * Backend Endpoint: GET /api/user/{id}
   * 
   * Backend Response:
   * - Başarılı: 200 OK + BaseResponse<UserViewModel> { isSuccess: true, value: {...}, successes: ["User retrieved successfully"] }
   * - Validation Error: 400 Bad Request + BaseResponse { hasValidationErrors: true, validationErrors: { "UserId": ["UserId must be greater than 0"] } }
   * - User Not Found: 404 Not Found + BaseResponse { errors: ["User not found"] }
   * - Auth Error: 401 Unauthorized (JWT token gerekli)
   * 
   * Query Handler: GetUserByIdQueryHandler
   * - Performance Monitoring: >300ms ise warning loglanır
   * - Task count hesaplama dahil (kullanıcının toplam task sayısı)
   * 
   * @example
   * // Belirli bir kullanıcının profilini getir
   * this.profileService.getUserById(1008).subscribe({
   *   next: (profile) => console.log('Profil:', profile),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Mevcut kullanıcının profilini getir
   * const currentUserId = this.userService.getCurrentUserId();
   * if (currentUserId) {
   *   this.profileService.getUserById(currentUserId).subscribe(profile => {
   *     console.log(`Email: ${profile.email}, Task Count: ${profile.taskCount}`);
   *   });
   * }
   */
  getUserById(id: number): Observable<ProfileModel> {
    this.logger.debug('Kullanıcı profili getiriliyor', { userId: id }, 'ProfileService');

    return this.http.get<BaseResponse<ProfileModel>>(`${this.apiUrl}/${id}`).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'ProfileService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          this.logger.info('Kullanıcı profili başarıyla yüklendi', { 
            userId: id, 
            email: response.value.email,
            taskCount: response.value.taskCount 
          }, 'ProfileService');
          
          // Başarı mesajı varsa logla
          if (response.successes && response.successes.length > 0) {
            this.logger.debug('Success Messages', { messages: response.successes }, 'ProfileService');
          }
          
          return response.value;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          this.logger.error('Backend hatası', { errorMessage, userId: id }, 'ProfileService');
          throw new Error(errorMessage || 'Kullanıcı profili getirilemedi');
        }
        
        // Value yoksa hata fırlat
        this.logger.error('Response başarılı ama value yok', { response, userId: id }, 'ProfileService');
        throw new Error('Kullanıcı profili bulunamadı');
      }),
      catchError(error => {
        this.logger.error('Kullanıcı profili getirme hatası', { error, userId: id, status: error.status }, 'ProfileService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          // Validation errors varsa
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'ProfileService');
            throw new Error(errorMessage || 'Geçersiz kullanıcı ID\'si');
          }
          
          // Genel backend hatası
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
            this.logger.error('Kullanıcı bulunamadı', { errorMessage, userId: id }, 'ProfileService');
            throw new Error(errorMessage || 'Kullanıcı bulunamadı');
          }
          throw new Error('Kullanıcı bulunamadı. Kullanıcı mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz veya yok
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu kullanıcının profilini görüntüleme yetkiniz yok');
          }
          throw new Error('Bu kullanıcının profilini görüntüleme yetkiniz yok.');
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
   * Kullanıcı bilgilerini güncelle (Selective Update Pattern)
   * 
   * @param id - Güncellenecek kullanıcının ID'si
   * @param email - Yeni email adresi (opsiyonel - sadece güncellemek istiyorsanız gönderin)
   * @param password - Yeni şifre (opsiyonel - sadece güncellemek istiyorsanız gönderin)
   * @returns Observable<string> - Başarı mesajı
   * 
   * Backend Endpoint: PUT /api/user/{id}
   * 
   * Backend Response:
   * - Başarılı: 204 No Content (güncelleme başarılı ama dönecek body yok)
   * - Validation Error: 400 Bad Request + BaseResponse { hasValidationErrors: true, validationErrors: {...} }
   * - User Not Found: 404 Not Found + BaseResponse { errors: ["User not found"] }
   * - Duplicate Email: 409 Conflict + BaseResponse { errors: ["Email address is already in use"] }
   * - Auth Error: 401 Unauthorized (JWT token gerekli)
   * 
   * Command Handler: UpdateUserCommandHandler
   * - Selective Update Pattern: Sadece gönderilen alanlar güncellenir
   * - Email uniqueness kontrolü (mevcut kullanıcı hariç)
   * - Password hashleme (domain method ile)
   * - Performance Monitoring: >1000ms ise warning loglanır
   * - Domain validasyonları (ChangeEmail, ApplyNewPassword methods)
   * 
   * Validation Rules:
   * - UserId: 0'dan büyük olmalı
   * - Email: Geçerli email formatı, max 256 karakter (sadece gönderilirse validate edilir)
   * - Password: Min 6, max 200 karakter (sadece gönderilirse validate edilir)
   * 
   * ⚠️ ÖNEMLİ: En az bir alan (email veya password) gönderilmelidir
   * 
   * @example
   * // Sadece email güncelleme
   * this.profileService.updateUserById(1008, 'newemail@example.com').subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Sadece password güncelleme
   * this.profileService.updateUserById(1008, undefined, 'newPassword123').subscribe({
   *   next: (msg) => alert('Şifre güncellendi'),
   *   error: (err) => alert(err.message)
   * });
   * 
   * @example
   * // Hem email hem password güncelleme
   * this.profileService.updateUserById(1008, 'new@email.com', 'newPass123').subscribe({
   *   next: (msg) => {
   *     console.log(msg); // "User updated successfully"
   *     // Token'ı yenileme gerekebilir (email değiştiğinde)
   *     this.userService.refreshToken();
   *   }
   * });
   */
  updateUserById(id: number, email?: string, password?: string): Observable<string> {
    this.logger.debug('Kullanıcı güncelleme işlemi başlatılıyor', { 
      userId: id, 
      hasEmail: !!email, 
      hasPassword: !!password 
    }, 'ProfileService');

    // Request body oluştur (sadece gönderilen alanları dahil et)
    const updateRequest: any = {};
    
    if (email !== undefined && email !== null) {
      updateRequest.email = email;
    }
    
    if (password !== undefined && password !== null) {
      updateRequest.password = password;
    }

    // En az bir alan gönderilmeli kontrolü
    if (Object.keys(updateRequest).length === 0) {
      this.logger.warn('Güncelleme için hiçbir alan gönderilmedi', { userId: id }, 'ProfileService');
      return throwError(() => new Error('Güncellemek için en az bir alan (email veya password) gönderilmelidir'));
    }

    this.logger.debug('Update Request Body', { updateRequest, userId: id }, 'ProfileService');

    return this.http.put<BaseResponse<void>>(`${this.apiUrl}/${id}`, updateRequest, {
      // observe: 'response' kullanarak tam HTTP response'u alıyoruz
      // Bu sayede 204 No Content status code'u alabiliriz
      observe: 'response'
    }).pipe(
      map(response => {
        this.logger.debug('Update Response', { status: response.status, userId: id }, 'ProfileService');
        
        const body = response.body;
        
        // 204 No Content = Başarılı güncelleme (backend'den body dönmez)
        if (response.status === 204) {
          this.logger.info('Kullanıcı başarıyla güncellendi (204 No Content)', { 
            userId: id, 
            updatedFields: Object.keys(updateRequest) 
          }, 'ProfileService');
          return 'Kullanıcı bilgileri başarıyla güncellendi';
        }
        
        // 200 OK da olabilir (bazı backend'ler 200 döner)
        if (response.status === 200) {
          let successMessage = 'Kullanıcı başarıyla güncellendi';
          
          if (body && body.successes && body.successes.length > 0) {
            successMessage = body.successes.join(', ');
          }
          
          this.logger.info('Kullanıcı başarıyla güncellendi (200 OK)', { 
            userId: id, 
            message: successMessage 
          }, 'ProfileService');
          
          return successMessage;
        }
        
        // Beklenmeyen durum
        this.logger.warn('Beklenmeyen status code', { status: response.status, userId: id }, 'ProfileService');
        return 'Kullanıcı güncellendi';
      }),
      catchError(error => {
        this.logger.error('Kullanıcı güncelleme hatası', { 
          error, 
          userId: id, 
          status: error.status 
        }, 'ProfileService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          // Validation errors varsa
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage, validationErrors: error.error.validationErrors }, 'ProfileService');
            throw new Error(errorMessage || 'Geçersiz veri formatı');
          }
          
          // Genel backend hatası
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Kullanıcı güncellenemedi');
          }
          
          throw new Error('Geçersiz veri. Lütfen girdiğiniz bilgileri kontrol edin.');
        }
        
        // 404 Not Found - Kullanıcı bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Kullanıcı bulunamadı', { errorMessage, userId: id }, 'ProfileService');
            throw new Error(errorMessage || 'Kullanıcı bulunamadı');
          }
          throw new Error('Kullanıcı bulunamadı. Kullanıcı silinmiş veya mevcut olmayabilir.');
        }
        
        // 409 Conflict - Email zaten kullanımda
        if (error.status === 409) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Email çakışması', { errorMessage, userId: id, email }, 'ProfileService');
            throw new Error(errorMessage || 'Bu email adresi zaten kullanılıyor');
          }
          throw new Error('Bu email adresi zaten başka bir kullanıcı tarafından kullanılıyor.');
        }
        
        // 401 Unauthorized - Token geçersiz veya yok
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu kullanıcıyı güncelleme yetkiniz yok');
          }
          throw new Error('Bu kullanıcıyı güncelleme yetkiniz yok. Sadece kendi hesabınızı güncelleyebilirsiniz.');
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
   * Kullanıcıyı sil (Soft Delete)
   * 
   * @param id - Silinecek kullanıcının ID'si
   * @returns Observable<string> - Başarı mesajı (kaç task silindiği bilgisi ile)
   * 
   * Backend Endpoint: DELETE /api/user/{id}
   * 
   * Backend Response:
   * - Başarılı: 200 OK + BaseResponse { isSuccess: true, successes: ["User and X associated tasks deleted successfully"] }
   * - Validation Error: 400 Bad Request + BaseResponse { hasValidationErrors: true, validationErrors: { "UserId": ["UserId must be greater than 0"] } }
   * - User Not Found: 404 Not Found + BaseResponse { errors: ["User not found"] }
   * - Auth Error: 401 Unauthorized (JWT token gerekli)
   * 
   * Command Handler: DeleteUserCommandHandler
   * - User silindiğinde ilişkili tüm task'lar da soft delete edilir
   * - Bulk operation ile performance optimizasyonu
   * - Performance Monitoring: >2000ms ise warning loglanır
   * - Transaction içinde gerçekleşir (User + Tasks)
   * 
   * ⚠️ ÖNEMLİ: Bu işlem geri alınamaz (soft delete)
   * - Kullanıcı ve tüm task'ları silinir
   * - İlişkili kategoriler de silinir (CASCADE)
   * 
   * @example
   * // Kullanıcıyı sil
   * this.profileService.deleteUserById(1008).subscribe({
   *   next: (message) => console.log('Başarı:', message),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Silme onayı ile
   * if (confirm('Hesabınızı silmek istediğinizden emin misiniz?')) {
   *   this.profileService.deleteUserById(userId).subscribe({
   *     next: (msg) => {
   *       alert(msg); // "User and 5 associated tasks deleted successfully"
   *       this.router.navigate(['/login']);
   *     }
   *   });
   * }
   */
  deleteUserById(id: number): Observable<string> {
    this.logger.debug('Kullanıcı silme işlemi başlatılıyor', { userId: id }, 'ProfileService');

    return this.http.delete<BaseResponse<void>>(`${this.apiUrl}/${id}`, {
      // observe: 'response' kullanarak tam HTTP response'u alıyoruz
      // Bu sayede 200 OK status code'u ve response body'yi alabiliriz
      observe: 'response'
    }).pipe(
      map(response => {
        this.logger.debug('Delete Response', { status: response.status, userId: id }, 'ProfileService');
        
        const body = response.body;
        
        // 200 OK = Başarılı silme (task count bilgisi ile)
        if (response.status === 200) {
          // Başarı mesajını al
          let successMessage = 'Kullanıcı başarıyla silindi';
          
          if (body && body.successes && body.successes.length > 0) {
            successMessage = body.successes.join(', ');
            this.logger.info('Kullanıcı başarıyla silindi (200 OK)', { 
              userId: id, 
              message: successMessage 
            }, 'ProfileService');
          }
          
          return successMessage;
        }
        
        // 204 No Content da olabilir (bazı backend'ler 204 döner)
        if (response.status === 204) {
          this.logger.info('Kullanıcı başarıyla silindi (204 No Content)', { userId: id }, 'ProfileService');
          return 'Kullanıcı başarıyla silindi';
        }
        
        // Beklenmeyen durum
        this.logger.warn('Beklenmeyen status code', { status: response.status, userId: id }, 'ProfileService');
        return 'Kullanıcı silindi';
      }),
      catchError(error => {
        this.logger.error('Kullanıcı silme hatası', { error, userId: id, status: error.status }, 'ProfileService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          // Validation errors varsa
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'ProfileService');
            throw new Error(errorMessage || 'Geçersiz kullanıcı ID\'si');
          }
          
          // Genel backend hatası
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Kullanıcı silinemedi');
          }
          
          throw new Error('Geçersiz kullanıcı ID\'si. UserId 0\'dan büyük olmalıdır.');
        }
        
        // 404 Not Found - Kullanıcı bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Kullanıcı bulunamadı', { errorMessage, userId: id }, 'ProfileService');
            throw new Error(errorMessage || 'Kullanıcı bulunamadı');
          }
          throw new Error('Kullanıcı bulunamadı. Kullanıcı zaten silinmiş veya mevcut olmayabilir.');
        }
        
        // 401 Unauthorized - Token geçersiz veya yok
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu kullanıcıyı silme yetkiniz yok');
          }
          throw new Error('Bu kullanıcıyı silme yetkiniz yok. Sadece kendi hesabınızı silebilirsiniz.');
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
