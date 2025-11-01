import {
  DestroyRef,
  Directive,
  inject,
  Input,
  OnInit,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { UserService } from '../services/user.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/**
 * IfAuthenticated Directive
 * 
 * Kullanıcının authentication durumuna göre template'i gösterir/gizler.
 * 
 * Kullanım Örnekleri:
 * 
 * 1. Login olmayanlar için (logged out):
 *    <ul *ifAuthenticated="false" class="nav">
 *      <li><a routerLink="/login">Sign in</a></li>
 *      <li><a routerLink="/register">Sign up</a></li>
 *    </ul>
 * 
 * 2. Login olanlar için (logged in):
 *    <ul *ifAuthenticated="true" class="nav">
 *      <li><a routerLink="/profile">Profile</a></li>
 *      <li><a (click)="logout()">Logout</a></li>
 *    </ul>
 * 
 * Çalışma Mantığı:
 * - UserService.isAuthenticated Observable'ını dinler
 * - Input değeri (true/false) ile authentication durumu karşılaştırılır
 * - Koşul sağlanıyorsa template render edilir
 * - Koşul sağlanmıyorsa template temizlenir
 * 
 * Pattern: Structural Directive
 * - Template manipulation
 * - Reactive state management
 * - Memory leak prevention (takeUntilDestroyed)
 */
@Directive({
  selector: '[ifAuthenticated]',
  standalone: true,
})
export class IfAuthenticatedDirective implements OnInit {
  private destroyRef = inject(DestroyRef);
  private templateRef = inject(TemplateRef<any>);
  private userService = inject(UserService);
  private viewContainer = inject(ViewContainerRef);

  /**
   * Directive input değeri
   * - true: Sadece login olan kullanıcılar için göster
   * - false: Sadece login olmayan kullanıcılar için göster
   */
  private condition: boolean = false;

  /**
   * Template şu anda render edilmiş mi?
   * Gereksiz DOM manipülasyonlarını önler
   */
  private hasView = false;

  ngOnInit(): void {
    // UserService'deki isAuthenticated Observable'ını dinle
    this.userService.isAuthenticated
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isAuthenticated: boolean) => {
        // Koşulları kontrol et
        const authRequired = isAuthenticated && this.condition;
        const unauthRequired = !isAuthenticated && !this.condition;

        // Koşul sağlanıyor VE template henüz render edilmemiş
        if ((authRequired || unauthRequired) && !this.hasView) {
          this.viewContainer.createEmbeddedView(this.templateRef);
          this.hasView = true;
        } 
        // Koşul sağlanmıyor VE template render edilmiş
        else if (!(authRequired || unauthRequired) && this.hasView) {
          this.viewContainer.clear();
          this.hasView = false;
        }
      });
  }

  /**
   * Input setter
   * Template'e *ifAuthenticated="true/false" şeklinde bind edilir
   */
  @Input() set ifAuthenticated(condition: boolean) {
    this.condition = condition;
  }
}
