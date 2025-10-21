import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { CategoryViewModel } from '../models/category-view.model';
import { BaseResponse, BaseResponseHelper } from '../../../core/models';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private apiUrl = `${environment.apiUrl}/category`;

  constructor(private http: HttpClient) {}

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
}
