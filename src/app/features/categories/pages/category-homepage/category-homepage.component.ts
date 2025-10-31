// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component } from '@angular/core';

// ============================================================================
// FEATURE COMPONENT IMPORTS
// ============================================================================
// CategoryListComponent: Kategori listesi tablosu componenti
import { CategoryListComponent } from '../../components/category-list/category-list.component';

// ============================================================================
// COMPONENT DECORATOR
// ============================================================================
/**
 * CategoryHomepageComponent
 * 
 * Kategori modülünün ana sayfası (homepage/container component)
 * 
 * Sorumluluklar:
 * - CategoryListComponent'i gösterir (kategori listesi)
 * 
 * Bu component bir "container component" veya "smart component" örneğidir:
 * - Minimal logic içerir
 * - Alt component'leri bir araya getirir
 * - Layout ve kompozisyondan sorumludur
 * 
 * Avantajları:
 * - Separation of Concerns: Her component tek bir sorumluluğa odaklanır
 * - Reusability: CategoryListComponent başka yerlerde de kullanılabilir
 * - Maintainability: Değişiklikler izole edilmiştir
 * 
 * Not: TokenManagerComponent kaldırıldı - Artık gerçek login/logout mekanizması kullanılıyor
 */
@Component({
  selector: 'app-category-homepage',
  standalone: true,
  imports: [
    CategoryListComponent    // Kategori listesi tablosu
  ],
  templateUrl: './category-homepage.component.html',
  styleUrls: ['./category-homepage.component.css']
})
export class CategoryHomepageComponent {
  // ============================================================================
  // Bu component sadece presentational (görsel) bir container'dır
  // Business logic CategoryListComponent'te bulunur
  // ============================================================================
}
