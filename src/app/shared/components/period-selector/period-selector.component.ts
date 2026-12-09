import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MONTH_NAMES_PT } from '../../../core/utils/date.utils';

@Component({
  selector: 'app-period-selector',
  imports: [FormsModule],
  template: `
    <div class="period-selector" role="group" aria-label="Selecionar mês e ano">
      <button
        type="button"
        class="btn btn-secondary btn-icon"
        aria-label="Mês anterior"
        (click)="shiftMonth(-1)"
      >
        <i class="bi bi-chevron-left"></i>
      </button>

      <select
        class="form-control period-select-month"
        aria-label="Mês"
        [ngModel]="month()"
        (ngModelChange)="onMonthChange($event)"
      >
        @for (name of months; track $index) {
          <option [ngValue]="$index + 1">{{ name }}</option>
        }
      </select>

      <select
        class="form-control period-select-year"
        aria-label="Ano"
        [ngModel]="year()"
        (ngModelChange)="onYearChange($event)"
      >
        @for (y of years(); track y) {
          <option [ngValue]="y">{{ y }}</option>
        }
      </select>

      <button
        type="button"
        class="btn btn-secondary btn-icon"
        aria-label="Próximo mês"
        (click)="shiftMonth(1)"
      >
        <i class="bi bi-chevron-right"></i>
      </button>
    </div>
  `,
  styles: `
    .period-selector {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
    }

    .period-select-month {
      min-width: 132px;
      width: auto;
      min-height: 36px;
      padding: 0.25rem 0.625rem;
      font-weight: 600;
    }

    .period-select-year {
      min-width: 86px;
      width: auto;
      min-height: 36px;
      padding: 0.25rem 0.625rem;
      font-weight: 600;
    }
  `,
})
export class PeriodSelectorComponent {
  readonly month = input.required<number>();
  readonly year = input.required<number>();
  readonly periodChange = output<{ month: number; year: number }>();

  readonly months = MONTH_NAMES_PT;

  readonly years = computed(() => {
    const current = new Date().getFullYear();
    const minYear = Math.min(current, this.year());
    const maxYear = Math.max(current + 2, this.year());
    const list: number[] = [];
    for (let y = minYear; y <= maxYear; y++) {
      list.push(y);
    }
    return list;
  });

  onMonthChange(nextMonth: number | string): void {
    this.periodChange.emit({ month: Number(nextMonth), year: this.year() });
  }

  onYearChange(nextYear: number | string): void {
    this.periodChange.emit({ month: this.month(), year: Number(nextYear) });
  }

  shiftMonth(delta: number): void {
    let m = this.month() + delta;
    let y = this.year();
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    this.periodChange.emit({ month: m, year: y });
  }
}
