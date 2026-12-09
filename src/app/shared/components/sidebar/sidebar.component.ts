import { Component, inject, input, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

interface NavItem {
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <aside class="sidebar" [class.sidebar--open]="isOpen()">
      <div class="sidebar-header">
        <a
          [routerLink]="auth.isAuthenticated() ? '/dashboard' : '/tarefas-dashboard'"
          class="brand"
          (click)="closeRequested.emit()"
        >
          <span class="brand-mark">
            <i class="bi bi-wallet2"></i>
          </span>
          <div class="brand-text">
            <strong>Knp Bussines</strong>
            <span>{{ auth.isAuthenticated() ? 'Pessoal & Profissional' : 'Gerenciamento Profissional' }}</span>
          </div>
        </a>

        <button
          type="button"
          class="btn btn-icon btn-secondary mobile-close"
          aria-label="Fechar menu"
          (click)="closeRequested.emit()"
        >
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <nav class="sidebar-nav" aria-label="Navegação principal">
        @if (auth.isAuthenticated()) {
          <!-- Módulo: Gerenciamento Pessoal -->
          <button
            type="button"
            class="nav-group-toggle"
            [attr.aria-expanded]="personalOpen()"
            (click)="personalOpen.set(!personalOpen())"
          >
            <span>Gerenciamento Pessoal</span>
            <i
              class="bi"
              [class.bi-chevron-down]="personalOpen()"
              [class.bi-chevron-right]="!personalOpen()"
            ></i>
          </button>

          @if (personalOpen()) {
            <div class="nav-group-items">
              @for (item of personalItems; track item.route) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="nav-link--active"
                  class="nav-link"
                  (click)="closeRequested.emit()"
                >
                  <i class="bi" [class]="item.icon"></i>
                  <span>{{ item.label }}</span>
                </a>
              }
            </div>
          }
        }

        <!-- Módulo: Gerenciamento Profissional -->
        <button
          type="button"
          class="nav-group-toggle"
          [class.nav-group-toggle--spaced]="auth.isAuthenticated()"
          [attr.aria-expanded]="professionalOpen()"
          (click)="professionalOpen.set(!professionalOpen())"
        >
          <span>Gerenciamento Profissional</span>
          <i
            class="bi"
            [class.bi-chevron-down]="professionalOpen()"
            [class.bi-chevron-right]="!professionalOpen()"
          ></i>
        </button>

        @if (professionalOpen()) {
          <div class="nav-group-items">
            @for (item of professionalItems; track item.route) {
              <a
                [routerLink]="item.route"
                routerLinkActive="nav-link--active"
                class="nav-link"
                (click)="closeRequested.emit()"
              >
                <i class="bi" [class]="item.icon"></i>
                <span>{{ item.label }}</span>
              </a>
            }
          </div>
        }
      </nav>

      <div class="sidebar-footer">
        <button
          type="button"
          class="theme-toggle"
          role="switch"
          [attr.aria-checked]="theme.isDark()"
          (click)="theme.toggle()"
        >
          <span class="theme-toggle-label">
            <i
              class="bi"
              [class.bi-moon-stars]="!theme.isDark()"
              [class.bi-sun]="theme.isDark()"
            ></i>
            <span>Modo escuro</span>
          </span>
          <span class="theme-switch" [class.theme-switch--on]="theme.isDark()">
            <span class="theme-thumb"></span>
          </span>
        </button>

        @if (auth.isAuthenticated()) {
          <div class="user-card">
            <div class="user-avatar" aria-hidden="true">
              {{ auth.userName().charAt(0).toUpperCase() }}
            </div>
            <div class="user-info">
              <strong class="user-name">{{ auth.userName() }}</strong>
              <span class="user-email">{{ auth.userEmail() }}</span>
            </div>
          </div>
          <button type="button" class="btn btn-secondary logout-btn" (click)="auth.signOut()">
            <i class="bi bi-box-arrow-right"></i>
            <span>Sair da conta</span>
          </button>
        } @else {
          <a routerLink="/auth" class="btn btn-primary logout-btn" (click)="closeRequested.emit()">
            <i class="bi bi-box-arrow-in-right"></i>
            <span>Entrar para editar</span>
          </a>
        }
      </div>
    </aside>
  `,
  styles: `
    .sidebar {
      width: var(--sidebar-width);
      height: 100vh;
      position: fixed;
      top: 0;
      left: 0;
      z-index: 50;
      background-color: var(--bg-surface);
      border-right: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      padding: 1.25rem 1rem;
      transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), background-color 220ms ease, border-color 220ms ease;
    }

    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0.25rem 1rem;
      border-bottom: 1px solid var(--border-hairline);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      text-decoration: none;
    }

    .brand-mark {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background-color: var(--accent-primary);
      color: var(--accent-contrast);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.125rem;
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;

      strong {
        font-family: var(--font-display);
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text-strong);
        letter-spacing: -0.02em;
      }

      span {
        font-size: 0.72rem;
        color: var(--text-secondary);
      }
    }

    .mobile-close {
      display: none;
    }

    .sidebar-nav {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding-top: 1rem;
      overflow-y: auto;
    }

    .nav-group-toggle {
      width: 100%;
      border: none;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.4rem 0.625rem;
      font-size: 0.6875rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
      cursor: pointer;
      border-radius: 6px;

      &:hover {
        background-color: var(--bg-muted);
        color: var(--text-strong);
      }

      &--spaced {
        margin-top: 0.75rem;
      }
    }

    .nav-group-items {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .nav-link {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.5625rem 0.75rem;
      min-height: 40px;
      border-radius: var(--radius-sm);
      color: var(--text-primary);
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 500;
      transition: background-color 150ms ease, color 150ms ease;

      i {
        font-size: 1.02rem;
        color: var(--text-secondary);
      }

      &:hover {
        background-color: var(--bg-muted);
        color: var(--text-strong);
      }

      &--active {
        background-color: var(--accent-primary);
        color: var(--accent-contrast);
        font-weight: 600;

        i {
          color: var(--accent-contrast);
        }

        &:hover {
          background-color: var(--accent-hover);
          color: var(--accent-contrast);
        }
      }
    }

    .sidebar-footer {
      padding-top: 0.875rem;
      border-top: 1px solid var(--border-hairline);
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .theme-toggle {
      width: 100%;
      min-height: 40px;
      padding: 0.5rem 0.75rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background-color: var(--bg-elevated);
      color: var(--text-primary);
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      font-size: 0.8125rem;
      font-weight: 600;
      transition: background-color 160ms ease, border-color 160ms ease;

      &:hover {
        background-color: var(--bg-muted);
      }
    }

    .theme-toggle-label {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }

    .theme-switch {
      width: 36px;
      height: 20px;
      border-radius: 999px;
      background-color: var(--border-subtle);
      padding: 2px;
      display: inline-flex;
      align-items: center;
      transition: background-color 180ms ease;

      &--on {
        background-color: var(--accent-primary);
      }
    }

    .theme-thumb {
      width: 16px;
      height: 16px;
      border-radius: 999px;
      background-color: #ffffff;
      transition: transform 180ms ease;
    }

    .theme-switch--on .theme-thumb {
      transform: translateX(16px);
    }

    .user-card {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0.25rem;
    }

    .user-avatar {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      background-color: var(--bg-muted);
      border: 1px solid var(--border-subtle);
      color: var(--text-strong);
      font-weight: 700;
      font-size: 0.875rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .user-info {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .user-name {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-strong);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-email {
      font-size: 0.75rem;
      color: var(--text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .logout-btn {
      width: 100%;
      justify-content: center;
      font-size: 0.8125rem;
    }

    @media (max-width: 1023px) {
      .sidebar {
        transform: translateX(-100%);
        box-shadow: var(--shadow-md);

        &--open {
          transform: translateX(0);
        }
      }

      .mobile-close {
        display: inline-flex;
        width: 44px;
        height: 44px;
      }
    }
  `,
})
export class SidebarComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);

  readonly isOpen = input<boolean>(false);
  readonly closeRequested = output<void>();

  readonly personalOpen = signal<boolean>(true);
  readonly professionalOpen = signal<boolean>(true);

  readonly personalItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'bi-grid-1x2' },
    { label: 'Transações', route: '/transacoes', icon: 'bi-arrow-left-right' },
    { label: 'Categorias', route: '/categorias', icon: 'bi-tags' },
    { label: 'Controle Financeiro', route: '/controle', icon: 'bi-calendar-check' },
    { label: 'Histórico', route: '/historico', icon: 'bi-clock-history' },
    { label: 'Relatórios e Metas', route: '/relatorios', icon: 'bi-graph-up-arrow' },
    { label: 'Lista de Compras', route: '/lista-compras', icon: 'bi-cart-check' },
  ];

  readonly professionalItems: NavItem[] = [
    { label: 'Dashboard de Tarefas', route: '/tarefas-dashboard', icon: 'bi-bar-chart-line' },
    { label: 'Tarefas', route: '/tarefas', icon: 'bi-check2-square' },
    { label: 'Categorias de Tarefas', route: '/tarefas-categorias', icon: 'bi-folder2-open' },
    { label: 'Pomodoro', route: '/pomodoro', icon: 'bi-stopwatch' },
  ];
}
