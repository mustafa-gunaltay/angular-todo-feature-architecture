import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import {
  Validators,
  FormGroup,
  FormControl,
  ReactiveFormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ListErrorsComponent } from '../../../shared/components/list-errors/list-errors.component';
import { Errors } from '../../models/errors.model';
import { UserService } from '../services/user.service';
import { LoggerService } from '../../logging/services/logger.service';

/**
 * Auth Form Interface
 * Login ve Register için kullanılan form yapısı
 */
interface AuthForm {
  email: FormControl<string>;
  password: FormControl<string>;
}

/**
 * Auth Component
 * 
 * Login ve Register işlemlerini tek bir component'te yönetir
 * Route'a göre (login/register) dinamik olarak form ve title değişir
 * 
 * Features:
 * - Reactive Forms ile form validation
 * - Route-based authentication type detection
 * - Error handling with list-errors component
 * - Form disable during submission
 * - Automatic navigation after success
 */
@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [CommonModule, RouterLink, ListErrorsComponent, ReactiveFormsModule],
  templateUrl: './auth.component.html',
  styleUrls: ['./auth.component.css']
})
export default class AuthComponent implements OnInit {
  authType = '';
  title = '';
  errors: Errors = { errors: [], validationErrors: {} };
  isSubmitting = false;
  authForm!: FormGroup<AuthForm>;
  
  // Modern DI with inject()
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly logger = inject(LoggerService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // Form'u initialize et
    this.initializeForm();
    
    // Route'dan auth type'ı al (login veya register)
    this.authType = this.route.snapshot.url.at(-1)!.path;
    this.title = this.authType === 'login' ? 'Sign in' : 'Sign up';
    
    this.logger.debug('AuthComponent initialized', { authType: this.authType, title: this.title }, 'AuthComponent');
  }

  /**
   * Form'u initialize eder
   * Email ve password alanlarını oluşturur ve validation ekler
   */
  private initializeForm(): void {
    this.authForm = new FormGroup<AuthForm>({
      email: new FormControl('', {
        validators: [Validators.required, Validators.email],
        nonNullable: true,
      }),
      password: new FormControl('', {
        validators: [Validators.required, Validators.minLength(6)],
        nonNullable: true,
      }),
    });
  }

  /**
   * Form submit işlemi
   * Login veya Register işlemini başlatır
   */
  submitForm(): void {
    this.isSubmitting = true;
    this.errors = { errors: [], validationErrors: {} };

    const credentials = {
      email: this.authForm.value.email!,
      password: this.authForm.value.password!,
    };

    // Auth type'a göre login veya register çağır
    const observable =
      this.authType === 'login'
        ? this.userService.login(credentials)
        : this.userService.register(credentials);

    observable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        this.logger.info('Authentication başarılı', { 
          authType: this.authType,
          userId: user.id,
          email: user.email 
        }, 'AuthComponent');
        
        // Login başarılı - Categories home sayfasına yönlendir
        void this.router.navigate(['/categories']);
      },
      error: (err) => {
        this.logger.error('Authentication hatası', { 
          authType: this.authType,
          error: err,
          email: credentials.email 
        }, 'AuthComponent');
        
        // Error mesajını Errors formatına çevir
        this.errors = {
          errors: [err.message || 'An error occurred'],
          validationErrors: {}
        };
        
        this.isSubmitting = false;
      },
    });
  }
}
