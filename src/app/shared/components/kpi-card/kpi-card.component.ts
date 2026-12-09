import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

export type KpiTone = 'income' | 'expense' | 'neutral' | 'meal';

@Component({
  selector: 'app-kpi-card',
  imports: [CurrencyPipe, DecimalPipe],
  template: `
    <article class="card kpi-card" [class.kpi-card--meal]="tone() === 'meal'">
      <div class="kpi-top">
        <span class="kpi-label">{{ label() }}</span>
        <span class="kpi-icon" [class]="'kpi-icon--' + effectiveTone()">
          <i class="bi" [class]="icon()"></i>
        </span>
      </div>

      <div class="kpi-value tabular-nums" [class]="'kpi-value--' + effectiveTone()">
        {{ value() | currency: 'BRL' : 'symbol' : '1.2-2' }}
      </div>

      <div class="kpi-meta">
        @if (deltaPct() !== null && deltaPct() !== undefined) {
          <span
            class="badge tabular-nums"
            [class.badge-income]="isFavorableDelta()"
            [class.badge-expense]="!isFavorableDelta()"
          >
            <i
              class="bi"
              [class.bi-arrow-up-right]="(deltaPct() ?? 0) > 0"
              [class.bi-arrow-down-right]="(deltaPct() ?? 0) < 0"
              [class.bi-dash]="(deltaPct() ?? 0) === 0"
            ></i>
            {{ (deltaPct() ?? 0) > 0 ? '+' : '' }}{{ deltaPct() | number: '1.1-1' }}%
          </span>
        }
        <span class="kpi-context">{{ contextText() }}</span>
      </div>

      <div class="kpi-progress-slot">
        @if (progressPct() !== null && progressPct() !== undefined) {
          <div class="kpi-progress" role="progressbar" [attr.aria-valuenow]="clampedProgress()" aria-valuemin="0" aria-valuemax="100">
            <div
              class="kpi-progress-bar"
              [class]="'kpi-progress-bar--' + effectiveTone()"
              [style.width.%]="clampedProgress()"
            ></div>
          </div>
        }
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }

    .kpi-card {
      height: 100%;
      padding: 1.125rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
      transition: border-color 180ms ease, box-shadow 180ms ease;

      &:hover {
        border-color: var(--accent-primary);
        box-shadow: var(--shadow-sm);
      }

      &--meal {
        border-color: var(--color-meal-border);
      }
    }

    .kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .kpi-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-secondary);
    }

    .kpi-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;

      &--income {
        background-color: var(--color-income-bg);
        color: var(--color-income);
      }

      &--expense {
        background-color: var(--color-expense-bg);
        color: var(--color-expense);
      }

      &--meal {
        background-color: var(--color-meal-bg);
        color: var(--color-meal);
      }

      &--neutral {
        background-color: var(--bg-muted);
        color: var(--text-primary);
      }
    }

    .kpi-value {
      font-family: var(--font-display);
      font-size: 1.55rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--text-strong);

      &--income {
        color: var(--color-income);
      }

      &--expense {
        color: var(--color-expense);
      }

      &--meal {
        color: var(--color-meal-text);
      }
    }

    .kpi-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      min-height: 22px;
    }

    .kpi-context {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .kpi-progress-slot {
      min-height: 8px;
      margin-top: auto;
      display: flex;
      align-items: center;
    }

    .kpi-progress {
      width: 100%;
      height: 6px;
      background-color: var(--bg-muted);
      border-radius: 999px;
      overflow: hidden;
    }

    .kpi-progress-bar {
      height: 100%;
      border-radius: 999px;
      transition: width 350ms ease;

      &--income {
        background-color: var(--color-income);
      }

      &--expense {
        background-color: var(--color-expense);
      }

      &--meal {
        background-color: var(--color-meal);
      }

      &--neutral {
        background-color: var(--accent-primary);
      }
    }
  `,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly icon = input<string>('bi-cash-stack');
  readonly tone = input<KpiTone>('neutral');
  readonly deltaPct = input<number | null>(null);
  readonly invertDeltaMeaning = input<boolean>(false);
  readonly contextText = input<string>('');
  readonly progressPct = input<number | null>(null);

  readonly effectiveTone = computed<KpiTone>(() => {
    if (this.tone() === 'neutral') {
      return this.value() >= 0 ? 'income' : 'expense';
    }
    return this.tone();
  });

  readonly isFavorableDelta = computed(() => {
    const delta = this.deltaPct() ?? 0;
    if (this.invertDeltaMeaning()) {
      return delta <= 0;
    }
    return delta >= 0;
  });

  readonly clampedProgress = computed(() => {
    const raw = this.progressPct();
    if (raw === null || raw === undefined) {
      return 0;
    }
    return Math.min(100, Math.max(0, raw));
  });
}
