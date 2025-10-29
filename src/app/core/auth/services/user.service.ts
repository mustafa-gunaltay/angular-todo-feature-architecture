import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { map, distinctUntilChanged, tap, catchError, switchMap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { LoggerService } from '../../logging';
import { User, LoginRequest, RegisterRequest, AuthResponse } from '../models/user.model';
import { BaseResponse } from '../../models/base-response.model';
import { environment } from '../../../../environments/environment';

/**
 * User Service
 * 
 * Kullanıcı bilgilerini yönetir ve JWT token'dan kullanıcı bilgilerini çıkarır.
 * BehaviorSubject ile reactive user state management sağlar.
 * 
 * Sorumluluklar:
 * - JWT token'dan userId'yi çıkarma
 * - JWT token'dan email'i çıkarma
 * - Kullanıcı bilgilerini parse etme
 * - Current user state'ini yönetme (BehaviorSubject)
 * - Authentication durumunu observable olarak sunma
 * 
 * AuthService'ten ayrıldı (Separation of Concerns):
 * - AuthService: Token yönetimi (set, get, remove, isAuthenticated)
 * - UserService: Kullanıcı bilgisi yönetimi (userId, email extraction, user state)
 */
@Injectable({
  providedIn: 'root'
})
export class UserService {
  // Services
  private readonly authService = inject(AuthService);
  private readonly logger = inject(LoggerService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  
  private readonly API_URL = environment.apiUrl;

  /**
   * Private BehaviorSubject - Sadece bu servis içinde kullanılır
   * User state'ini tutar ve değişiklikleri yayınlar
   */
  private currentUserSubject = new BehaviorSubject<User | null>(null);

  /**
   * Public Observable - Component'ler bunu subscribe eder
   * distinctUntilChanged ile aynı user nesnesi için tekrar emit edilmez
   */
  public currentUser: Observable<User | null> = this.currentUserSubject
    .asObservable()
    .pipe(distinctUntilChanged());

  /**
   * Authentication durumunu Observable olarak döndürür
   * Component'lerde *ngIf="isAuthenticated | async" şeklinde kullanılabilir
   */
  public isAuthenticated: Observable<boolean> = this.currentUser.pipe(
    map((user) => !!user)
  );

  /**
   * ASP.NET Core Identity JWT Claim Constants
   */
  private readonly CLAIM_NAME_IDENTIFIER = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';
  private readonly CLAIM_EMAIL = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress';

  /**
   * Constructor - Uygulama başladığında token varsa user'ı yükle
   */
  constructor() {
    this.loadUserFromToken();
  }

  /**
   * Token'dan user bilgilerini yükle ve BehaviorSubject'e set et
   * Uygulama başlangıcında ve login sonrası çağrılır
   */
  private loadUserFromToken(): void {
    const userId = this.getUserIdFromToken();
    const email = this.getEmailFromToken();

    if (userId && email) {
      const user: User = { id: userId, email };
      this.currentUserSubject.next(user);
      this.logger.info('User token\'dan yüklendi', { userId, email });
    } else {
      this.currentUserSubject.next(null);
    }
  }

  /**
   * User state'ini set et (login sonrası kullanılır)
   * @param user - Set edilecek user bilgisi
   */
  setCurrentUser(user: User): void {
    this.currentUserSubject.next(user);
    this.logger.info('Current user set edildi', { userId: user.id, email: user.email });
  }

  /**
   * User state'ini temizle (logout sonrası kullanılır)
   */
  purgeUser(): void {
    this.currentUserSubject.next(null);
    this.logger.info('User state temizlendi');
  }

  /**
   * Current user'ın değerini döndür (snapshot)
   * Observable subscribe etmeden mevcut değeri almak için
   */
  getCurrentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  /**
   * Login işlemi
   * Backend'e credentials gönderir, token alır ve user bilgilerini parse eder
   * Token'ı kaydeder ve user state'ini günceller
   * 
   * Backend Request Format:
   * POST /api/Authentication/login
   * Body: { "email": "user@example.com", "password": "123456" }
   * 
   * Backend Response Format:
   * {
   *   "isSuccess": true,
   *   "value": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",  // JWT Token
   *   "errors": [],
   *   "validationErrors": {},
   *   "successes": ["Login successful"],
   *   "hasValue": true,
   *   "hasErrors": false,
   *   "hasValidationErrors": false
   * }
   * 
   * @param credentials - Email ve password
   * @returns Observable<User> - Parse edilmiş kullanıcı bilgisi
   */
  login(credentials: LoginRequest): Observable<User> {
    // Backend LoginCommand formatına uygun olarak gönder
    const loginCommand = {
      email: credentials.email,
      password: credentials.password
    };

    return this.http
      .post<BaseResponse<string>>(`${this.API_URL}/Authentication/login`, loginCommand)
      .pipe(
        tap((response) => {
          this.logger.debug('Login response alındı', { 
            isSuccess: response.isSuccess,
            hasValue: response.hasValue,
            hasErrors: response.hasErrors
          });
        }),
        map((response) => {
          // Response validation
          if (!response.isSuccess) {
            const errorMessage = this.getErrorMessage(response);
            throw new Error(errorMessage);
          }

          if (!response.hasValue || !response.value) {
            throw new Error('Token alınamadı');
          }

          // JWT Token'ı al
          const token = response.value;
          
          // 1. Token'ı kaydet
          this.authService.setToken(token);
          
          // 2. Token'dan user bilgilerini parse et
          const userId = this.getUserIdFromToken();
          const email = this.getEmailFromToken();
          
          if (!userId || !email) {
            throw new Error('Token\'dan user bilgileri alınamadı');
          }
          
          const user: User = { id: userId, email };
          
          // 3. User state'ini set et
          this.setCurrentUser(user);
          
          this.logger.info('Login başarılı', { 
            userId,
            email,
            successMessage: response.successes?.[0]
          });
          
          return user;
        }),
        catchError((error) => {
          this.logger.error('Login hatası', { error });
          
          // HTTP error response ise (401, 400, vb.)
          if (error.error && typeof error.error === 'object') {
            const backendError = error.error as BaseResponse<any>;
            const errorMessage = this.getErrorMessage(backendError);
            return throwError(() => new Error(errorMessage));
          }
          
          // Diğer hatalar
          return throwError(() => error);
        })
      );
  }

  /**
   * BaseResponse'dan hata mesajını çıkar
   * Validasyon hataları veya genel hataları birleştirir
   */
  private getErrorMessage(response: BaseResponse<any>): string {
    const errors: string[] = [];

    // Validasyon hataları
    if (response.hasValidationErrors && response.validationErrors) {
      Object.entries(response.validationErrors).forEach(([field, messages]) => {
        errors.push(...messages);
      });
    }

    // Genel hatalar
    if (response.hasErrors && response.errors?.length > 0) {
      errors.push(...response.errors);
    }

    return errors.length > 0 ? errors.join(', ') : 'Bir hata oluştu';
  }

  /**
   * Register işlemi
   * Yeni kullanıcı kaydı oluşturur ve otomatik login yapar
   * 
   * Backend Request Format:
   * POST /api/User
   * Body: { "email": "user@example.com", "password": "123456" }
   * 
   * Backend Response Format:
   * {
   *   "isSuccess": true,
   *   "value": 1008,  // Created User ID
   *   "errors": [],
   *   "validationErrors": {},
   *   "successes": ["User created successfully"],
   *   "hasValue": true,
   *   "hasErrors": false,
   *   "hasValidationErrors": false
   * }
   * 
   * NOT: Backend register endpoint'i token dönmüyor
   * Bu yüzden kayıt başarılıysa otomatik login yapılır
   * 
   * @param credentials - Email ve password
   * @returns Observable<User> - Kayıt sonrası login yapılmış kullanıcı bilgisi
   */
  register(credentials: RegisterRequest): Observable<User> {
    // Backend CreateUserCommand formatına uygun olarak gönder
    const createUserCommand = {
      email: credentials.email,
      password: credentials.password
    };

    return this.http
      .post<BaseResponse<number>>(`${this.API_URL}/User`, createUserCommand)
      .pipe(
        tap((response) => {
          this.logger.debug('Register response alındı', { 
            isSuccess: response.isSuccess,
            hasValue: response.hasValue,
            userId: response.value
          });
        }),
        map((response) => {
          // Response validation
          if (!response.isSuccess) {
            const errorMessage = this.getErrorMessage(response);
            throw new Error(errorMessage);
          }

          if (!response.hasValue || !response.value) {
            throw new Error('User ID alınamadı');
          }

          this.logger.info('Register başarılı, otomatik login yapılıyor...', { 
            userId: response.value,
            email: credentials.email,
            successMessage: response.successes?.[0]
          });

          return credentials; // Login için credentials'ı döndür
        }),
        // Kayıt başarılıysa otomatik login yap
        switchMap((loginCredentials) => {
          this.logger.debug('Otomatik login başlatıldı', { email: loginCredentials.email });
          return this.login(loginCredentials);
        }),
        catchError((error) => {
          this.logger.error('Register hatası', { error });
          
          // HTTP error response ise (409 Conflict, 400 Bad Request, vb.)
          if (error.error && typeof error.error === 'object') {
            const backendError = error.error as BaseResponse<any>;
            const errorMessage = this.getErrorMessage(backendError);
            return throwError(() => new Error(errorMessage));
          }
          
          // Diğer hatalar
          return throwError(() => error);
        })
      );
  }

  /**
   * Logout işlemi
   * Token'ı temizler, user state'ini sıfırlar ve login sayfasına yönlendirir
   * 
   * @param navigateToLogin - Login sayfasına yönlendirilsin mi? (default: true)
   */
  logout(navigateToLogin: boolean = true): void {
    // 1. Token'ı temizle
    this.authService.removeToken();
    
    // 2. User state'ini temizle
    this.purgeUser();
    
    this.logger.info('Logout yapıldı');
    
    // 3. Login sayfasına yönlendir
    if (navigateToLogin) {
      this.router.navigate(['/login']);
    }
  }

  /**
   * JWT Token'dan userId'yi çıkar
   * 
   * @returns userId (number) veya null
   * 
   * JWT Token Format:
   * Header.Payload.Signature
   * 
   * Payload (Base64 decoded):
   * {
   *   "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier": "1008",
   *   "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress": "a1@gmail.com",
   *   "exp": 1761159469,
   *   "iss": "TodoBackendApi",
   *   "aud": "TodoBackendClients"
   * }
   */
  getUserIdFromToken(): number | null {
    try {
      const token = this.authService.getToken();
      
      if (!token) {
        this.logger.warn('Token bulunamadı - getUserIdFromToken');
        return null;
      }

      // JWT token'ı parse et
      const payloadObj = this.parseJwtToken(token);
      
      if (!payloadObj) {
        return null;
      }

      this.logger.debug('JWT Payload parse edildi', { payload: payloadObj });

      // userId'yi al (Priority order)
      const userId = payloadObj[this.CLAIM_NAME_IDENTIFIER]  // ASP.NET Core Identity
                  || payloadObj.sub                           // Standard JWT
                  || payloadObj.userId                        // Custom claim
                  || payloadObj.id;                           // Alternative

      if (!userId) {
        this.logger.error('Token\'da userId bulunamadı', { payload: payloadObj });
        return null;
      }

      // String ise number'a çevir
      const userIdNumber = typeof userId === 'string' ? parseInt(userId, 10) : userId;

      this.logger.info('UserId token\'dan alındı', { userId: userIdNumber });

      return userIdNumber;
    } catch (error) {
      this.logger.error('Token decode hatası', { error });
      return null;
    }
  }

  /**
   * JWT Token'dan email'i çıkar
   * 
   * @returns email (string) veya null
   */
  getEmailFromToken(): string | null {
    try {
      const token = this.authService.getToken();
      
      if (!token) {
        return null;
      }

      // JWT token'ı parse et
      const payloadObj = this.parseJwtToken(token);
      
      if (!payloadObj) {
        return null;
      }

      // Email claim'i (Priority order)
      const email = payloadObj[this.CLAIM_EMAIL]  // ASP.NET Core Identity
                 || payloadObj.email              // Standard JWT
                 || payloadObj.emailAddress;      // Alternative

      return email || null;
    } catch (error) {
      this.logger.error('Token\'dan email alınırken hata', { error });
      return null;
    }
  }

  /**
   * JWT Token'ı parse et ve payload'ı döndür
   * 
   * @param token - JWT token string
   * @returns Parsed payload object veya null
   * 
   * @private
   */
  private parseJwtToken(token: string): any | null {
    try {
      // JWT format: Header.Payload.Signature
      const parts = token.split('.');
      
      if (parts.length !== 3) {
        this.logger.error('Geçersiz JWT token formatı', { partsLength: parts.length });
        return null;
      }

      // Payload kısmını al (2. kısım)
      const payload = parts[1];

      // Base64 decode
      const decodedPayload = atob(payload);
      
      // JSON parse
      return JSON.parse(decodedPayload);
    } catch (error) {
      this.logger.error('JWT token parse hatası', { error });
      return null;
    }
  }

  /**
   * Kullanıcının authenticate olup olmadığını ve userId'sinin geçerli olduğunu kontrol et
   * 
   * @returns true ise kullanıcı giriş yapmış ve geçerli userId var
   */
  isUserAuthenticated(): boolean {
    const user = this.currentUserSubject.value;
    return user !== null && user.id > 0;
  }

  /**
   * Mevcut kullanıcının ID'sini al
   * Kullanıcı authenticate değilse null döner
   * 
   * @returns userId veya null
   */
  getCurrentUserId(): number | null {
    const user = this.currentUserSubject.value;
    return user?.id ?? null;
  }

  /**
   * Mevcut kullanıcının email'ini al
   * Kullanıcı authenticate değilse null döner
   * 
   * @returns email veya null
   */
  getCurrentUserEmail(): string | null {
    const user = this.currentUserSubject.value;
    return user?.email ?? null;
  }
}
