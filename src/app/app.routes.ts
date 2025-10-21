import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'categories',
    pathMatch: 'full'
  },
  {
    path: 'categories',
    children: [
      {
        // Liste sayfası: /categories
        path: '',
        loadComponent: () => import('./features/categories/components/category-list/category-list.component')
          .then(m => m.CategoryListComponent)
      },
      {
        // Detay sayfası: /categories/:id (örn: /categories/123)
        path: ':id',
        loadComponent: () => import('./features/categories/components/category-detail/category-detail.component')
          .then(m => m.CategoryDetailComponent)
      }
    ]
  }
];
