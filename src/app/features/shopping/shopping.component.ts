import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ShoppingItem } from '../../core/models/finance.models';
import { ShoppingService } from '../../core/services/shopping.service';

@Component({
  selector: 'app-shopping',
  imports: [ReactiveFormsModule],
  template: `
    <section class="page-container shopping-page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Lista de Compras</h1>
          <p class="page-subtitle">
            Lista rápida para supermercado · {{ shopping.pendingCount() }} pendentes, {{ shopping.checkedCount() }} no carrinho
          </p>
        </div>

        @if (shopping.checkedCount() > 0) {
          <button
            type="button"
            class="btn btn-secondary"
            (click)="shopping.clearChecked()"
          >
            <i class="bi bi-check2-all"></i>
            <span>Limpar itens marcados ({{ shopping.checkedCount() }})</span>
          </button>
        }
      </header>

      @if (shopping.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ shopping.error() }}</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="addItem()" class="card quick-add-card">
        <input
          type="text"
          class="form-control quick-input"
          formControlName="name"
          placeholder="Adicionar item (ex: Arroz 5kg, Leite, Café)..."
          aria-label="Nome do item para compra"
        />
        <button type="submit" class="btn btn-primary quick-btn" [disabled]="adding()">
          <i class="bi bi-plus-lg"></i>
          <span>Adicionar</span>
        </button>
      </form>

      @if (shopping.loading()) {
        <div class="card card-padded">
          <p class="loading-text">Carregando lista...</p>
        </div>
      } @else if (shopping.items().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-cart3"></i>
          <p>Sua lista de compras está vazia. Adicione itens acima para a próxima ida ao mercado.</p>
        </div>
      } @else {
        <ul class="card shopping-list">
          @for (item of shopping.items(); track item.id) {
            <li class="shopping-row" [class.shopping-row--checked]="item.is_checked">
              <label class="item-check-area">
                <input
                  type="checkbox"
                  [checked]="item.is_checked"
                  (change)="toggle(item)"
                />
                <span class="item-name">{{ item.name }}</span>
              </label>

              <button
                type="button"
                class="btn btn-danger-ghost btn-icon delete-btn"
                aria-label="Excluir item"
                (click)="shopping.deleteItem(item.id)"
              >
                <i class="bi bi-trash3"></i>
              </button>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .shopping-page {
      max-width: 760px;
    }

    .page-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .page-title {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-strong);
      letter-spacing: -0.02em;
    }

    .page-subtitle {
      font-size: 0.875rem;
      color: var(--text-secondary);
      margin-top: 0.125rem;
    }

    .quick-add-card {
      padding: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.625rem;
    }

    .quick-input {
      flex: 1;
      min-height: 46px;
      font-size: 0.95rem;
    }

    .quick-btn {
      min-height: 46px;
      padding: 0 1.125rem;
      flex-shrink: 0;
    }

    .shopping-list {
      list-style: none;
      margin: 0;
      padding: 0;
      overflow: hidden;
    }

    .shopping-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.5rem 0.75rem;
      border-bottom: 1px solid var(--border-hairline);
      transition: opacity 200ms ease, background-color 150ms ease;

      &:last-child {
        border-bottom: none;
      }

      &--checked {
        opacity: 0.52;
        background-color: var(--bg-canvas);

        .item-name {
          text-decoration: line-through;
          color: var(--text-secondary);
        }
      }
    }

    .item-check-area {
      flex: 1;
      min-height: 44px;
      display: flex;
      align-items: center;
      gap: 0.875rem;
      cursor: pointer;
      padding: 0.25rem 0.25rem;

      input[type='checkbox'] {
        width: 22px;
        height: 22px;
        accent-color: var(--color-income);
        flex-shrink: 0;
        cursor: pointer;
      }
    }

    .item-name {
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--text-strong);
      word-break: break-word;
    }

    .delete-btn {
      width: 44px;
      height: 44px;
      flex-shrink: 0;
    }

    .loading-text {
      color: var(--text-secondary);
    }

    @media (max-width: 520px) {
      .quick-add-card {
        flex-direction: column;
        align-items: stretch;
      }
    }
  `,
})
export class ShoppingComponent implements OnInit {
  readonly shopping = inject(ShoppingService);
  private readonly fb = inject(FormBuilder);

  readonly adding = signal<boolean>(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
  });

  ngOnInit(): void {
    void this.shopping.loadItems();
  }

  async addItem(): Promise<void> {
    const name = this.form.controls.name.value.trim();
    if (!name) {
      return;
    }

    this.adding.set(true);
    try {
      const created = await this.shopping.addItem(name);
      if (created) {
        this.form.reset({ name: '' });
      }
    } finally {
      this.adding.set(false);
    }
  }

  async toggle(item: ShoppingItem): Promise<void> {
    await this.shopping.toggleItem(item);
  }
}
