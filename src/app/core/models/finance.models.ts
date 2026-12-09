export type WalletType = 'main' | 'meal';
export type TransactionType = 'income' | 'expense';
export type GoalDepositType = 'aporte' | 'rendimento';

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  created_at: string;
}

export interface CategoryPayload {
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}

export interface CategorySummary {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: string | null;
  wallet: WalletType;
  description: string;
  amount: number;
  type: TransactionType;
  date: string;
  is_fixed: boolean;
  fixed_end_date: string | null;
  created_at: string;
  category?: CategorySummary | null;
}

export interface TransactionPayload {
  category_id: string | null;
  wallet: WalletType;
  description: string;
  amount: number;
  type: TransactionType;
  date: string;
  is_fixed: boolean;
  fixed_end_date: string | null;
}

export interface ExpenseByCategory {
  category_id: string | null;
  name: string;
  color: string;
  icon: string;
  total: number;
}

export interface DashboardSummary {
  month: number;
  year: number;
  main_income: number;
  main_expense: number;
  main_balance: number;
  prev_main_income: number;
  prev_main_expense: number;
  prev_main_balance: number;
  main_income_change_pct: number | null;
  main_expense_change_pct: number | null;
  main_balance_change_pct: number | null;
  meal_income: number;
  meal_expense: number;
  meal_balance: number;
  total_yields: number;
  prev_total_yields: number;
  yields_change_pct: number | null;
  expenses_by_category: ExpenseByCategory[];
}

export interface Goal {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  created_at: string;
}

export interface GoalPayload {
  name: string;
  target_amount: number;
  deadline: string | null;
}

export interface GoalDeposit {
  id: string;
  goal_id: string;
  user_id: string;
  amount: number;
  type: GoalDepositType;
  date: string;
  notes: string | null;
  created_at: string;
}

export interface GoalDepositPayload {
  goal_id: string;
  amount: number;
  type: GoalDepositType;
  date: string;
  notes: string | null;
}

export interface ShoppingItem {
  id: string;
  user_id: string;
  name: string;
  is_checked: boolean;
  created_at: string;
}

export interface MonthlyHistoryGroup {
  key: string;
  year: number;
  month: number;
  label: string;
  income: number;
  expense: number;
  balance: number;
  transactions: Transaction[];
}
