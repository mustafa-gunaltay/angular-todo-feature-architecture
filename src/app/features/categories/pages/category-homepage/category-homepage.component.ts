// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component } from '@angular/core';

// ============================================================================
// FEATURE COMPONENT IMPORTS
// ============================================================================
// TokenManagerComponent: JWT token yönetimi için UI componenti
import { TokenManagerComponent } from '../../../../core/auth/components/token-manager.component';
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
 * - TokenManagerComponent'i gösterir (JWT token yönetimi)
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
 */
@Component({
  selector: 'app-category-homepage',
  standalone: true,
  imports: [
    TokenManagerComponent,   // JWT token yönetim paneli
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
