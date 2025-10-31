/**
 * Login isteği için kullanılan model
 * Backend'e email ve password gönderir
 * 
 * Backend Request Format:
 * POST /api/Authentication/login
 * Body: { "email": "user@example.com", "password": "123456" }
 */
export interface LoginRequest {
  email: string;
  password: string;
}
