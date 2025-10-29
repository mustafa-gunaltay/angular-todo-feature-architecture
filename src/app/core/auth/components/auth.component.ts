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
  authForm: FormGroup<AuthForm>;
  destroyRef = inject(DestroyRef);

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly userService: UserService,
  ) {
    // Form'u oluştur (email ve password)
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

  ngOnInit(): void {
    // Route'dan auth type'ı al (login veya register)
    this.authType = this.route.snapshot.url.at(-1)!.path;
    this.title = this.authType === 'login' ? 'Sign in' : 'Sign up';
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
        console.log('Authentication başarılı:', user);
        // Ana sayfaya yönlendir
        void this.router.navigate(['/']);
      },
      error: (err) => {
        console.error('Authentication hatası:', err);
        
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
