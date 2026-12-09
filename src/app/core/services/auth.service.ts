import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Session, User } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);

  readonly session = signal<Session | null>(null);
  readonly user = signal<User | null>(null);
  readonly loading = signal<boolean>(true);
  readonly authError = signal<string | null>(null);

  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly userEmail = computed(() => this.user()?.email ?? '');
  readonly userName = computed(() => {
    const meta = this.user()?.user_metadata as Record<string, unknown> | undefined;
    const fullName = meta?.['full_name'];
    if (typeof fullName === 'string' && fullName.trim().length > 0) {
      return fullName.trim();
    }
    return this.userEmail().split('@')[0] || 'Usuário';
  });

  private readyPromise: Promise<void>;

  constructor() {
    this.readyPromise = this.bootstrapSession();

    this.supabase.client.auth.onAuthStateChange((_event, nextSession) => {
      this.session.set(nextSession);
      this.user.set(nextSession?.user ?? null);
      this.loading.set(false);
    });
  }

  private async bootstrapSession(): Promise<void> {
    if (!this.supabase.isConfigured) {
      this.loading.set(false);
      return;
    }

    try {
      const { data, error } = await this.supabase.client.auth.getSession();
      if (error) {
        this.authError.set(error.message);
      }
      this.session.set(data.session ?? null);
      this.user.set(data.session?.user ?? null);
    } catch (err) {
      this.authError.set(err instanceof Error ? err.message : 'Erro ao restaurar sessão');
    } finally {
      this.loading.set(false);
    }
  }

  async waitUntilReady(): Promise<void> {
    await this.readyPromise;
  }

  async signIn(email: string, password: string): Promise<boolean> {
    this.authError.set(null);
    this.loading.set(true);

    try {
      const { data, error } = await this.supabase.client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        this.authError.set(this.translateAuthError(error.message));
        return false;
      }

      this.session.set(data.session);
      this.user.set(data.user);
      await this.router.navigate(['/dashboard']);
      return true;
    } catch (err) {
      this.authError.set(err instanceof Error ? err.message : 'Não foi possível entrar.');
      return false;
    } finally {
      this.loading.set(false);
    }
  }

  async signOut(): Promise<void> {
    await this.supabase.client.auth.signOut();
    this.session.set(null);
    this.user.set(null);
    await this.router.navigate(['/auth']);
  }

  clearError(): void {
    this.authError.set(null);
  }

  private translateAuthError(message: string): string {
    const normalized = message.toLowerCase();
    if (normalized.includes('invalid login credentials')) {
      return 'E-mail ou senha inválidos.';
    }
    if (normalized.includes('email not confirmed')) {
      return 'Confirme seu e-mail antes de acessar sua conta.';
    }
    return message;
  }
}
