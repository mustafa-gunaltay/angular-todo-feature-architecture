import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';

/**
 * User Service
 * 
 * Kullanıcı bilgilerini yönetir ve JWT token'dan kullanıcı bilgilerini çıkarır.
 * 
 * Sorumluluklar:
 * - JWT token'dan userId'yi çıkarma
 * - JWT token'dan email'i çıkarma
 * - Kullanıcı bilgilerini parse etme
 * 
 * AuthService'ten ayrıldı (Separation of Concerns):
 * - AuthService: Token yönetimi (set, get, remove, isAuthenticated)
 * - UserService: Kullanıcı bilgisi yönetimi (userId, email extraction)
 */
@Injectable({
  providedIn: 'root'
})
export class UserService {
  // AuthService'i inject et (token'a erişmek için)
  private readonly authService = inject(AuthService);

  /**
   * ASP.NET Core Identity JWT Claim Constants
   */
  private readonly CLAIM_NAME_IDENTIFIER = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';
  private readonly CLAIM_EMAIL = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress';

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
        console.warn('⚠️ Token bulunamadı');
        return null;
      }

      // JWT token'ı parse et
      const payloadObj = this.parseJwtToken(token);
      
      if (!payloadObj) {
        return null;
      }

      console.log('🔑 JWT Payload:', payloadObj);

      // userId'yi al (Priority order)
      const userId = payloadObj[this.CLAIM_NAME_IDENTIFIER]  // ASP.NET Core Identity
                  || payloadObj.sub                           // Standard JWT
                  || payloadObj.userId                        // Custom claim
                  || payloadObj.id;                           // Alternative

      if (!userId) {
        console.error('❌ Token\'da userId bulunamadı. Payload:', payloadObj);
        return null;
      }

      // String ise number'a çevir
      const userIdNumber = typeof userId === 'string' ? parseInt(userId, 10) : userId;

      console.log('✅ UserId token\'dan alındı:', userIdNumber);

      return userIdNumber;
    } catch (error) {
      console.error('❌ Token decode hatası:', error);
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
      console.error('❌ Token\'dan email alınırken hata:', error);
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
        console.error('❌ Geçersiz JWT token formatı');
        return null;
      }

      // Payload kısmını al (2. kısım)
      const payload = parts[1];

      // Base64 decode
      const decodedPayload = atob(payload);
      
      // JSON parse
      return JSON.parse(decodedPayload);
    } catch (error) {
      console.error('❌ JWT token parse hatası:', error);
      return null;
    }
  }

  /**
   * Kullanıcının authenticate olup olmadığını ve userId'sinin geçerli olduğunu kontrol et
   * 
   * @returns true ise kullanıcı giriş yapmış ve geçerli userId var
   */
  isUserAuthenticated(): boolean {
    if (!this.authService.isAuthenticated()) {
      return false;
    }

    const userId = this.getUserIdFromToken();
    return userId !== null && userId > 0;
  }

  /**
   * Mevcut kullanıcının ID'sini al
   * Kullanıcı authenticate değilse null döner
   * 
   * @returns userId veya null
   */
  getCurrentUserId(): number | null {
    if (!this.authService.isAuthenticated()) {
      console.warn('⚠️ Kullanıcı authenticate değil');
      return null;
    }

    return this.getUserIdFromToken();
  }

  /**
   * Mevcut kullanıcının email'ini al
   * Kullanıcı authenticate değilse null döner
   * 
   * @returns email veya null
   */
  getCurrentUserEmail(): string | null {
    if (!this.authService.isAuthenticated()) {
      console.warn('⚠️ Kullanıcı authenticate değil');
      return null;
    }

    return this.getEmailFromToken();
  }
}
