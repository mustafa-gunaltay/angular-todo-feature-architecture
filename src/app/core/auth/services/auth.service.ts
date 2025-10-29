import { Injectable } from '@angular/core';

/**
 * Auth Service
 * 
 * JWT Token yönetiminden sorumlu servis
 * 
 * Sorumluluklar:
 * - Token'ı localStorage'a kaydetme
 * - Token'ı localStorage'dan okuma
 * - Token'ı localStorage'dan silme
 * - Token varlık kontrolü
 * 
 * Not: Login, Register, Logout işlemleri UserService'te yapılır
 */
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
}
