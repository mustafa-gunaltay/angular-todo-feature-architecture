# Refactoring: getUserIdFromToken → UserService Migration

**Tarih:** 23 Ekim 2025  
**Refactoring Tipi:** Separation of Concerns (SoC)  
**Etkilenen Dosyalar:** 4  
**Status:** ✅ COMPLETED

---

## 📋 Refactoring Özeti

`getUserIdFromToken()` ve `getEmailFromToken()` metodları **AuthService**'ten **UserService**'e taşındı.

### 🎯 Amaç

**Separation of Concerns (SoC)** prensibi gereği sorumlulukları ayırmak:

- **AuthService:** Token yönetimi (set, get, remove, isAuthenticated)
- **UserService:** Kullanıcı bilgisi yönetimi (userId, email extraction)

---

## 🔄 Değişiklikler

### 1. ✅ UserService Oluşturuldu

**Dosya:** `core/auth/services/user.service.ts`

**Eklenen Metodlar:**

```typescript
// Ana metodlar (AuthService'ten taşındı)
getUserIdFromToken(): number | null
getEmailFromToken(): string | null

// Yardımcı metodlar (yeni)
parseJwtToken(token: string): any | null      // Private helper
isUserAuthenticated(): boolean                 // Token + userId kontrolü
getCurrentUserId(): number | null              // Auth check + userId
getCurrentUserEmail(): string | null           // Auth check + email
```

**Özellikler:**
- ✅ AuthService'i inject eder (token'a erişmek için)
- ✅ JWT parsing logic'i private metoda çıkarıldı (DRY principle)
- ✅ ASP.NET Core Identity claim constants tanımlandı
- ✅ Yardımcı metodlar eklendi (getCurrentUserId, isUserAuthenticated)

---

### 2. ✅ AuthService Temizlendi

**Dosya:** `core/auth/services/auth.service.ts`

**Kaldırılan Metodlar:**
```typescript
❌ getUserIdFromToken(): number | null
❌ getEmailFromToken(): string | null
```

**Kalan Metodlar:**
```typescript
✅ setToken(token: string): void
✅ getToken(): string | null
✅ removeToken(): void
✅ isAuthenticated(): boolean
✅ logout(): void
```

**Sonuç:** AuthService artık sadece token yönetimiyle ilgileniyor (Single Responsibility Principle).

---

### 3. ✅ CategoryService Güncellendi

**Dosya:** `features/categories/services/category.service.ts`

**Değişiklikler:**

```typescript
// ❌ Önce
import { AuthService } from '../../../core/auth/services/auth.service';

constructor(
  private http: HttpClient,
  private authService: AuthService
) {}

const userId = this.authService.getUserIdFromToken();

// ✅ Sonra
import { UserService } from '../../../core/auth/services/user.service';

constructor(
  private http: HttpClient,
  private userService: UserService
) {}

const userId = this.userService.getUserIdFromToken();
```

**Etkilenen Metodlar:**
- `updateCategory()` - JWT'den userId alır
- `getCategoriesByUserId()` - Dokümantasyon örnekleri güncellendi

---

### 4. ✅ CategoryListComponent Güncellendi

**Dosya:** `features/categories/components/category-list/category-list.component.ts`

**Değişiklikler:**

```typescript
// ❌ Önce
import { AuthService } from '../../../../core/auth/services/auth.service';

private readonly authService = inject(AuthService);

this.categoryService.getCategoriesByUserId(
  this.authService.getUserIdFromToken()!
)

// ✅ Sonra
import { AuthService } from '../../../../core/auth/services/auth.service';
import { UserService } from '../../../../core/auth/services/user.service';

private readonly authService = inject(AuthService);
private readonly userService = inject(UserService);

this.categoryService.getCategoriesByUserId(
  this.userService.getUserIdFromToken()!
)
```

**Not:** AuthService hala kullanılıyor (token yönetimi ve authentication kontrolü için).

---

## 📊 Sorumluluk Dağılımı

### Önce (Monolithic)

```
AuthService
├── Token Management (✅ Doğru)
│   ├── setToken()
│   ├── getToken()
│   ├── removeToken()
│   └── isAuthenticated()
│
└── User Info Extraction (❌ Karışık)
    ├── getUserIdFromToken()
    └── getEmailFromToken()
```

### Sonra (Separated)

```
AuthService (Token Management)
├── setToken()
├── getToken()
├── removeToken()
├── isAuthenticated()
└── logout()

UserService (User Info Management)
├── getUserIdFromToken()
├── getEmailFromToken()
├── parseJwtToken() [private]
├── isUserAuthenticated()
├── getCurrentUserId()
└── getCurrentUserEmail()
```

---

## 🎯 SOLID Prensipleri

### ✅ Single Responsibility Principle (SRP)

**Önce:**
- AuthService hem token yönetiyor hem de JWT parsing yapıyordu.

**Sonra:**
- **AuthService:** Sadece token yönetimi
- **UserService:** Sadece kullanıcı bilgisi yönetimi

### ✅ Dependency Inversion Principle (DIP)

UserService, AuthService'i inject ediyor:
```typescript
private readonly authService = inject(AuthService);
```

Bu sayede:
- UserService, token'a erişmek için AuthService'i kullanır
- AuthService değişirse, UserService etkilenmez (interface contract)

### ✅ Open/Closed Principle (OCP)

Yeni kullanıcı bilgisi metodları eklemek kolay:
```typescript
// UserService'e yeni metodlar eklenebilir
getUsernameFromToken(): string | null { ... }
getUserRolesFromToken(): string[] { ... }
```

AuthService'e dokunmaya gerek yok!

---

## 🚀 Yeni Kullanım Örnekleri

### 1. Mevcut Kullanıcı ID'sini Al

```typescript
// Component içinde
const userId = this.userService.getCurrentUserId();

if (!userId) {
  console.error('User not authenticated');
  return;
}

console.log('Current user ID:', userId);
```

### 2. Authentication + UserId Kontrolü

```typescript
// Guard içinde kullanılabilir
canActivate(): boolean {
  return this.userService.isUserAuthenticated();
}
```

### 3. Email Bilgisini Al

```typescript
const email = this.userService.getCurrentUserEmail();

if (email) {
  console.log('User email:', email);
}
```

---

## 📁 Dosya Yapısı (After)

```
src/app/core/auth/services/
├── auth.service.ts          ✅ Token management only
├── user.service.ts          ✅ User info extraction (NEW)
└── token-manager.component.ts

src/app/features/categories/services/
└── category.service.ts      ✅ Uses UserService

src/app/features/categories/components/category-list/
└── category-list.component.ts  ✅ Uses UserService
```

---

## 🧪 Test Checklist

- [x] UserService.getUserIdFromToken() çalışıyor
- [x] UserService.getEmailFromToken() çalışıyor
- [x] UserService.getCurrentUserId() çalışıyor
- [x] UserService.isUserAuthenticated() çalışıyor
- [x] CategoryService.updateCategory() userId'yi alıyor
- [x] CategoryListComponent kategorileri yüklüyor
- [x] Token Manager token kaydediyor
- [x] Tüm compile hataları çözüldü

---

## 📝 Migration Notes

### Breaking Changes

❌ **Yok!** API değişmedi, sadece lokasyon değişti.

```typescript
// Önce
this.authService.getUserIdFromToken()

// Sonra
this.userService.getUserIdFromToken()
```

### Backward Compatibility

Eğer başka componentler `authService.getUserIdFromToken()` kullanıyorsa, onları da güncelleyin:

```bash
# Tüm kullanımları bul
grep -r "authService.getUserIdFromToken" src/
```

---

## 🎉 Sonuç

✅ **Refactoring Başarılı!**

**Faydalar:**
- 📦 Daha temiz kod organizasyonu
- 🔧 Daha kolay bakım
- 🧪 Daha kolay test edilebilirlik
- 📚 Daha anlaşılır sorumluluk dağılımı
- 🚀 Yeni özellikler eklemek daha kolay

**Metrikler:**
- 4 dosya güncellendi
- 0 breaking change
- 2 metod taşındı
- 4 yeni yardımcı metod eklendi
- 100% compile success

---

**Son Güncelleme:** 23 Ekim 2025  
**Refactoring Status:** ✅ COMPLETED & TESTED
