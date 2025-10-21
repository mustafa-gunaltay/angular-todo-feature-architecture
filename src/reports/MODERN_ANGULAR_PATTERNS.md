# 🎯 Modern Angular Patterns - Category List Implementation

Bu dokümantasyon, `article.component.ts` örneğinden alınan modern Angular yaklaşımlarının `category-list.component` üzerinde nasıl uygulandığını açıklar.

---

## 📋 Uygulanan Modern Yaklaşımlar

### ✅ 1. Modern Dependency Injection: `inject()` Fonksiyonu

**❌ Eski Yaklaşım (Constructor Injection):**
```typescript
constructor(
  private categoryService: CategoryService,
  private router: Router
) {}
```

**✅ Yeni Yaklaşım (Functional Injection):**
```typescript
private readonly categoryService = inject(CategoryService);
private readonly authService = inject(AuthService);
private readonly router = inject(Router);
```

**Avantajlar:**
- Daha kısa ve temiz kod
- Injection sırası önemli değil
- Conditional injection mümkün
- Angular 14+ ile gelen modern standart

---

### ✅ 2. Memory Leak Prevention: `DestroyRef` + `takeUntilDestroyed()`

**❌ Eski Yaklaşım (Manuel unsubscribe):**
```typescript
private subscriptions: Subscription[] = [];

ngOnInit() {
  this.subscriptions.push(
    this.service.getData().subscribe(...)
  );
}

ngOnDestroy() {
  this.subscriptions.forEach(sub => sub.unsubscribe());
}
```

**✅ Yeni Yaklaşım (Otomatik cleanup):**
```typescript
private readonly destroyRef = inject(DestroyRef);

ngOnInit() {
  this.service.getData()
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe(...);
}
```

**Avantajlar:**
- Component destroy olunca otomatik unsubscribe
- `ngOnDestroy()` yazmaya gerek yok
- Memory leak riski yok
- Daha az boilerplate kod

---

### ✅ 3. Paralel Veri Çekme: `combineLatest`

**❌ Eski Yaklaşım (Sıralı çağrılar):**
```typescript
this.categoryService.getCategories().subscribe(categories => {
  this.categories = categories;
  this.authService.getCurrentUser().subscribe(user => {
    this.currentUser = user;
  });
});
```

**✅ Yeni Yaklaşım (Paralel çağrılar):**
```typescript
combineLatest([
  this.categoryService.getCategories(),
  this.authService.getCurrentUser()
])
  .pipe(
    catchError((err) => {
      this.error = this.getErrorMessage(err);
      return throwError(() => err);
    }),
    takeUntilDestroyed(this.destroyRef)
  )
  .subscribe({
    next: ([categories, currentUser]) => {
      this.categories = categories;
      this.currentUser = currentUser;
      this.loading = false;
    }
  });
```

**Avantajlar:**
- İki API çağrısı aynı anda yapılır (daha hızlı)
- Her ikisi de tamamlanınca subscribe tetiklenir
- Tek bir error handling noktası
- Daha temiz ve okunabilir kod

---

### ✅ 4. Gelişmiş Error Handling

**Yapı:**
```typescript
.pipe(
  catchError((err) => {
    console.error('❌ Veri yükleme hatası:', err);
    this.error = this.getErrorMessage(err);
    this.loading = false;
    // Opsiyonel: Kritik hatalarda navigation
    // void this.router.navigate(['/']);
    return throwError(() => err);
  }),
  takeUntilDestroyed(this.destroyRef)
)
```

**Özellikler:**
- HTTP status code'lara göre kullanıcı dostu mesajlar
- 401: Yetkilendirme hatası
- 403: Erişim izni yok
- 404: Endpoint bulunamadı
- 500+: Sunucu hatası
- 0: Backend'e bağlanılamıyor

---

### ✅ 5. State Management Kategorileri

Component state'i 3 kategoriye ayrılır:

```typescript
// SERVER STATE: API'den gelen veriler
categories: CategoryViewModel[] = [];
currentUser: UserInfo | null = null;

// UI STATE: Loading/işlem durumları
loading: boolean = false;
isDeleting: boolean = false;

// ERROR STATE: Hata mesajları
error: string | null = null;
```

**Neden bu ayrım?**
- **Server State:** Backend'den gelir, cache'lenebilir
- **UI State:** Sadece görsel feedback için (spinner, disabled)
- **Error State:** Kullanıcıya gösterilecek mesajlar

---

### ✅ 6. CRUD Operations Pattern

**DELETE Örneği (Optimistic Update):**
```typescript
deleteCategory(category: CategoryViewModel): void {
  if (!confirm(`"${category.name}" kategorisini silmek istiyor musunuz?`)) {
    return;
  }
  
  this.isDeleting = true;
  
  this.categoryService.deleteCategory(category.id)
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe({
      next: () => {
        console.log('✅ Kategori silindi:', category.name);
        // Optimistic update: Listeden çıkar
        this.categories = this.categories.filter(c => c.id !== category.id);
        this.isDeleting = false;
      },
      error: (error) => {
        console.error('❌ Silme hatası:', error);
        this.error = this.getErrorMessage(error);
        this.isDeleting = false;
      }
    });
}
```

**CREATE Örneği (unshift ile başa ekleme):**
```typescript
this.categoryService.createCategory(newCategory)
  .subscribe({
    next: (category) => {
      this.categories.unshift(category); // Listenin başına ekle
      this.isSubmitting = false;
    }
  });
```

---

## 🏗️ Component Architecture

### Page Component (Container/Smart Component)

**Sorumlulukları:**
- ✅ Servis çağrıları yapar
- ✅ Routing yapar
- ✅ Kompleks state yönetir
- ✅ Child component'leri koordine eder
- ✅ Error handling yapar

**Örnek:** `category-list.component.ts`

---

### Presentational Component (Dumb Component)

**Sorumlulukları:**
- ✅ Sadece `@Input()` ile veri alır
- ✅ Sadece `@Output()` ile event gönderir
- ✅ Minimal logic içerir
- ❌ Servis çağrısı YAPMAZ
- ❌ Routing YAPMAZ

**Örnek:** `category-item.component` (oluşturulacak)

```typescript
@Component({
  selector: 'app-category-item',
  template: `
    <div class="category-card">
      <h3>{{ category.name }}</h3>
      <p>{{ category.description }}</p>
      <button (click)="onDelete.emit(category)">Sil</button>
    </div>
  `
})
export class CategoryItemComponent {
  @Input() category!: CategoryViewModel;
  @Output() onDelete = new EventEmitter<CategoryViewModel>();
  @Output() onView = new EventEmitter<CategoryViewModel>();
}
```

**Parent'ta kullanımı:**
```html
<app-category-item
  *ngFor="let category of categories"
  [category]="category"
  (onDelete)="deleteCategory($event)"
  (onView)="viewCategory($event)">
</app-category-item>
```

---

## 📝 Kod Organizasyonu Best Practices

### 1. Import Sıralaması
```typescript
// 1. Angular Core
import { Component, DestroyRef, inject } from '@angular/core';

// 2. Angular Common/Router
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

// 3. RxJS
import { combineLatest, throwError } from 'rxjs';
import { catchError, takeUntilDestroyed } from 'rxjs/operators';

// 4. UI Library (NG-Zorro)
import { NzTableModule } from 'ng-zorro-antd/table';

// 5. Feature Services
import { CategoryService } from '../../services/category.service';

// 6. Models
import { CategoryViewModel } from '../../models/category-view.model';

// 7. Shared Components
import { TokenManagerComponent } from '../../../../core/auth/components/token-manager.component';
```

### 2. Class Property Sıralaması
```typescript
export class MyComponent {
  // 1. State variables
  data: any[] = [];
  
  // 2. Form controls
  commentControl = new FormControl();
  
  // 3. Flags
  loading = false;
  
  // 4. Injected services
  private readonly service = inject(MyService);
  private readonly destroyRef = inject(DestroyRef);
  
  // 5. Lifecycle hooks
  ngOnInit() { }
  
  // 6. Public methods
  loadData() { }
  
  // 7. Private methods
  private handleError() { }
}
```

---

## 🚀 Performans İpuçları

### 1. OnPush Change Detection Strategy

```typescript
@Component({
  selector: 'app-category-list',
  changeDetection: ChangeDetectionStrategy.OnPush
})
```

**Ne zaman kullan:**
- Sadece Input değişikliklerinde re-render gerekiyorsa
- Observable'larla çalışıyorsan (`| async` pipe ile)
- Büyük listeler varsa

### 2. TrackBy Function (ngFor için)

```typescript
trackByCategory(index: number, category: CategoryViewModel): number {
  return category.id;
}
```

```html
<tr *ngFor="let category of categories; trackBy: trackByCategory">
```

**Avantaj:** Angular hangi item'ın değiştiğini ID'den anlar, tüm listeyi re-render etmez.

---

## 🎓 Öğrenilen Modern Patternler Özeti

| Pattern | Eski Yaklaşım | Modern Yaklaşım |
|---------|--------------|-----------------|
| **DI** | Constructor injection | `inject()` fonksiyonu |
| **Cleanup** | Manuel unsubscribe | `takeUntilDestroyed()` |
| **Paralel API** | Nested subscribe | `combineLatest` |
| **Error Handling** | Her subscribe'da ayrı | `catchError` operator |
| **State Yönetimi** | Tek değişken | Server/UI/Error ayrımı |
| **CRUD** | Backend'den sonra yenile | Optimistic update |

---

## 🔗 İlgili Dosyalar

- `category-list.component.ts` - Page component (Container)
- `category-list.component.html` - Template
- `category-list.component.css` - Styles
- `category.service.ts` - API servisi
- `category-view.model.ts` - Data model

---

## 📚 Kaynaklar

- [Angular Official Docs - Modern API](https://angular.io/api/core/inject)
- [RxJS - combineLatest](https://rxjs.dev/api/index/function/combineLatest)
- [Angular Patterns - Smart/Dumb Components](https://angular.io/guide/component-interaction)

---

**✨ Bu patternleri Todo Feature'ında da uygula!**

```
todo-list.component.ts (Smart) → Todo verilerini yönet
  ↓
todo-item.component.ts (Dumb) → Sadece göster
```
