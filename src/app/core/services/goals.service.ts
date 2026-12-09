import { inject, Injectable, signal } from '@angular/core';
import {
  Goal,
  GoalDeposit,
  GoalDepositPayload,
  GoalPayload,
} from '../models/finance.models';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class GoalsService {
  private readonly supabase = inject(SupabaseService);

  readonly goals = signal<Goal[]>([]);
  readonly depositsByGoal = signal<Record<string, GoalDeposit[]>>({});
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  async loadGoals(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('goals')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.goals.set(
        (data ?? []).map((g) => ({
          ...(g as Goal),
          target_amount: Number((g as Goal).target_amount),
          current_amount: Number((g as Goal).current_amount),
        }))
      );
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Erro ao carregar metas.');
    } finally {
      this.loading.set(false);
    }
  }

  async createGoal(payload: GoalPayload): Promise<Goal | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('goals')
      .insert(payload)
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const goal = data as Goal;
    const normalized: Goal = {
      ...goal,
      target_amount: Number(goal.target_amount),
      current_amount: Number(goal.current_amount),
    };

    this.goals.update((list) => [normalized, ...list]);
    return normalized;
  }

  async deleteGoal(goalId: string): Promise<boolean> {
    this.error.set(null);
    const { error } = await this.supabase.client
      .from('goals')
      .delete()
      .eq('id', goalId);

    if (error) {
      this.error.set(error.message);
      return false;
    }

    this.goals.update((list) => list.filter((g) => g.id !== goalId));
    this.depositsByGoal.update((map) => {
      const copy = { ...map };
      delete copy[goalId];
      return copy;
    });
    return true;
  }

  async loadDepositsForGoal(goalId: string): Promise<void> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('goal_deposits')
      .select('*')
      .eq('goal_id', goalId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      this.error.set(error.message);
      return;
    }

    const deposits = (data ?? []).map((d) => ({
      ...(d as GoalDeposit),
      amount: Number((d as GoalDeposit).amount),
    }));

    this.depositsByGoal.update((map) => ({
      ...map,
      [goalId]: deposits,
    }));
  }

  async addDeposit(payload: GoalDepositPayload): Promise<GoalDeposit | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('goal_deposits')
      .insert(payload)
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const deposit: GoalDeposit = {
      ...(data as GoalDeposit),
      amount: Number((data as GoalDeposit).amount),
    };

    await Promise.all([
      this.loadGoals(),
      this.loadDepositsForGoal(payload.goal_id),
    ]);

    return deposit;
  }

  async deleteDeposit(deposit: GoalDeposit): Promise<boolean> {
    this.error.set(null);
    const { error } = await this.supabase.client
      .from('goal_deposits')
      .delete()
      .eq('id', deposit.id);

    if (error) {
      this.error.set(error.message);
      return false;
    }

    await Promise.all([
      this.loadGoals(),
      this.loadDepositsForGoal(deposit.goal_id),
    ]);

    return true;
  }
}
