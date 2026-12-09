import { computed, inject, Injectable, signal } from '@angular/core';
import {
  Category,
  CategoryPayload,
  DashboardSummary,
  Transaction,
  TransactionPayload,
} from '../models/finance.models';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class FinanceService {
  private readonly supabase = inject(SupabaseService);

  private readonly now = new Date();
  readonly selectedMonth = signal<number>(this.now.getMonth() + 1);
  readonly selectedYear = signal<number>(this.now.getFullYear());

  readonly categories = signal<Category[]>([]);
  readonly monthTransactions = signal<Transaction[]>([]);
  readonly allTransactions = signal<Transaction[]>([]);
  readonly fixedExpenses = signal<Transaction[]>([]);
  readonly summary = signal<DashboardSummary | null>(null);

  readonly loadingSummary = signal<boolean>(false);
  readonly loadingTransactions = signal<boolean>(false);
  readonly loadingCategories = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly incomeCategories = computed(() =>
    this.categories().filter((c) => c.type === 'income')
  );

  readonly expenseCategories = computed(() =>
    this.categories().filter((c) => c.type === 'expense')
  );

  setPeriod(month: number, year: number): void {
    this.selectedMonth.set(month);
    this.selectedYear.set(year);
  }

  async loadDashboardSummary(
    month = this.selectedMonth(),
    year = this.selectedYear()
  ): Promise<void> {
    this.loadingSummary.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client.rpc('get_dashboard_summary', {
        p_month: month,
        p_year: year,
      });

      if (error) {
        this.error.set(error.message);
        return;
      }

      if (data) {
        const raw = data as DashboardSummary;
        this.summary.set({
          ...raw,
          main_income: Number(raw.main_income ?? 0),
          main_expense: Number(raw.main_expense ?? 0),
          main_balance: Number(raw.main_balance ?? 0),
          prev_main_income: Number(raw.prev_main_income ?? 0),
          prev_main_expense: Number(raw.prev_main_expense ?? 0),
          prev_main_balance: Number(raw.prev_main_balance ?? 0),
          main_income_change_pct:
            raw.main_income_change_pct !== null && raw.main_income_change_pct !== undefined
              ? Number(raw.main_income_change_pct)
              : null,
          main_expense_change_pct:
            raw.main_expense_change_pct !== null && raw.main_expense_change_pct !== undefined
              ? Number(raw.main_expense_change_pct)
              : null,
          main_balance_change_pct:
            raw.main_balance_change_pct !== null && raw.main_balance_change_pct !== undefined
              ? Number(raw.main_balance_change_pct)
              : null,
          meal_income: Number(raw.meal_income ?? 0),
          meal_expense: Number(raw.meal_expense ?? 0),
          meal_balance: Number(raw.meal_balance ?? 0),
          total_yields: Number(raw.total_yields ?? 0),
          prev_total_yields: Number(raw.prev_total_yields ?? 0),
          yields_change_pct:
            raw.yields_change_pct !== null && raw.yields_change_pct !== undefined
              ? Number(raw.yields_change_pct)
              : null,
          expenses_by_category: (raw.expenses_by_category ?? []).map((item) => ({
            ...item,
            total: Number(item.total ?? 0),
          })),
        });
      }
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar resumo.');
    } finally {
      this.loadingSummary.set(false);
    }
  }

  async loadCategories(): Promise<void> {
    this.loadingCategories.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('categories')
        .select('*')
        .order('type', { ascending: true })
        .order('name', { ascending: true });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.categories.set((data ?? []) as Category[]);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar categorias.');
    } finally {
      this.loadingCategories.set(false);
    }
  }

  async createCategory(payload: CategoryPayload): Promise<Category | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('categories')
      .insert(payload)
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const created = data as Category;
    this.categories.update((list) =>
      [...list, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    );
    return created;
  }

  async updateCategory(id: string, payload: CategoryPayload): Promise<Category | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('categories')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const updated = data as Category;
    this.categories.update((list) =>
      list
        .map((c) => (c.id === id ? updated : c))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    );

    const syncCat = (tx: Transaction): Transaction =>
      tx.category_id === id
        ? {
            ...tx,
            category: {
              id: updated.id,
              name: updated.name,
              color: updated.color,
              icon: updated.icon,
            },
          }
        : tx;

    this.monthTransactions.update((list) => list.map(syncCat));
    this.allTransactions.update((list) => list.map(syncCat));
    this.fixedExpenses.update((list) => list.map(syncCat));
    await this.loadDashboardSummary();
    return updated;
  }

  async deleteCategory(id: string): Promise<boolean> {
    this.error.set(null);
    const { error } = await this.supabase.client
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      return false;
    }

    this.categories.update((list) => list.filter((c) => c.id !== id));
    const clearCat = (tx: Transaction): Transaction =>
      tx.category_id === id ? { ...tx, category_id: null, category: null } : tx;
    this.monthTransactions.update((list) => list.map(clearCat));
    this.allTransactions.update((list) => list.map(clearCat));
    this.fixedExpenses.update((list) => list.map(clearCat));
    await this.loadDashboardSummary();
    return true;
  }

  async loadMonthTransactions(
    month = this.selectedMonth(),
    year = this.selectedYear()
  ): Promise<void> {
    this.loadingTransactions.set(true);
    this.error.set(null);

    const { start, end } = this.getMonthBounds(month, year);

    try {
      const { data, error } = await this.supabase.client
        .from('transactions')
        .select('*, category:categories(id, name, color, icon)')
        .gte('date', start)
        .lt('date', end)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.monthTransactions.set(this.normalizeTransactions(data ?? []));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar transações.');
    } finally {
      this.loadingTransactions.set(false);
    }
  }

  async loadAllTransactions(): Promise<void> {
    this.loadingTransactions.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('transactions')
        .select('*, category:categories(id, name, color, icon)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.allTransactions.set(this.normalizeTransactions(data ?? []));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar histórico.');
    } finally {
      this.loadingTransactions.set(false);
    }
  }

  async loadFixedExpenses(): Promise<void> {
    this.loadingTransactions.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('transactions')
        .select('*, category:categories(id, name, color, icon)')
        .eq('is_fixed', true)
        .eq('type', 'expense')
        .order('amount', { ascending: false });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.fixedExpenses.set(this.normalizeTransactions(data ?? []));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar gastos fixos.');
    } finally {
      this.loadingTransactions.set(false);
    }
  }

  async createTransaction(payload: TransactionPayload): Promise<Transaction | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('transactions')
      .insert(payload)
      .select('*, category:categories(id, name, color, icon)')
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const created = this.normalizeTransactions([data])[0];
    const [txYear, txMonth] = created.date.split('-').map(Number);

    if (txYear !== this.selectedYear() || txMonth !== this.selectedMonth()) {
      this.setPeriod(txMonth, txYear);
    } else {
      this.monthTransactions.update((list) => [created, ...list]);
    }

    if (this.allTransactions().length > 0) {
      this.allTransactions.update((list) =>
        [created, ...list].sort((a, b) => b.date.localeCompare(a.date))
      );
    }

    if (created.is_fixed && created.type === 'expense' && this.fixedExpenses().length > 0) {
      this.fixedExpenses.update((list) =>
        [created, ...list].sort((a, b) => b.amount - a.amount)
      );
    }

    await Promise.all([
      this.loadMonthTransactions(this.selectedMonth(), this.selectedYear()),
      this.loadDashboardSummary(this.selectedMonth(), this.selectedYear()),
    ]);
    return created;
  }

  async updateTransaction(
    id: string,
    payload: TransactionPayload
  ): Promise<Transaction | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('transactions')
      .update(payload)
      .eq('id', id)
      .select('*, category:categories(id, name, color, icon)')
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const updated = this.normalizeTransactions([data])[0];
    const [txYear, txMonth] = updated.date.split('-').map(Number);
    if (txYear !== this.selectedYear() || txMonth !== this.selectedMonth()) {
      this.setPeriod(txMonth, txYear);
    }

    this.monthTransactions.update((list) =>
      list.map((t) => (t.id === id ? updated : t))
    );
    this.allTransactions.update((list) =>
      list.map((t) => (t.id === id ? updated : t))
    );
    this.fixedExpenses.update((list) => {
      const filtered = list.filter((t) => t.id !== id);
      if (updated.is_fixed && updated.type === 'expense') {
        return [updated, ...filtered].sort((a, b) => b.amount - a.amount);
      }
      return filtered;
    });

    await Promise.all([
      this.loadMonthTransactions(this.selectedMonth(), this.selectedYear()),
      this.loadDashboardSummary(this.selectedMonth(), this.selectedYear()),
    ]);
    return updated;
  }

  async deleteTransaction(id: string): Promise<boolean> {
    this.error.set(null);
    const { error } = await this.supabase.client
      .from('transactions')
      .delete()
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      return false;
    }

    this.monthTransactions.update((list) => list.filter((t) => t.id !== id));
    this.allTransactions.update((list) => list.filter((t) => t.id !== id));
    this.fixedExpenses.update((list) => list.filter((t) => t.id !== id));
    await this.loadDashboardSummary();
    return true;
  }

  private normalizeTransactions(rows: unknown[]): Transaction[] {
    return rows.map((row) => {
      const r = row as Transaction;
      return {
        ...r,
        amount: Number(r.amount),
      };
    });
  }

  private getMonthBounds(month: number, year: number): { start: string; end: string } {
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const end = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
    return { start, end };
  }
}
