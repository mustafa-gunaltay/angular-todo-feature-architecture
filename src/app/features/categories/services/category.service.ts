import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { CategoryViewModel } from '../models/category-view.model';
import { BaseResponse, BaseResponseHelper } from '../../../core/models';
import { UserService } from '../../../core/auth/services/user.service';
import { LoggerService } from '../../../core/logging';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private apiUrl = `${environment.apiUrl}/category`;

  constructor(
    private http: HttpClient,
    private userService: UserService,
    private logger: LoggerService
  ) {}

  /**
   * Tüm kategorileri getir
   * Backend'den BaseResponse<CategoryViewModel[]> formatında döner
   */
  getCategories(): Observable<CategoryViewModel[]> {
    return this.http.get<BaseResponse<CategoryViewModel[]>>(this.apiUrl).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'CategoryService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          this.logger.info('Kategoriler başarıyla yüklendi', { count: response.value.length }, 'CategoryService');
          return response.value;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          this.logger.error('Backend hatası', { errorMessage }, 'CategoryService');
          throw new Error(errorMessage || 'Kategoriler getirilemedi');
        }
        
        // Value yoksa boş array dön
        this.logger.warn('Response başarılı ama value yok', { response }, 'CategoryService');
        return [];
      }),
      catchError(error => {
        this.logger.error('HTTP hatası', { error }, 'CategoryService');
        return throwError(() => error);
      })
    );
  }

  /**
   * ID'ye göre tek kategori getir
   */
  getCategoryById(id: number): Observable<CategoryViewModel> {
    return this.http.get<BaseResponse<CategoryViewModel>>(`${this.apiUrl}/${id}`).pipe(
      map(response => {
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          return response.value;
        }
        
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          throw new Error(errorMessage || 'Kategori bulunamadı');
        }
        
        throw new Error('Kategori bulunamadı');
      }),
      catchError(error => {
        this.logger.error('Kategori getirme hatası', { error, categoryId: id }, 'CategoryService');
        return throwError(() => error);
      })
    );
  }

  /**
   * Kullanıcıya ait tüm kategorileri getir
   * 
   * @param userId - Kategorileri getirilecek kullanıcının ID'si
   * @returns Observable<CategoryViewModel[]> - Kullanıcıya ait kategoriler
   * 
   * Backend Endpoint: GET /api/category/user/{userId}
   * 
   * Backend Response:
   * - Başarılı: 200 OK + BaseResponse<CategoryViewModel[]> { isSuccess: true, value: [...] }
   * - Validation Error: 400 Bad Request + BaseResponse { hasValidationErrors: true }
   * - User Not Found: 404 Not Found + BaseResponse { errors: ["User not found"] }
   * - Auth Error: 401/403
   * 
   * @example
   * // Mevcut kullanıcının kategorilerini getir
   * const userId = this.userService.getUserIdFromToken();
   * this.categoryService.getCategoriesByUserId(userId).subscribe({
   *   next: (categories) => console.log('Kategoriler:', categories),
   *   error: (err) => console.error('Hata:', err)
   * });
   * 
   * @example
   * // Belirli bir kullanıcının kategorilerini getir
   * this.categoryService.getCategoriesByUserId(1008).subscribe(categories => {
   *   console.log(`${categories.length} kategori bulundu`);
   * });
   */
  getCategoriesByUserId(userId: number): Observable<CategoryViewModel[]> {
    this.logger.debug('Kullanıcı kategorileri getiriliyor', { userId }, 'CategoryService');

    return this.http.get<BaseResponse<CategoryViewModel[]>>(`${this.apiUrl}/user/${userId}`).pipe(
      map(response => {
        this.logger.debug('Raw Response', { response }, 'CategoryService');
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          this.logger.info('Kullanıcı kategorileri başarıyla yüklendi', { userId, count: response.value.length }, 'CategoryService');
          return response.value;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          this.logger.error('Backend hatası', { errorMessage, userId }, 'CategoryService');
          throw new Error(errorMessage || 'Kullanıcı kategorileri getirilemedi');
        }
        
        // Value yoksa boş array dön
        this.logger.warn('Response başarılı ama value yok', { response, userId }, 'CategoryService');
        return [];
      }),
      catchError(error => {
        this.logger.error('Kullanıcı kategorileri getirme hatası', { error, userId, status: error.status }, 'CategoryService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'CategoryService');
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
            this.logger.error('Kullanıcı bulunamadı', { errorMessage, userId }, 'CategoryService');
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
            throw new Error(errorMessage || 'Bu kullanıcının kategorilerini görüntüleme yetkiniz yok');
          }
          throw new Error('Bu kullanıcının kategorilerini görüntüleme yetkiniz yok.');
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
   * Kategori sil
   * 
   * @param id - Silinecek kategorinin ID'si
   * @returns Observable<void> - Başarılı ise 204 No Content döner
   * 
   * Backend Response:
   * - Başarılı: 204 No Content (body yok)
   * - Başarısız (404): BaseResponse<null> { isSuccess: false, errors: ["Category not found"] }
   * 
   * @example
   * this.categoryService.deleteCategory(10133).subscribe({
   *   next: () => console.log('Kategori silindi'),
   *   error: (err) => console.error('Silme hatası:', err)
   * });
   */
  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, {
      // 1) Angular’ın HttpClient servisi varsayılan olarak yalnızca response body’yi 
      // döndürür. HTTP status code, headers gibi meta bilgiler gelmez.
      // 2) observe: 'response' kullanarak sadece body’yi değil,
      // tüm HttpResponse objesini alıyoruz
      observe: 'response'
    }).pipe(
      map(response => {
        this.logger.debug('Delete Response', { status: response.status, categoryId: id }, 'CategoryService');
        
        // 204 No Content = Başarılı silme
        if (response.status === 204) {
          this.logger.info('Kategori başarıyla silindi (204 No Content)', { categoryId: id }, 'CategoryService');
          return; // void dönüyoruz
        }
        
        // 200 OK da olabilir (bazı backend'ler 200 döner)
        if (response.status === 200) {
          this.logger.info('Kategori başarıyla silindi (200 OK)', { categoryId: id }, 'CategoryService');
          return;
        }
        
        // Beklenmeyen durum
        this.logger.warn('Beklenmeyen status code', { status: response.status, categoryId: id }, 'CategoryService');
        return;
      }),
      catchError(error => {
        this.logger.error('Kategori silme hatası', { error, categoryId: id, status: error.status }, 'CategoryService');
        
        // 404 Not Found - Kategori bulunamadı
        if (error.status === 404) {
          // Backend BaseResponse dönüyor
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Backend hatası', { errorMessage }, 'CategoryService');
            throw new Error(errorMessage || 'Kategori bulunamadı');
          }
          throw new Error('Kategori bulunamadı');
        }
        
        // 400 Bad Request - Geçersiz ID
        if (error.status === 400) {
          throw new Error('Geçersiz kategori ID\'si');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok
        if (error.status === 403) {
          throw new Error('Bu kategoriyi silme yetkiniz yok.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }

  /**
   * Yeni kategori oluştur
   * 
   * @param createData - Kategori bilgileri (name, description)
   * @returns Observable<number> - Başarılı ise 201 Created + yeni kategori ID'si döner
   * 
   * Backend Endpoint: POST /api/category
   * Request Body: { name: string, description: string, userId: number }
   * 
   * Backend Response:
   * - Başarılı: 201 Created + Result<int> { isSuccess: true, value: categoryId, message: "Category created successfully" }
   * - Validation Error: 400 Bad Request + Result { hasValidationErrors: true, errors: {...} }
   *   - Name required: "Category name is required"
   *   - Name max length: "Category name must not exceed 100 characters"
   *   - Description required: "Category description is required"
   *   - Description max length: "Category description must not exceed 500 characters"
   *   - UserId validation: "Valid UserId is required"
   *   - XSS protection: "Category name/description contains potentially dangerous content"
   * - Duplicate Name: 409 Conflict + Result { errors: ["You already have a category with name 'X'"] }
   * - User Not Found: 400/500 + Result { errors: ["User not found"] }
   * - Unauthorized: 401 Unauthorized
   * 
   * Validation Rules:
   * - Name: Required, max 100 chars, XSS-safe HTML
   * - Description: Required, max 500 chars, XSS-safe HTML
   * - UserId: > 0 (JWT token'dan alınır)
   * 
   * @example
   * // Yeni kategori oluştur
   * this.categoryService.createCategory({
   *   name: 'Work Projects',
   *   description: 'Work-related tasks and projects'
   * }).subscribe({
   *   next: (categoryId) => console.log('Yeni kategori ID:', categoryId),
   *   error: (err) => console.error('Oluşturma hatası:', err)
   * });
   * 
   * @example
   * // Başarılı olursa detay sayfasına yönlendir
   * this.categoryService.createCategory(formData).subscribe({
   *   next: (id) => this.router.navigate(['/categories', id]),
   *   error: (err) => this.handleError(err)
   * });
   */
  createCategory(createData: { 
    name: string, 
    description: string 
  }): Observable<number> {
    // Suanki kullanicinin userId'sini al
    const userId = this.userService.getCurrentUserId();
    
    if (!userId) {
      this.logger.error('UserId alınamadı', undefined, 'CategoryService');
      return throwError(() => new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.'));
    }

    // Request body - Backend'in beklediği format (CreateCategoryCommand)
    const requestBody = {
      name: createData.name,
      description: createData.description,
      userId: userId  // JWT token'dan alınan gerçek userId
    };

    this.logger.debug('Category Create Request', { createData, requestBody }, 'CategoryService');

    return this.http.post<BaseResponse<number>>(this.apiUrl, requestBody, {
      // observe: 'response' kullanarak tam HTTP response'u alıyoruz
      // Bu sayede 201 Created status code'u ve Location header'ı alabiliriz
      observe: 'response'
    }).pipe(
      map(response => {
        this.logger.debug('Create Response', { status: response.status, location: response.headers.get('Location') }, 'CategoryService');
        
        // Response body'yi al
        const body = response.body;
        
        // 201 Created = Başarılı oluşturma
        if (response.status === 201) {
          // BaseResponse<number> kontrolü
          if (body && BaseResponseHelper.isSuccessWithValue(body)) {
            const categoryId = body.value;
            this.logger.info('Kategori başarıyla oluşturuldu (201 Created)', { categoryId }, 'CategoryService');
            
            // Başarı mesajı varsa logla
            if (body.successes && body.successes.length > 0) {
              this.logger.debug('Success Messages', { messages: body.successes }, 'CategoryService');
            }
            
            return categoryId;
          }
          
          // Body yok ama 201 dönmüş (beklenmeyen durum)
          this.logger.warn('201 Created ama response body yok', undefined, 'CategoryService');
          throw new Error('Kategori oluşturuldu ancak ID alınamadı');
        }
        
        // 200 OK da olabilir (bazı backend'ler 200 döner)
        if (response.status === 200) {
          if (body && BaseResponseHelper.isSuccessWithValue(body)) {
            const categoryId = body.value;
            this.logger.info('Kategori başarıyla oluşturuldu (200 OK)', { categoryId }, 'CategoryService');
            return categoryId;
          }
        }
        
        // Beklenmeyen durum
        this.logger.warn('Beklenmeyen status code', { status: response.status }, 'CategoryService');
        throw new Error('Kategori oluşturuldu ancak beklenmeyen yanıt alındı');
      }),
      catchError(error => {
        this.logger.error('Kategori oluşturma hatası', { error, status: error.status }, 'CategoryService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            // Validation errors'ı göster
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'CategoryService');
            throw new Error(errorMessage || 'Geçersiz veri girdiniz');
          }
          
          // User not found gibi business rule hatası
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Kategori oluşturulamadı');
          }
          
          throw new Error('Geçersiz kategori verisi');
        }
        
        // 409 Conflict - Duplicate category name
        if (error.status === 409) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            console.error('❌ Duplicate name hatası:', errorMessage);
            throw new Error(errorMessage || 'Bu isimde bir kategori zaten mevcut');
          }
          throw new Error('Bu isimde bir kategori zaten mevcut. Lütfen farklı bir isim seçin.');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Erişim izni yok (authentication validation failed)
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Kategori oluşturma yetkiniz yok');
          }
          throw new Error('Kategori oluşturma yetkiniz yok.');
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
   * Kategori güncelle (Selective Update Pattern)
   * 
   * @param id - Güncellenecek kategorinin ID'si
   * @param updateData - Güncellenecek alanlar (sadece değişen alanlar gönderilir)
   * @returns Observable<void> - Başarılı ise 204 No Content döner
   * 
   * Selective Update Pattern:
   * - Sadece değişen alanları gönderin (null = değişiklik yok)
   * - name: null ise ad değişmez, string ise güncellenir
   * - description: null ise açıklama değişmez, string ise güncellenir
   * 
   * Backend Response:
   * - Başarılı: 204 No Content (body yok)
   * - Validation Error: 400 Bad Request + BaseResponse { hasValidationErrors: true }
   * - Not Found: 404 Not Found + BaseResponse { errors: ["Category not found"] }
   * - Duplicate Name: 409 Conflict + BaseResponse { errors: ["Category name already exists"] }
   * - Unauthorized: 401 Unauthorized
   * - Forbidden: 403 Forbidden (başkasının kategorisini güncellemeye çalışma)
   * 
   * @example
   * // Sadece adı güncelle
   * this.categoryService.updateCategory(123, { name: 'Yeni Ad' }).subscribe({
   *   next: () => console.log('Kategori güncellendi'),
   *   error: (err) => console.error('Güncelleme hatası:', err)
   * });
   * 
   * @example
   * // Hem ad hem açıklamayı güncelle
   * this.categoryService.updateCategory(123, { 
   *   name: 'Yeni Ad',
   *   description: 'Yeni Açıklama' 
   * }).subscribe();
   * 
   * @example
   * // Sadece açıklamayı güncelle
   * this.categoryService.updateCategory(123, { description: 'Yeni Açıklama' }).subscribe();
   */
  updateCategory(id: number, updateData: { 
    name?: string | null, 
    description?: string | null 
  }): Observable<void> {
    // Suanki kullanicinin userId'sinii al
    const userId = this.userService.getCurrentUserId();
    
    if (!userId) {
      this.logger.error('UserId alınamadı', undefined, 'CategoryService');
      return throwError(() => new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.'));
    }

    // Request body - Backend'in beklediği format
    const requestBody = {
      categoryId: id,      // Route'dan gelecek ama body'de de göndermemiz gerekiyor
      userId: userId,      // JWT token'dan alınan gerçek userId
      name: updateData.name ?? null,          // undefined ise null yap
      description: updateData.description ?? null  // undefined ise null yap
    };

    this.logger.debug('Category Update Request', { id, updateData, requestBody }, 'CategoryService');

    return this.http.put<void>(`${this.apiUrl}/${id}`, requestBody, {
      // observe: 'response' kullanarak tam HTTP response'u alıyoruz
      observe: 'response'
    }).pipe(
      map(response => {
        this.logger.debug('Update Response', { status: response.status, categoryId: id }, 'CategoryService');
        
        // 204 No Content = Başarılı güncelleme
        if (response.status === 204) {
          this.logger.info('Kategori başarıyla güncellendi (204 No Content)', { categoryId: id }, 'CategoryService');
          return; // void dönüyoruz
        }
        
        // 200 OK da olabilir
        if (response.status === 200) {
          this.logger.info('Kategori başarıyla güncellendi (200 OK)', { categoryId: id }, 'CategoryService');
          return;
        }
        
        // Beklenmeyen durum
        this.logger.warn('Beklenmeyen status code', { status: response.status, categoryId: id }, 'CategoryService');
        return;
      }),
      catchError(error => {
        this.logger.error('Kategori güncelleme hatası', { error, categoryId: id, status: error.status }, 'CategoryService');
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            // Validation errors'ı göster
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Validation hatası', { errorMessage }, 'CategoryService');
            throw new Error(errorMessage || 'Geçersiz veri girdiniz');
          }
          
          // Genel validation hatası
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Geçersiz veri girdiniz');
          }
          
          throw new Error('Geçersiz kategori verisi');
        }
        
        // 404 Not Found - Kategori bulunamadı
        if (error.status === 404) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Kategori bulunamadı', { errorMessage }, 'CategoryService');
            throw new Error(errorMessage || 'Kategori bulunamadı');
          }
          throw new Error('Kategori bulunamadı. Kategori silinmiş veya mevcut olmayabilir.');
        }
        
        // 409 Conflict - Duplicate name
        if (error.status === 409) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            this.logger.error('Duplicate name hatası', { errorMessage }, 'CategoryService');
            throw new Error(errorMessage || 'Bu isimde bir kategori zaten mevcut');
          }
          throw new Error('Bu isimde bir kategori zaten mevcut');
        }
        
        // 401 Unauthorized - Token geçersiz
        if (error.status === 401) {
          throw new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.');
        }
        
        // 403 Forbidden - Başkasının kategorisini güncellemeye çalışma
        if (error.status === 403) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            throw new Error(errorMessage || 'Bu kategoriyi güncelleme yetkiniz yok');
          }
          throw new Error('Bu kategoriyi güncelleme yetkiniz yok. Sadece kendi kategorilerinizi güncelleyebilirsiniz.');
        }
        
        // 500+ Server Error
        if (error.status >= 500) {
          throw new Error('Sunucu hatası. Lütfen daha sonra tekrar deneyin.');
        }
        
        // Diğer hatalar
        return throwError(() => error);
      })
    );
  }
}
