import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { CategoryViewModel } from '../models/category-view.model';
import { BaseResponse, BaseResponseHelper } from '../../../core/models';
import { AuthService } from '../../../core/auth/services/auth.service';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private apiUrl = `${environment.apiUrl}/category`;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  /**
   * Tüm kategorileri getir
   * Backend'den BaseResponse<CategoryViewModel[]> formatında döner
   */
  getCategories(): Observable<CategoryViewModel[]> {
    return this.http.get<BaseResponse<CategoryViewModel[]>>(this.apiUrl).pipe(
      map(response => {
        console.log('🔄 CategoryService - Raw Response:', response);
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          console.log('✅ Response başarılı ve value mevcut');
          console.log('📊 Kategori sayısı:', response.value.length);
          return response.value;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          console.error('❌ Backend hatası:', errorMessage);
          throw new Error(errorMessage || 'Kategoriler getirilemedi');
        }
        
        // Value yoksa boş array dön
        console.warn('⚠️ Response başarılı ama value yok, boş array dönüyor');
        return [];
      }),
      catchError(error => {
        console.error('❌ HTTP hatası:', error);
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
        console.error('❌ Kategori getirme hatası:', error);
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
   * const userId = this.authService.getUserIdFromToken();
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
    console.log('🔄 Kullanıcı kategorileri getiriliyor, UserId:', userId);

    return this.http.get<BaseResponse<CategoryViewModel[]>>(`${this.apiUrl}/user/${userId}`).pipe(
      map(response => {
        console.log('🔄 CategoryService.getCategoriesByUserId - Raw Response:', response);
        
        // İşlem başarılı mı ve value var mı kontrol et
        if (BaseResponseHelper.isSuccessWithValue(response)) {
          console.log('✅ Response başarılı ve value mevcut');
          console.log(`📊 Kullanıcı ${userId} için ${response.value.length} kategori bulundu`);
          return response.value;
        }
        
        // İşlem başarısız ise hata fırlat
        if (!response.isSuccess) {
          const errorMessage = BaseResponseHelper.getAllErrors(response);
          console.error('❌ Backend hatası:', errorMessage);
          throw new Error(errorMessage || 'Kullanıcı kategorileri getirilemedi');
        }
        
        // Value yoksa boş array dön
        console.warn('⚠️ Response başarılı ama value yok, boş array dönüyor');
        return [];
      }),
      catchError(error => {
        console.error('❌ Kullanıcı kategorileri getirme hatası:', error);
        console.error('📄 Error response:', error.error);
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            console.error('❌ Validation hatası:', errorMessage);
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
            console.error('❌ Backend hatası:', errorMessage);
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
      // observe: 'response' kullanarak tam HTTP response'u alıyoruz
      // Bu sayede 204 status code'u kontrol edebiliriz
      observe: 'response'
    }).pipe(
      map(response => {
        console.log('🗑️ Delete Response:', response);
        console.log('📊 Status Code:', response.status);
        
        // 204 No Content = Başarılı silme
        if (response.status === 204) {
          console.log('✅ Kategori başarıyla silindi (204 No Content)');
          return; // void dönüyoruz
        }
        
        // 200 OK da olabilir (bazı backend'ler 200 döner)
        if (response.status === 200) {
          console.log('✅ Kategori başarıyla silindi (200 OK)');
          return;
        }
        
        // Beklenmeyen durum
        console.warn('⚠️ Beklenmeyen status code:', response.status);
        return;
      }),
      catchError(error => {
        console.error('❌ Kategori silme hatası:', error);
        
        // 404 Not Found - Kategori bulunamadı
        if (error.status === 404) {
          // Backend BaseResponse dönüyor
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            console.error('❌ Backend hatası:', errorMessage);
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
    // JWT token'dan userId'yi al
    const userId = this.authService.getUserIdFromToken();
    
    if (!userId) {
      console.error('❌ UserId alınamadı. Lütfen giriş yapın.');
      return throwError(() => new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.'));
    }

    // Request body - Backend'in beklediği format
    const requestBody = {
      categoryId: id,      // Route'dan gelecek ama body'de de göndermemiz gerekiyor
      userId: userId,      // JWT token'dan alınan gerçek userId
      name: updateData.name ?? null,          // undefined ise null yap
      description: updateData.description ?? null  // undefined ise null yap
    };

    console.log('✏️ Category Update Request:', {
      id,
      updateData,
      requestBody
    });

    return this.http.put<void>(`${this.apiUrl}/${id}`, requestBody, {
      // observe: 'response' kullanarak tam HTTP response'u alıyoruz
      observe: 'response'
    }).pipe(
      map(response => {
        console.log('✏️ Update Response:', response);
        console.log('📊 Status Code:', response.status);
        
        // 204 No Content = Başarılı güncelleme
        if (response.status === 204) {
          console.log('✅ Kategori başarıyla güncellendi (204 No Content)');
          return; // void dönüyoruz
        }
        
        // 200 OK da olabilir
        if (response.status === 200) {
          console.log('✅ Kategori başarıyla güncellendi (200 OK)');
          return;
        }
        
        // Beklenmeyen durum
        console.warn('⚠️ Beklenmeyen status code:', response.status);
        return;
      }),
      catchError(error => {
        console.error('❌ Kategori güncelleme hatası:', error);
        console.error('📄 Error response:', error.error);
        
        // 400 Bad Request - Validation hatası
        if (error.status === 400) {
          if (error.error && error.error.hasValidationErrors) {
            // Validation errors'ı göster
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            console.error('❌ Validation hatası:', errorMessage);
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
            console.error('❌ Backend hatası:', errorMessage);
            throw new Error(errorMessage || 'Kategori bulunamadı');
          }
          throw new Error('Kategori bulunamadı. Kategori silinmiş veya mevcut olmayabilir.');
        }
        
        // 409 Conflict - Duplicate name
        if (error.status === 409) {
          if (error.error && !error.error.isSuccess) {
            const errorMessage = BaseResponseHelper.getAllErrors(error.error);
            console.error('❌ Duplicate name hatası:', errorMessage);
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
