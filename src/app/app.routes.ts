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
        // Düzenleme sayfası: /categories/:id/edit (örn: /categories/123/edit)
        // NOT: Bu route :id route'undan ÖNCE olmalı, yoksa 'edit' bir id olarak algılanır
        path: ':id/edit',
        loadComponent: () => import('./features/categories/components/category-edit/category-edit.component')
          .then(m => m.CategoryEditComponent)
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
