import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    // Info/Landing sayfası: /info
    path: 'info',
    loadComponent: () => import('./features/tasks/pages/info/info.component')
      .then(m => m.InfoComponent)
  },
  {
    // Login sayfası: /login
    path: 'login',
    loadComponent: () => import('./core/auth/components/auth.component')
  },
  {
    // Register sayfası: /register
    path: 'register',
    loadComponent: () => import('./core/auth/components/auth.component')
  },
  {
    path: 'categories',
    children: [
      {
        // Homepage sayfası: /categories (CategoryList)
        path: '',
        loadComponent: () => import('./features/categories/pages/category-homepage/category-homepage.component')
          .then(m => m.CategoryHomepageComponent)
      },
      {
        // Yeni kategori oluşturma sayfası: /categories/create
        // NOT: Bu route :id ve :id/edit route'larından ÖNCE olmalı, yoksa 'create' bir id olarak algılanır
        path: 'create',
        loadComponent: () => import('./features/categories/components/category-create/category-create.component')
          .then(m => m.CategoryCreateComponent)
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
  },
  {
    path: 'tasks',
    children: [
      {
        // Task list sayfası: /tasks
        path: '',
        loadComponent: () => import('./features/tasks/components/task-list/task-list.component')
          .then(m => m.TaskListComponent)
      },
      {
        // Yeni task oluşturma sayfası: /tasks/create
        // NOT: Bu route :id ve :id/edit route'larından ÖNCE olmalı, yoksa 'create' bir id olarak algılanır
        path: 'create',
        loadComponent: () => import('./features/tasks/components/task-create/task-create.component')
          .then(m => m.TaskCreateComponent)
      },
      {
        // Task düzenleme sayfası: /tasks/:id/edit (örn: /tasks/123/edit)
        // NOT: Bu route :id route'undan ÖNCE olmalı, yoksa 'edit' bir id olarak algılanır
        path: ':id/edit',
        loadComponent: () => import('./features/tasks/components/task-edit/task-edit.component')
          .then(m => m.TaskEditComponent)
      },
      {
        // Task detay sayfası: /tasks/:id (örn: /tasks/123)
        path: ':id',
        loadComponent: () => import('./features/tasks/components/task-detail/task-detail.component')
          .then(m => m.TaskDetailComponent)
      }
    ]
  },
  {
    // Profile sayfası: /profile
    path: 'profile',
    children: [
      {
        // Profile detail sayfası: /profile
        path: '',
        loadComponent: () => import('./features/profile/components/profile-detail/profile-detail.component')
          .then(m => m.ProfileDetailComponent)
      },
      {
        // Profile edit sayfası: /profile/edit
        path: 'edit',
        loadComponent: () => import('./features/profile/components/profile-edit/profile-edit.component')
      }
    ]
  }
];
