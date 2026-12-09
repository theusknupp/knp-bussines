import { Component, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SupabaseService } from '../../../core/services/supabase.service';

@Component({
  selector: 'app-topbar',
  imports: [RouterLink],
  template: `
    <header class="topbar">
      <div class="topbar-left">
        <button
          type="button"
          class="btn btn-secondary menu-toggle"
          aria-label="Abrir menu de navegação"
          (click)="menuToggle.emit()"
        >
          <i class="bi bi-list"></i>
        </button>

        <div class="topbar-title-group">
          <span class="topbar-eyebrow">
            {{ auth.isAuthenticated() ? 'Pessoal & Profissional' : 'Gerenciamento Profissional' }}
          </span>
          <strong class="topbar-brand-mobile">Knp Bussines</strong>
        </div>
      </div>

      <div class="topbar-right">
        @if (!supabase.isConfigured) {
          <span class="badge badge-meal">
            <i class="bi bi-exclamation-triangle"></i>
            Configure o Supabase em environment
          </span>
        }

        @if (auth.isAuthenticated()) {
          <span class="badge badge-neutral">
            <i class="bi bi-shield-check"></i>
            RLS Ativo
          </span>
        } @else {
          <span class="badge badge-meal">
            <i class="bi bi-eye"></i>
            Somente leitura
          </span>
          <a routerLink="/auth" class="btn btn-primary btn-sm">
            <i class="bi bi-box-arrow-in-right"></i>
            <span>Entrar</span>
          </a>
        }
      </div>
    </header>
  `,
  styles: `
    .topbar {
      height: 60px;
      background-color: var(--bg-surface);
      border-bottom: 1px solid var(--border-subtle);
      padding: 0 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      position: sticky;
      top: 0;
      z-index: 30;
    }

    .topbar-left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .menu-toggle {
      display: none;
      width: 44px;
      height: 44px;
      padding: 0;

      i {
        font-size: 1.25rem;
      }
    }

    .topbar-title-group {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .topbar-eyebrow {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-secondary);
    }

    .topbar-brand-mobile {
      display: none;
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .btn-sm {
      min-height: 36px;
      padding: 0.35rem 0.875rem;
      font-size: 0.8125rem;
    }

    @media (max-width: 1023px) {
      .topbar {
        padding: 0 1rem;
      }

      .menu-toggle {
        display: inline-flex;
      }

      .topbar-eyebrow {
        display: none;
      }

      .topbar-brand-mobile {
        display: inline;
      }
    }
  `,
})
export class TopbarComponent {
  readonly auth = inject(AuthService);
  readonly supabase = inject(SupabaseService);
  readonly menuToggle = output<void>();
}
