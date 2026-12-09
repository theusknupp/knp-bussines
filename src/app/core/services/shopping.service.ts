import { computed, inject, Injectable, signal } from '@angular/core';
import { ShoppingItem } from '../models/finance.models';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class ShoppingService {
  private readonly supabase = inject(SupabaseService);

  private readonly rawItems = signal<ShoppingItem[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly items = computed(() => {
    const list = [...this.rawItems()];
    return list.sort((a, b) => {
      if (a.is_checked !== b.is_checked) {
        return a.is_checked ? 1 : -1;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  });

  readonly pendingCount = computed(
    () => this.rawItems().filter((item) => !item.is_checked).length
  );

  readonly checkedCount = computed(
    () => this.rawItems().filter((item) => item.is_checked).length
  );

  async loadItems(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('shopping_items')
        .select('*')
        .order('is_checked', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.rawItems.set((data ?? []) as ShoppingItem[]);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar lista de compras.');
    } finally {
      this.loading.set(false);
    }
  }

  async addItem(name: string): Promise<ShoppingItem | null> {
    const trimmed = name.trim();
    if (!trimmed) {
      return null;
    }

    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('shopping_items')
      .insert({ name: trimmed, is_checked: false })
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const created = data as ShoppingItem;
    this.rawItems.update((list) => [created, ...list]);
    return created;
  }

  async toggleItem(item: ShoppingItem): Promise<void> {
    const nextChecked = !item.is_checked;
    this.error.set(null);

    this.rawItems.update((list) =>
      list.map((row) =>
        row.id === item.id ? { ...row, is_checked: nextChecked } : row
      )
    );

    const { error } = await this.supabase.client
      .from('shopping_items')
      .update({ is_checked: nextChecked })
      .eq('id', item.id);

    if (error) {
      this.error.set(error.message);
      this.rawItems.update((list) =>
        list.map((row) =>
          row.id === item.id ? { ...row, is_checked: item.is_checked } : row
        )
      );
    }
  }

  async deleteItem(id: string): Promise<void> {
    this.error.set(null);
    const prev = this.rawItems();
    this.rawItems.update((list) => list.filter((item) => item.id !== id));

    const { error } = await this.supabase.client
      .from('shopping_items')
      .delete()
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      this.rawItems.set(prev);
    }
  }

  async clearChecked(): Promise<void> {
    const checkedIds = this.rawItems()
      .filter((item) => item.is_checked)
      .map((item) => item.id);

    if (checkedIds.length === 0) {
      return;
    }

    this.error.set(null);
    const prev = this.rawItems();
    this.rawItems.update((list) => list.filter((item) => !item.is_checked));

    const { error } = await this.supabase.client
      .from('shopping_items')
      .delete()
      .in('id', checkedIds);

    if (error) {
      this.error.set(error.message);
      this.rawItems.set(prev);
    }
  }
}
