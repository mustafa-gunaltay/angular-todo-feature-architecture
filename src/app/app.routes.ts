import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'categories',
    pathMatch: 'full'
  },
  {
    path: 'categories',
    loadComponent: () => import('./features/categories/category-list/category-list.component')
      .then(m => m.CategoryListComponent)
  }
];
