import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../auth/services/auth.service';
import { LoggerService } from '../logging';

/**
 * HTTP isteklerine JWT token ekleyen interceptor
 * Her istek otomatik olarak Authorization header'ı alır
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const logger = inject(LoggerService);
  const token = authService.getToken();

  logger.debug('Auth Interceptor - İstek yakalandı', {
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
    
    // JWT token sadece localhost'ta loglanır (güvenlik)
    const tokenPreview = clonedRequest.headers.get('Authorization')?.substring(0, 30) + '...';
    logger.debug('Token eklendi', { tokenPreview });
    
    return next(clonedRequest);
  }

  logger.warn('Token bulunamadı - İstek token olmadan gönderiliyor', { url: req.url });
  // Token yoksa, orijinal isteği gönder
  return next(req);
};
