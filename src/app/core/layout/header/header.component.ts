// ============================================================================
// ANGULAR CORE IMPORTS
// ============================================================================
import { Component, inject } from '@angular/core';

// ============================================================================
// ANGULAR COMMON IMPORTS
// ============================================================================
import { AsyncPipe } from '@angular/common';

// ============================================================================
// ANGULAR ROUTER IMPORTS
// ============================================================================
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

// ============================================================================
// CORE SERVICES & DIRECTIVES
// ============================================================================
import { UserService } from '../../auth/services/user.service';
import { IfAuthenticatedDirective } from '../../auth/directives/if-authenticated.directive';

/**
 * Header Component
 * 
 * Uygulama üst navigation bar'ını yönetir.
 * Kullanıcının authentication durumuna göre farklı menü gösterir.
 * 
 * Logged In Kullanıcılar İçin:
 * - ToDo App (logo)
 * - Home
 * - New Todo
 * - Sign Out
 * - User Email (Profile linki)
 * 
 * Logged Out Kullanıcılar İçin:
 * - ToDo App (logo)
 * - Home
 * - Sign In
 * - Sign Up
 * 
 * Pattern: Smart Component
 * - UserService ile authentication state'ini dinler
 * - Router ile navigation yapar
 * - IfAuthenticatedDirective ile conditional rendering
 */
@Component({
  selector: 'app-layout-header',
  standalone: true,
  imports: [
    AsyncPipe,
    RouterLink,
    RouterLinkActive,
    IfAuthenticatedDirective
  ],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent {
  /**
   * Current user observable
   * Template'te email göstermek için kullanılır
   */
  currentUser$ = inject(UserService).currentUser;

  /**
   * Services
   */
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);

  /**
   * Sign Out butonuna tıklandığında
   * Kullanıcı oturumunu kapatır ve info sayfasına yönlendirir
   */
  onSignOut(): void {
    // logout(navigateToLogin = false) - Info sayfasına manuel yönlendireceğiz
    this.userService.logout(false);
    
    // Info sayfasına yönlendir
    this.router.navigate(['/info']);
  }
}