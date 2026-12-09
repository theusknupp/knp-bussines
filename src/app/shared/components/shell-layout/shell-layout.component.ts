import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';

@Component({
  selector: 'app-shell-layout',
  imports: [RouterOutlet, SidebarComponent, TopbarComponent],
  template: `
    <div class="shell">
      @if (auth.isAuthenticated()) {
        <app-sidebar
          [isOpen]="mobileMenuOpen()"
          (closeRequested)="mobileMenuOpen.set(false)"
        />

        @if (mobileMenuOpen()) {
          <div
            class="shell-backdrop"
            aria-hidden="true"
            (click)="mobileMenuOpen.set(false)"
          ></div>
        }
      }

      <div class="shell-main" [class.shell-main--public]="!auth.isAuthenticated()">
        <app-topbar (menuToggle)="mobileMenuOpen.set(!mobileMenuOpen())" />
        <main class="shell-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .shell {
      min-height: 100vh;
    }

    .shell-main {
      margin-left: var(--sidebar-width);
      min-height: 100vh;
      display: flex;
      flex-direction: column;

      &--public {
        margin-left: 0;
      }
    }

    .shell-content {
      flex: 1;
      padding: 1.5rem;
      max-width: 1320px;
      width: 100%;
      margin: 0 auto;
    }

    .shell-backdrop {
      display: none;
    }

    @media (max-width: 1023px) {
      .shell-main {
        margin-left: 0;
      }

      .shell-content {
        padding: 1rem;
      }

      .shell-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        background-color: rgba(15, 23, 42, 0.4);
        z-index: 40;
      }
    }
  `,
})
export class ShellLayoutComponent {
  readonly auth = inject(AuthService);
  readonly mobileMenuOpen = signal<boolean>(false);
}
