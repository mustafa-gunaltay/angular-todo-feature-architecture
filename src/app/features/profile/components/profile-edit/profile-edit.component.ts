import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import {
  Validators,
  FormGroup,
  FormControl,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors
} from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ListErrorsComponent } from '../../../../shared/components/list-errors/list-errors.component';
import { Errors } from '../../../../core/models/errors.model';
import { UserService } from '../../../../core/auth/services/user.service';
import { ProfileService } from '../../services/profile.service';
import { LoggerService } from '../../../../core/logging/services/logger.service';

/**
 * Profile Edit Form Interface
 * Email ve password alanlarını içerir (tümü opsiyonel - selective update)
 */
interface ProfileEditForm {
  email: FormControl<string>;
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
}

/**
 * Profile Edit Component
 * 
 * Kullanıcının email ve/veya password bilgilerini güncellemesini sağlar
 * Selective Update Pattern: Sadece doldurulan alanlar güncellenir
 * 
 * Features:
 * - Reactive Forms ile form validation
 * - Password confirmation matching
 * - Selective update (boş alanlar gönderilmez)
 * - Error handling with list-errors component
 * - Form disable during submission
 * - Automatic navigation after success
 * 
 * Validation Rules:
 * - Email: Geçerli email formatı (opsiyonel)
 * - Password: Min 6 karakter (opsiyonel)
 * - Confirm Password: Password ile eşleşmeli
 * - En az bir alan doldurulmalı
 */
@Component({
  selector: 'app-profile-edit',
  standalone: true,
  imports: [CommonModule, ListErrorsComponent, ReactiveFormsModule],
  templateUrl: './profile-edit.component.html',
  styleUrls: ['./profile-edit.component.css']
})
export default class ProfileEditComponent implements OnInit {
  errors: Errors = { errors: [], validationErrors: {} };
  isSubmitting = false;
  profileForm!: FormGroup<ProfileEditForm>;
  
  // Modern DI with inject()
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly profileService = inject(ProfileService);
  private readonly logger = inject(LoggerService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // Form'u initialize et
    this.initializeForm();
    
    this.logger.debug('ProfileEditComponent initialized', {}, 'ProfileEditComponent');
  }

  /**
   * Form'u initialize eder
   * Email ve password alanlarını oluşturur ve validation ekler
   * Tüm alanlar opsiyonel (selective update pattern)
   */
  private initializeForm(): void {
    this.profileForm = new FormGroup<ProfileEditForm>({
      email: new FormControl('', {
        validators: [Validators.email], // Email formatı (opsiyonel)
        nonNullable: true,
      }),
      password: new FormControl('', {
        validators: [Validators.minLength(6)], // Min 6 karakter (opsiyonel)
        nonNullable: true,
      }),
      confirmPassword: new FormControl('', {
        validators: [], // Sadece password ile match kontrolü
        nonNullable: true,
      }),
    }, { validators: this.passwordMatchValidator });
  }

  /**
   * Custom Validator: Password ve Confirm Password eşleşmeli
   * Sadece password girilmişse çalışır
   */
  private passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;

    // Password girilmemişse validator çalışmaz
    if (!password || password.length === 0) {
      return null;
    }

    // Password girilmiş ama confirm password girilmemişse hata
    if (password && !confirmPassword) {
      return { confirmPasswordRequired: true };
    }

    // Password ve confirm password eşleşmiyor
    if (password !== confirmPassword) {
      return { passwordMismatch: true };
    }

    return null;
  }

  /**
   * Form validation durumunu kontrol et
   * - Form geçersizse false
   * - En az bir alan doldurulmalı
   */
  get isFormValid(): boolean {
    if (!this.profileForm.valid) {
      return false;
    }

    const email = this.profileForm.value.email?.trim();
    const password = this.profileForm.value.password?.trim();

    // En az bir alan doldurulmalı
    return !!(email || password);
  }

  /**
   * Form validation hata mesajlarını al
   */
  get validationErrorMessage(): string | null {
    if (this.profileForm.hasError('passwordMismatch')) {
      return 'Şifreler eşleşmiyor';
    }
    
    if (this.profileForm.hasError('confirmPasswordRequired')) {
      return 'Şifre onayı gerekli';
    }

    const email = this.profileForm.get('email');
    if (email?.hasError('email') && email?.touched) {
      return 'Geçerli bir email adresi giriniz';
    }

    const password = this.profileForm.get('password');
    if (password?.hasError('minlength') && password?.touched) {
      return 'Şifre en az 6 karakter olmalıdır';
    }

    return null;
  }

  /**
   * Form submit işlemi
   * Sadece doldurulan alanları backend'e gönderir (selective update)
   */
  submitForm(): void {
    // Form geçersizse submit etme
    if (!this.isFormValid) {
      this.logger.warn('Form geçersiz veya hiçbir alan doldurulmamış', {}, 'ProfileEditComponent');
      this.errors = {
        errors: ['Lütfen en az bir alanı doldurun ve formu geçerli şekilde doldurun'],
        validationErrors: {}
      };
      return;
    }

    this.isSubmitting = true;
    this.errors = { errors: [], validationErrors: {} };

    // Current user ID'yi al
    const userId = this.userService.getCurrentUserId();
    
    if (!userId) {
      this.logger.error('User ID bulunamadı', {}, 'ProfileEditComponent');
      this.errors = {
        errors: ['Kullanıcı bilgisi bulunamadı. Lütfen tekrar giriş yapın.'],
        validationErrors: {}
      };
      this.isSubmitting = false;
      return;
    }

    // Sadece doldurulan alanları al (selective update)
    const email = this.profileForm.value.email?.trim() || undefined;
    const password = this.profileForm.value.password?.trim() || undefined;

    this.logger.debug('Profile update başlatılıyor', { 
      userId, 
      hasEmail: !!email, 
      hasPassword: !!password 
    }, 'ProfileEditComponent');

    // ProfileService.updateUserById çağır
    this.profileService.updateUserById(userId, email, password)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (message) => {
          this.logger.info('Profile başarıyla güncellendi', { 
            userId,
            message 
          }, 'ProfileEditComponent');
          
          // Başarı mesajı göster
          alert(message);
          
          // Email güncellendiğinde token yeniden alınmalı (token'da email claim'i var)
          // Şimdilik sadece yönlendir, ileride token refresh eklenebilir
          if (email) {
            this.logger.info('Email güncellendi, logout yapılıyor...', {}, 'ProfileEditComponent');
            alert('Email adresiniz güncellendi. Güvenlik için tekrar giriş yapmanız gerekiyor.');
            this.userService.logout(true);
          } else {
            // Sadece password güncellendiyse profile sayfasına dön
            void this.router.navigate(['/profile']);
          }
        },
        error: (err) => {
          this.logger.error('Profile update hatası', { 
            error: err,
            userId 
          }, 'ProfileEditComponent');
          
          // Error mesajını Errors formatına çevir
          this.errors = {
            errors: [err.message || 'Profil güncellenirken bir hata oluştu'],
            validationErrors: {}
          };
          
          this.isSubmitting = false;
        },
      });
  }

  /**
   * İptal butonuna basıldığında profile sayfasına dön
   */
  cancel(): void {
    void this.router.navigate(['/profile']);
  }
}
