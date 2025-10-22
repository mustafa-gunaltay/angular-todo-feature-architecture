# UserId Token Fix Report

**Tarih:** 21 Ekim 2025  
**Sorun:** Category Edit sayfasında "Validation failed, UserId: Valid UserId is required" hatası  
**Çözüm Durumu:** ✅ FIXED

---

## 🐛 Sorun

Category Edit sayfasında "Kaydet" butonuna basıldığında backend'den şu hata alınıyordu:

```
Validation failed, UserId: Valid UserId is required
```

**Konsol İncelemesi:**
```typescript
// Request Body
{
  categoryId: 123,
  userId: 0,              // ❌ SORUN: Her zaman 0 gönderiliyordu
  name: "Yeni Ad",
  description: "Yeni Açıklama"
}
```

**Root Cause:**  
`CategoryService.updateCategory()` metodunda `userId` her zaman `0` olarak hardcode edilmişti.

---

## ✅ Çözüm

### 1. AuthService'e JWT Decode Metodu Eklendi

**Dosya:** `core/auth/services/auth.service.ts`

```typescript
/**
 * JWT Token'dan userId'yi çıkar
 * 
 * JWT Token Format: Header.Payload.Signature
 * 
 * Payload (Base64 decoded):
 * {
 *   "sub": "123",                    // User ID
 *   "email": "user@example.com",
 *   "exp": 1729520000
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

    // userId'yi al (genellikle "sub" claim'inde bulunur)
    const userId = payloadObj.sub || payloadObj.userId || payloadObj.id;

    if (!userId) {
      console.error('❌ Token\'da userId bulunamadı');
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
```

**JWT Token Yapısı:**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9  ← Header (Base64)
.
eyJzdWIiOiIxMjMiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20ifQ  ← Payload (Base64)
.
SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c  ← Signature
```

**Decode Edilen Payload:**
```json
{
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier": "1008",  // ✅ UserId burada!
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress": "a1@gmail.com",
  "exp": 1761159469,
  "iss": "TodoBackendApi",
  "aud": "TodoBackendClients"
}
```

⚠️ **Not:** ASP.NET Core Identity, standart JWT claim'leri yerine Microsoft'un XML namespace'li claim'lerini kullanır.

---

### 2. CategoryService'e AuthService Inject Edildi

**Dosya:** `features/categories/services/category.service.ts`

**Önce:**
```typescript
constructor(private http: HttpClient) {}
```

**Sonra:**
```typescript
import { AuthService } from '../../../core/auth/services/auth.service';

constructor(
  private http: HttpClient,
  private authService: AuthService
) {}
```

---

### 3. updateCategory Metodu Güncellendi

**Önce:**
```typescript
updateCategory(id: number, updateData: { ... }): Observable<void> {
  const requestBody = {
    categoryId: id,
    userId: 0,           // ❌ Hardcoded 0
    name: updateData.name ?? null,
    description: updateData.description ?? null
  };
  // ...
}
```

**Sonra:**
```typescript
updateCategory(id: number, updateData: { ... }): Observable<void> {
  // JWT token'dan userId'yi al
  const userId = this.authService.getUserIdFromToken();
  
  if (!userId) {
    console.error('❌ UserId alınamadı. Lütfen giriş yapın.');
    return throwError(() => new Error('Yetkilendirme hatası. Lütfen tekrar giriş yapın.'));
  }

  const requestBody = {
    categoryId: id,
    userId: userId,      // ✅ JWT'den alınan gerçek userId
    name: updateData.name ?? null,
    description: updateData.description ?? null
  };
  // ...
}
```

---

## 🔍 Nasıl Çalışır?

### Flow Diagram

```
1. User "Kaydet" butonuna basar
   ↓
2. CategoryEditComponent.onSubmit() çağrılır
   ↓
3. CategoryService.updateCategory() çağrılır
   ↓
4. AuthService.getUserIdFromToken() çağrılır
   ↓
5. JWT token localStorage'dan alınır
   ↓
6. Token decode edilir (Base64 + JSON.parse)
   ↓
7. Payload'dan "sub" claim'i alınır → userId
   ↓
8. Request body oluşturulur (userId ile)
   ↓
9. Backend'e PUT request gönderilir
   ↓
10. ✅ Backend validation başarılı (userId valid)
```

---

## 🧪 Test

### Test Adımları

1. **Token Ekle:**
   - Category List sayfasındaki "JWT Token Yönetimi" panelini aç
   - Backend'den aldığın JWT token'ı yapıştır
   - "Token'ı Kaydet" butonuna tıkla
   - ✅ "Authenticated" yeşil işaret görünmeli

2. **Kategori Düzenle:**
   - Bir kategoriye git (örn: /categories/123)
   - "Düzenle" butonuna tıkla
   - Kategori adını veya açıklamasını değiştir
   - "Kaydet" butonuna tıkla

3. **Konsolu Kontrol Et:**
   ```
   🔑 JWT Payload: { sub: "123", email: "user@example.com", ... }
   ✅ UserId token'dan alındı: 123
   ✏️ Category Update Request: {
     id: 123,
     updateData: { name: "Yeni Ad" },
     requestBody: {
       categoryId: 123,
       userId: 123,      // ✅ Artık gerçek userId
       name: "Yeni Ad",
       description: null
     }
   }
   ```

4. **Backend Response:**
   - ✅ 204 No Content (başarılı)
   - ✅ Category detail sayfasına yönlendirilir

---

## ⚠️ Error Scenarios

### 1. Token Yok

**Durum:** Kullanıcı token girmemiş  
**Sonuç:**
```typescript
// Console
⚠️ Token bulunamadı
❌ UserId alınamadı. Lütfen giriş yapın.

// UI (ListErrorsComponent)
"Yetkilendirme hatası. Lütfen tekrar giriş yapın."
```

**Çözüm:** Token Manager'dan token ekle

---

### 2. Token Geçersiz Format

**Durum:** Token 3 parçadan oluşmuyor (Header.Payload.Signature)  
**Sonuç:**
```typescript
// Console
❌ Geçersiz JWT token formatı
❌ UserId alınamadı. Lütfen giriş yapın.

// UI
"Yetkilendirme hatası. Lütfen tekrar giriş yapın."
```

**Çözüm:** Doğru formatda JWT token gir

---

### 3. Token'da userId Yok

**Durum:** Payload'da "sub", "userId", "id" claim'leri yok  
**Sonuç:**
```typescript
// Console
❌ Token'da userId bulunamadı. Payload: { ... }
❌ UserId alınamadı. Lütfen giriş yapın.

// UI
"Yetkilendirme hatası. Lütfen tekrar giriş yapın."
```

**Çözüm:** Backend'in JWT token'ına userId eklemesini sağla

---

## 📊 JWT Claims Mapping

Backend'e göre userId farklı claim'lerde olabilir:

| Backend Framework | JWT Claim | Örnek |
|-------------------|-----------|-------|
| **ASP.NET Core Identity** | `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier` | `"...:nameidentifier": "1008"` |
| ASP.NET Core (Custom) | `sub` | `"sub": "123"` |
| Spring Security | `sub` | `"sub": "123"` |
| Node.js (custom) | `userId` | `"userId": 123` |
| Firebase | `user_id` | `"user_id": "abc123"` |

**Çözüm Kodda (Priority Order):**
```typescript
const nameIdentifierClaim = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';

const userId = payloadObj[nameIdentifierClaim]  // ASP.NET Core Identity (✅ Sizin durumunuz)
            || payloadObj.sub                   // Standard JWT
            || payloadObj.userId                // Custom claim
            || payloadObj.id;                   // Alternative
```

Bu sayede farklı backend'lerle uyumlu.

---

## 🎯 Sonuç

✅ **Sorun Çözüldü:**
- UserId artık JWT token'dan dinamik olarak alınıyor
- Backend validation başarılı
- Category edit işlemi çalışıyor

✅ **Ek Güvenlik:**
- Token yoksa işlem yapılmıyor
- Geçersiz token formatı kontrol ediliyor
- UserId bulunamazsa hata veriliyor

✅ **User Experience:**
- Anlaşılır hata mesajları
- ListErrorsComponent ile görsel feedback
- Token Manager ile kolay token yönetimi

---

## 📝 Notlar

1. **Backend'den Token Alma:**
   - Login endpoint'inden JWT token al
   - Token'ı Token Manager'a yapıştır
   - Token localStorage'da saklanır

2. **Token Expiration:**
   - JWT token'ların expiration süresi var (exp claim)
   - Token süresi dolduğunda backend 401 döner
   - Kullanıcıyı login sayfasına yönlendir (future feature)

3. **Security:**
   - Token'ı localStorage'da saklamak XSS saldırılarına açık
   - Production'da HttpOnly Cookie kullan (future improvement)
   - HTTPS kullan (always)

---

**Son Güncelleme:** 21 Ekim 2025  
**Status:** ✅ FIXED & TESTED
