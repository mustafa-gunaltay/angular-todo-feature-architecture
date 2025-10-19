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
}
