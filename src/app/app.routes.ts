import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { ShellLayoutComponent } from './shared/components/shell-layout/shell-layout.component';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: '',
    component: ShellLayoutComponent,
    children: [
      {
        path: 'dashboard',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
      },
      {
        path: 'transacoes',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/transactions/transactions.component').then(
            (m) => m.TransactionsComponent
          ),
      },
      {
        path: 'categorias',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/categories/categories.component').then(
            (m) => m.CategoriesComponent
          ),
      },
      {
        path: 'controle',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/control/control.component').then(
            (m) => m.ControlComponent
          ),
      },
      {
        path: 'historico',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/history/history.component').then(
            (m) => m.HistoryComponent
          ),
      },
      {
        path: 'relatorios',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/reports/reports.component').then(
            (m) => m.ReportsComponent
          ),
      },
      {
        path: 'lista-compras',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/shopping/shopping.component').then(
            (m) => m.ShoppingComponent
          ),
      },
      // Módulo Gerenciamento Profissional
      {
        path: 'tarefas-dashboard',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/tasks-dashboard/tasks-dashboard.component').then(
            (m) => m.TasksDashboardComponent
          ),
      },
      {
        path: 'tarefas',
        // Aberta para visualização pública (somente leitura quando não autenticado)
        loadComponent: () =>
          import('./features/tasks/tasks.component').then(
            (m) => m.TasksComponent
          ),
      },
      {
        path: 'tarefas-categorias',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/task-categories/task-categories.component').then(
            (m) => m.TaskCategoriesComponent
          ),
      },
      {
        path: 'pomodoro',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/pomodoro/pomodoro.component').then(
            (m) => m.PomodoroComponent
          ),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
