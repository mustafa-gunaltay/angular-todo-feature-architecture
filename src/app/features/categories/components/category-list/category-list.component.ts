import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { CategoryService } from '../../../../core/services/category.service';
import { CategoryViewModel } from '../../../../core/models';
import { TokenManagerComponent } from '../../../../core/auth/components/token-manager.component';

@Component({
  selector: 'app-category-list',
  standalone: true,
  imports: [
    CommonModule,
    NzTableModule,
    NzButtonModule,
    NzIconModule,
    NzAlertModule,
    NzTagModule,
    TokenManagerComponent
  ],
  templateUrl: './category-list.component.html',
  styleUrls: ['./category-list.component.css']
})
export class CategoryListComponent implements OnInit {
  categories: CategoryViewModel[] = [];
  loading = false;
  error: string | null = null;

  constructor(private categoryService: CategoryService) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  /**
   * Kategorileri API'den yükle
   */
  loadCategories(): void {
    this.loading = true;
    this.error = null;
    this.categoryService.getCategories().subscribe({
      next: (data) => {
        console.log('✅ Kategoriler başarıyla yüklendi:', data);
        console.log('� Kategori sayısı:', data.length);
        
        this.categories = data;
        this.loading = false;
      },
      error: (error) => {
        console.error('❌ Kategoriler yüklenirken hata oluştu:', error);
        this.error = this.getErrorMessage(error);
        this.loading = false;
      }
    });
  }

  /**
   * HTTP hatasını kullanıcı dostu mesaja çevir
   */
  private getErrorMessage(error: any): string {
    if (error.status === 0) {
      return 'Backend\'e bağlanılamıyor. Lütfen backend\'in çalıştığından emin olun.';
    }
    if (error.status === 401) {
      return 'Yetkilendirme hatası. Token geçersiz veya süresi dolmuş olabilir.';
    }
    if (error.status === 403) {
      return 'Bu kaynağa erişim izniniz yok.';
    }
    if (error.status === 404) {
      return 'API endpoint bulunamadı.';
    }
    if (error.status >= 500) {
      return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
    }
    return error.error?.message || error.message || 'Bilinmeyen bir hata oluştu.';
  }

  /**
   * Kategori detaylarını göster (opsiyonel)
   */
  viewCategory(category: CategoryViewModel): void {
    console.log('Kategori detayı:', category);
    // İsterseniz detay sayfasına yönlendirme yapabilirsiniz
  }
}
