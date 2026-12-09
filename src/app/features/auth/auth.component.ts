import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { SupabaseService } from '../../core/services/supabase.service';

@Component({
  selector: 'app-auth',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="auth-card card">
        <div class="auth-brand">
          <span class="brand-mark">
            <i class="bi bi-wallet2"></i>
          </span>
          <div>
            <h1>Knp Bussines</h1>
            <p>Gestão financeira pessoal com clareza analítica</p>
          </div>
        </div>

        <p class="auth-notice">
          <i class="bi bi-lock"></i>
          <span>Acesso exclusivo para contas cadastradas no Supabase.</span>
        </p>

        @if (!supabase.isConfigured) {
          <div class="alert alert-warning">
            <i class="bi bi-exclamation-triangle-fill"></i>
            <div>
              <strong>Supabase não configurado.</strong>
              Preencha <code>supabaseUrl</code> e <code>supabaseKey</code> em
              <code>src/environments/environment.development.ts</code> para autenticar.
            </div>
          </div>
        }

        @if (auth.authError()) {
          <div class="alert alert-error" role="alert">
            <i class="bi bi-x-circle-fill"></i>
            <span>{{ auth.authError() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="auth-form">
          <div class="form-group">
            <label class="form-label" for="email">E-mail</label>
            <input
              id="email"
              type="email"
              class="form-control"
              formControlName="email"
              placeholder="voce@exemplo.com"
              autocomplete="email"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="form-error">Informe um e-mail válido.</span>
            }
          </div>

          <div class="form-group">
            <label class="form-label" for="password">Senha</label>
            <input
              id="password"
              type="password"
              class="form-control"
              formControlName="password"
              placeholder="Sua senha"
              autocomplete="current-password"
            />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="form-error">A senha deve ter pelo menos 6 caracteres.</span>
            }
          </div>

          <button
            type="submit"
            class="btn btn-primary submit-btn"
            [disabled]="auth.loading()"
          >
            @if (auth.loading()) {
              <i class="bi bi-arrow-repeat spin"></i>
              <span>Autenticando...</span>
            } @else {
              <i class="bi bi-box-arrow-in-right"></i>
              <span>Entrar no Dashboard</span>
            }
          </button>
        </form>

        <div class="public-link-box">
          <a routerLink="/tarefas-dashboard" class="btn btn-secondary submit-btn">
            <i class="bi bi-kanban"></i>
            <span>Gerenciamento Profissional (Somente leitura)</span>
          </a>
        </div>
      </div>
    </div>
  `,
  styles: `
    .auth-page {
      min-height: 100vh;
      background: var(--bg-canvas-gradient, var(--bg-canvas));
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
    }

    .auth-card {
      width: 100%;
      max-width: 420px;
      padding: 2rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      box-shadow: var(--shadow-md);
    }

    .auth-brand {
      display: flex;
      align-items: center;
      gap: 0.875rem;

      h1 {
        font-family: var(--font-display);
        font-size: 1.375rem;
        font-weight: 700;
        color: var(--text-strong);
        letter-spacing: -0.02em;
      }

      p {
        font-size: 0.8125rem;
        color: var(--text-secondary);
      }
    }

    .brand-mark {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background-color: var(--accent-primary);
      color: var(--accent-contrast);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
      flex-shrink: 0;
    }

    .auth-notice {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 0.75rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-muted);
      color: var(--text-secondary);
      font-size: 0.78rem;
      font-weight: 500;
    }

    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .submit-btn {
      width: 100%;
      margin-top: 0.25rem;
    }

    .spin {
      animation: spin 900ms linear infinite;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class AuthComponent {
  private readonly fb = inject(FormBuilder);
  readonly auth = inject(AuthService);
  readonly supabase = inject(SupabaseService);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    await this.auth.signIn(email, password);
  }
}
