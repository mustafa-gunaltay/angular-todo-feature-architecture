/**
 * Authenticated kullanıcıyı temsil eden model
 */
export interface User {
  id: number;
  email: string;
}

/**
 * Login isteği için kullanılan model
 * Backend'e email ve password gönderir
 */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Register isteği için kullanılan model
 * Yeni kullanıcı kaydı için gerekli bilgiler
 */
export interface RegisterRequest {
  email: string;
  password: string;
}

/**
 * Login/Register response'unda backend'den dönen model
 * Token ve kullanıcı bilgilerini içerir
 */
export interface AuthResponse {
  token: string;
  user: User;
}
