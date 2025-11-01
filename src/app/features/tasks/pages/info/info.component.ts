// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
import { CommonModule } from '@angular/common';

// ============================================================================
// ANGULAR ROUTER IMPORTS
// ============================================================================
import { RouterLink } from '@angular/router';

// ============================================================================
// NG-ZORRO (UI LIBRARY) IMPORTS
// ============================================================================
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzDividerModule } from 'ng-zorro-antd/divider';

/**
 * Info/Landing Page Component
 * 
 * Sorumluluklar:
 * - Giriş yapmamış kullanıcılara uygulama tanıtımı yapar
 * - Uygulama özelliklerini sergiler
 * - Login/Register sayfalarına yönlendirir
 * 
 * Route: / (Ana sayfa - giriş yapmamış kullanıcılar için)
 * 
 * Özellikler:
 * - Modern ve çekici tasarım
 * - Uygulama özelliklerinin listesi
 * - CTA (Call to Action) butonları
 * - Responsive design
 */
@Component({
  selector: 'app-info',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NzCardModule,
    NzButtonModule,
    NzGridModule,
    NzIconModule,
    NzDividerModule
  ],
  templateUrl: './info.component.html',
  styleUrl: './info.component.css'
})
export class InfoComponent {
  /**
   * Uygulama özellikleri listesi
   */
  features = [
    {
      icon: '✅',
      title: 'Görev Yönetimi',
      description: 'Görevlerinizi kolayca oluşturun, düzenleyin ve takip edin.'
    },
    {
      icon: '📁',
      title: 'Kategori Desteği',
      description: 'Görevlerinizi kategorilere ayırarak daha organize olun.'
    },
    {
      icon: '🔒',
      title: 'Güvenli Veri',
      description: 'Verileriniz JWT token ile güvenli şekilde korunur.'
    },
    {
      icon: '📱',
      title: 'Responsive Tasarım',
      description: 'Her cihazda kusursuz çalışan modern arayüz.'
    },
    {
      icon: '⚡',
      title: 'Hızlı ve Kolay',
      description: 'Sezgisel arayüz ile saniyeler içinde görev oluşturun.'
    },
    {
      icon: '🎨',
      title: 'Modern UI',
      description: 'NG-Zorro ile geliştirilmiş profesyonel tasarım.'
    }
  ];

  /**
   * Kullanıcı testimonial'ları (opsiyonel - daha sonra kullanılabilir)
   */
  testimonials = [
    {
      name: 'Ahmet Y.',
      comment: 'Görevlerimi organize etmek hiç bu kadar kolay olmamıştı!',
      rating: 5
    },
    {
      name: 'Ayşe K.',
      comment: 'Basit, hızlı ve kullanışlı. Tam ihtiyacım olan şey!',
      rating: 5
    },
    {
      name: 'Mehmet S.',
      comment: 'Kategori özelliği çok işime yarıyor. Harika!',
      rating: 5
    }
  ];
}
