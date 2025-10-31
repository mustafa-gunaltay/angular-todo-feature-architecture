/**
 * Register isteği için kullanılan model
 * Yeni kullanıcı kaydı için gerekli bilgiler
 * 
 * Backend Request Format:
 * POST /api/User
 * Body: { "email": "user@example.com", "password": "123456" }
 */
export interface RegisterRequest {
  email: string;
  password: string;
}
