import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly TOKEN_KEY = 'jwt_token';

  /**
   * Token'ı localStorage'a kaydet
   */
  setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  /**
   * Token'ı localStorage'dan al
   */
  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * Token'ı localStorage'dan sil
   */
  removeToken(): void {
    localStorage.removeItem(this.TOKEN_KEY);
  }

  /**
   * Kullanıcının authenticate olup olmadığını kontrol et
   */
  isAuthenticated(): boolean {
    const token = this.getToken();
    return token !== null && token.length > 0;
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
   *   "sub": "123",                    // User ID (string olarak)
   *   "email": "user@example.com",
   *   "exp": 1729520000,
   *   ...
   * }
   */
  getUserIdFromToken(): number | null {
    try {
      const token = this.getToken();
      
      if (!token) {
        console.warn('⚠️ Token bulunamadı');
        return null;
      }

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
      const payloadObj = JSON.parse(decodedPayload);

      console.log('🔑 JWT Payload:', payloadObj);

      // userId'yi al
      // ASP.NET Core Identity kullanıyor: XML namespace'li claim'ler
      // "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier" → userId
      // "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress" → email
      
      const nameIdentifierClaim = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';
      
      const userId = payloadObj[nameIdentifierClaim]  // ASP.NET Core Identity
                  || payloadObj.sub                   // Standard JWT
                  || payloadObj.userId                // Custom claim
                  || payloadObj.id;                   // Alternative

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
      const token = this.getToken();
      
      if (!token) {
        return null;
      }

      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }

      const payload = parts[1];
      const decodedPayload = atob(payload);
      const payloadObj = JSON.parse(decodedPayload);

      // Email claim'i
      const emailClaim = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress';
      
      const email = payloadObj[emailClaim]  // ASP.NET Core Identity
                 || payloadObj.email        // Standard JWT
                 || payloadObj.emailAddress;

      return email || null;
    } catch (error) {
      console.error('❌ Token\'dan email alınırken hata:', error);
      return null;
    }
  }

  /**
   * Logout - token'ı temizle
   */
  logout(): void {
    this.removeToken();
  }
}
