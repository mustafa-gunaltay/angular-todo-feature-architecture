// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
// Component: Angular component dekoratörü - Bu sınıfı bir component yapar
// OnInit: Lifecycle hook interface - Component ilk yüklendiğinde çalışacak metodu tanımlar
import { Component, OnInit } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
// CommonModule: Angular'ın temel direktifleri (ngIf, ngFor, pipes vb.)
import { CommonModule } from '@angular/common';

// ============================================================================
// NG-ZORRO (UI LIBRARY) IMPORTS
// ============================================================================
// NzTableModule: Ant Design tablo componenti
import { NzTableModule } from 'ng-zorro-antd/table';
// NzButtonModule: Ant Design buton componenti
import { NzButtonModule } from 'ng-zorro-antd/button';
// NzIconModule: Ant Design icon componenti
import { NzIconModule } from 'ng-zorro-antd/icon';
// NzAlertModule: Ant Design uyarı/hata mesajı componenti
import { NzAlertModule } from 'ng-zorro-antd/alert';
// NzTagModule: Ant Design etiket componenti (görev sayısı için)
import { NzTagModule } from 'ng-zorro-antd/tag';

// ============================================================================
// FEATURE SPECIFIC IMPORTS (Kategori Feature'ına Özgü)
// ============================================================================
// CategoryService: Backend'den kategori verilerini çeken servis
import { CategoryService } from '../../services/category.service';
// CategoryViewModel: Backend'den dönen kategori veri modeli
import { CategoryViewModel } from '../../models/category-view.model';

// ============================================================================
// SHARED/CORE COMPONENT IMPORTS
// ============================================================================
// TokenManagerComponent: JWT token yönetimi için UI componenti
import { TokenManagerComponent } from '../../../../core/auth/components/token-manager.component';

// ============================================================================
// COMPONENT DECORATOR (Component Tanımlayıcı)
// ============================================================================
// @Component dekoratörü bu sınıfı Angular component'i yapar
// Angular bu metadata'yı kullanarak component'i oluşturur ve yönetir
@Component({
  // ============================================================================
  // SELECTOR: HTML'de nasıl kullanılacağını belirtir
  // ============================================================================
  // Kullanım: <app-category-list></app-category-list>
  selector: 'app-category-list',
  
  // ============================================================================
  // STANDALONE: Bu component bağımsız mı?
  // ============================================================================
  // true: NgModule'e kayıt gerektirmez, kendi başına çalışır
  // Angular 14+ ile gelen modern yaklaşım
  standalone: true,
  
  // ============================================================================
  // IMPORTS: Bu component'in kullanacağı modüller ve diğer component'ler
  // ============================================================================
  // Standalone component'ler bağımlılıklarını kendileri import eder
  imports: [
    CommonModule,           // *ngIf, *ngFor gibi temel direktifler
    NzTableModule,          // <nz-table> componenti
    NzButtonModule,         // <button nz-button> componenti
    NzIconModule,           // Icon gösterimi için
    NzAlertModule,          // <nz-alert> hata mesajı componenti
    NzTagModule,            // <nz-tag> etiket componenti
    TokenManagerComponent   // JWT token yönetim paneli
  ],
  
  // ============================================================================
  // TEMPLATE: Component'in HTML şablonu
  // ============================================================================
  // templateUrl: Ayrı bir HTML dosyası kullan
  // Alternatif: template: `<div>...</div>` (inline HTML)
  templateUrl: './category-list.component.html',
  
  // ============================================================================
  // STYLES: Component'in CSS stilleri
  // ============================================================================
  // styleUrls: Ayrı CSS dosyası/dosyaları kullan (array olabilir)
  // Alternatif: styles: [`div { color: red; }`] (inline CSS)
  styleUrls: ['./category-list.component.css']
})
export class CategoryListComponent implements OnInit {
  categories: CategoryViewModel[] = [];
  loading: boolean = false;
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
    // "{}" Object Literal formatiyla subscribe icine bir obje 
    // tanimliyoruz
    // Bu obje icinde next ve error isimli iki fonksiyon tanimli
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
