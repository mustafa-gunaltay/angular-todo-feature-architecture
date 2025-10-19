import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../auth/services/auth.service';

/**
 * HTTP isteklerine JWT token ekleyen interceptor
 * Her istek otomatik olarak Authorization header'ı alır
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getToken();

  console.log('🔐 Auth Interceptor:', {
    url: req.url,
    hasToken: !!token,
    method: req.method
  });

  // Token varsa, isteği klonlayıp Authorization header'ı ekle
  if (token) {
    const clonedRequest = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    console.log('✅ Token eklendi:', clonedRequest.headers.get('Authorization')?.substring(0, 30) + '...');
    return next(clonedRequest);
  }

  console.log('⚠️ Token bulunamadı, istek token olmadan gönderiliyor');
  // Token yoksa, orijinal isteği gönder
  return next(req);
};
