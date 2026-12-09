import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { Transaction } from '../../../core/models/finance.models';
import { FinanceService } from '../../../core/services/finance.service';
import {
  formatMonthYearLabel,
  MONTH_SHORT_PT,
} from '../../../core/utils/date.utils';
import { PeriodSelectorComponent } from '../period-selector/period-selector.component';

export interface FixedMonthProjection {
  key: string;
  month: number;
  year: number;
  label: string;
  shortLabel: string;
  status: 'past' | 'current' | 'future';
  mainTotal: number;
  mealTotal: number;
  total: number;
  items: Transaction[];
}

@Component({
  selector: 'app-fixed-projection-cards',
  imports: [CurrencyPipe, DatePipe, PeriodSelectorComponent],
  template: `
    <section class="projection-wrapper">
      <div class="projection-toolbar card">
        <div class="toolbar-left">
          <div class="preset-group" role="group" aria-label="Períodos rápidos de gastos fixos">
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="presetMode() === 'past6'"
              (click)="selectPreset('past6')"
            >
              6 meses anteriores
            </button>
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="presetMode() === 'next6'"
              (click)="selectPreset('next6')"
            >
              Próximos 6 meses
            </button>
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="presetMode() === 'next12'"
              (click)="selectPreset('next12')"
            >
              Próximos 12 meses
            </button>
          </div>
        </div>

        <div class="toolbar-right">
          <span class="toolbar-caption">A partir de:</span>
          <app-period-selector
            [month]="baseMonth()"
            [year]="baseYear()"
            (periodChange)="onCustomPeriod($event)"
          />
        </div>
      </div>

      @if (finance.fixedExpenses().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-calendar-check"></i>
          <p>
            Nenhum gasto fixo cadastrado ainda. Marque a opção "Gasto Fixo" ao criar uma despesa para visualizar os cards mensais.
          </p>
        </div>
      } @else {
        <div class="months-grid">
          @for (point of points(); track point.key) {
            <article
              class="card month-card"
              [class.month-card--current]="point.status === 'current'"
            >
              <header class="month-card-head">
                <div>
                  <h3>{{ point.label }}</h3>
                  <span class="month-count">
                    {{ point.items.length }}
                    {{ point.items.length === 1 ? 'gasto fixo' : 'gastos fixos' }}
                  </span>
                </div>

                <span
                  class="badge"
                  [class.badge-income]="point.status === 'current'"
                  [class.badge-neutral]="point.status !== 'current'"
                >
                  @switch (point.status) {
                    @case ('current') { Mês atual }
                    @case ('past') { Anterior }
                    @case ('future') { Projetado }
                  }
                </span>
              </header>

              <div class="month-total-row">
                <strong class="month-total tabular-nums text-expense">
                  {{ point.total | currency: 'BRL' : 'symbol' : '1.2-2' }}
                </strong>
                @if (point.mealTotal > 0) {
                  <div class="wallet-split tabular-nums">
                    <span>Salário: {{ point.mainTotal | currency: 'BRL' : 'symbol' : '1.2-2' }}</span>
                    <span class="text-meal">VA: {{ point.mealTotal | currency: 'BRL' : 'symbol' : '1.2-2' }}</span>
                  </div>
                }
              </div>

              @if (point.items.length === 0) {
                <p class="month-empty">Sem compromissos fixos previstos para este mês.</p>
              } @else {
                <ul class="month-items">
                  @for (item of point.items; track item.id) {
                    <li class="month-item">
                      <div class="item-left">
                        <span
                          class="cat-dot"
                          [style.background-color]="item.category?.color || '#64748b'"
                        ></span>
                        <div class="item-text">
                          <span class="item-title">{{ item.description }}</span>
                          <span class="item-sub">
                            {{ item.wallet === 'meal' ? 'Vale-Alimentação' : 'Conta Principal' }}
                            @if (item.category) {
                              · {{ item.category.name }}
                            }
                            @if (item.fixed_end_date) {
                              · até {{ item.fixed_end_date | date: 'MM/yyyy' }}
                            }
                          </span>
                        </div>
                      </div>
                      <strong class="item-amount tabular-nums">
                        {{ item.amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                      </strong>
                    </li>
                  }
                </ul>
              }
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .projection-wrapper {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .projection-toolbar {
      padding: 0.875rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.875rem;
    }

    .preset-group {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .toolbar-caption {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
    }

    .months-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }

    .month-card {
      padding: 1.125rem;
      display: flex;
      flex-direction: column;
      gap: 0.875rem;

      &--current {
        border-color: var(--accent-primary);
        box-shadow: var(--shadow-sm);
      }
    }

    .month-card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.5rem;

      h3 {
        font-size: 1rem;
        font-weight: 700;
        color: var(--text-strong);
      }
    }

    .month-count {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .month-total-row {
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--border-hairline);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .month-total {
      font-family: var(--font-display);
      font-size: 1.35rem;
      font-weight: 700;
    }

    .wallet-split {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.75rem;
      color: var(--text-secondary);
      font-weight: 600;
    }

    .month-empty {
      font-size: 0.8125rem;
      color: var(--text-secondary);
      padding: 0.5rem 0;
    }

    .month-items {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-height: 240px;
      overflow-y: auto;
    }

    .month-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.625rem;
      padding: 0.45rem 0.625rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-elevated);
      border: 1px solid var(--border-hairline);
    }

    .item-left {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-width: 0;
    }

    .item-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .item-title {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-strong);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-sub {
      font-size: 0.72rem;
      color: var(--text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-amount {
      font-size: 0.8125rem;
      color: var(--text-strong);
      flex-shrink: 0;
    }

    @media (max-width: 1120px) {
      .months-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 680px) {
      .months-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class FixedProjectionCardsComponent implements OnInit {
  readonly finance = inject(FinanceService);

  readonly pointsChange = output<FixedMonthProjection[]>();

  private readonly now = new Date();
  readonly baseMonth = signal<number>(this.now.getMonth() + 1);
  readonly baseYear = signal<number>(this.now.getFullYear());
  readonly spanMonths = signal<6 | 12>(6);
  readonly presetMode = signal<'past6' | 'next6' | 'next12' | 'custom'>('next6');

  readonly points = computed<FixedMonthProjection[]>(() => {
    const fixed = this.finance.fixedExpenses();
    const startM = this.baseMonth();
    const startY = this.baseYear();
    const count = this.spanMonths();

    const today = new Date();
    const currentCode = today.getFullYear() * 12 + (today.getMonth() + 1);
    const list: FixedMonthProjection[] = [];

    for (let offset = 0; offset < count; offset++) {
      const target = new Date(startY, startM - 1 + offset, 1);
      const y = target.getFullYear();
      const m = target.getMonth() + 1;
      const monthCode = y * 12 + m;

      const activeItems = fixed.filter((item) =>
        this.isItemActiveForMonthCode(item, monthCode)
      );

      let mainTotal = 0;
      let mealTotal = 0;
      for (const item of activeItems) {
        if (item.wallet === 'meal') {
          mealTotal += item.amount;
        } else {
          mainTotal += item.amount;
        }
      }

      const status: 'past' | 'current' | 'future' =
        monthCode === currentCode
          ? 'current'
          : monthCode < currentCode
            ? 'past'
            : 'future';

      list.push({
        key: `${y}-${String(m).padStart(2, '0')}`,
        month: m,
        year: y,
        label: formatMonthYearLabel(m, y),
        shortLabel: `${MONTH_SHORT_PT[m - 1]}/${String(y).slice(-2)}`,
        status,
        mainTotal,
        mealTotal,
        total: mainTotal + mealTotal,
        items: activeItems,
      });
    }

    return list;
  });

  constructor() {
    effect(() => {
      this.pointsChange.emit(this.points());
    });
  }

  ngOnInit(): void {
    void this.finance.loadFixedExpenses();
  }

  selectPreset(mode: 'past6' | 'next6' | 'next12'): void {
    const today = new Date();
    this.presetMode.set(mode);

    if (mode === 'past6') {
      const start = new Date(today.getFullYear(), today.getMonth() - 6, 1);
      this.baseMonth.set(start.getMonth() + 1);
      this.baseYear.set(start.getFullYear());
      this.spanMonths.set(6);
      return;
    }

    this.baseMonth.set(today.getMonth() + 1);
    this.baseYear.set(today.getFullYear());
    this.spanMonths.set(mode === 'next12' ? 12 : 6);
  }

  onCustomPeriod(period: { month: number; year: number }): void {
    this.presetMode.set('custom');
    this.baseMonth.set(period.month);
    this.baseYear.set(period.year);
  }

  private isItemActiveForMonthCode(item: Transaction, monthCode: number): boolean {
    const [startY, startM] = item.date.split('-').map(Number);
    const startCode = startY * 12 + startM;
    if (monthCode < startCode) {
      return false;
    }

    if (item.fixed_end_date) {
      const [endY, endM] = item.fixed_end_date.split('-').map(Number);
      const endCode = endY * 12 + endM;
      if (monthCode > endCode) {
        return false;
      }
    }

    return true;
  }
}
