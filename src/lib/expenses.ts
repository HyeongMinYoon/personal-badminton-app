import type { ISODate } from './date';

/** 첫 버전의 지출 항목. 화면에 표시하는 순서와 같다. */
export const EXPENSE_CATEGORIES = ['lesson', 'club', 'court', 'tournament', 'gear'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  lesson: '레슨비',
  club: '클럽 회비',
  court: '코트비',
  tournament: '대회 참가비',
  gear: '장비·소모품',
};

/** 결제 한 건. 합계는 활동 날짜가 아니라 결제일(date)을 기준으로 계산한다. */
export interface Expense {
  id: string;
  /** 결제일 */
  date: ISODate;
  /** 금액(원). 1 이상의 정수 */
  amount: number;
  category: ExpenseCategory;
  memo: string;
  /** 연결한 활동의 id. 단독으로 저장한 지출은 null */
  activityId: string | null;
  createdAt: string;
}

export interface ExpenseInput {
  date: ISODate;
  amount: number;
  category: ExpenseCategory;
  memo: string;
}

/** 입력할 수 있는 가장 큰 금액(원). */
export const MAX_AMOUNT = 99_999_999;

export function isExpenseCategory(v: unknown): v is ExpenseCategory {
  return typeof v === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(v);
}

/** 입력한 글자를 금액으로 읽는다. 쉼표와 공백은 무시하고, 1 이상 MAX_AMOUNT 이하의 정수가 아니면 null */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/[,\s]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const n = Number(digits);
  return n >= 1 && n <= MAX_AMOUNT ? n : null;
}

/** 세 자리마다 쉼표를 넣은 금액. 예: 304,000 */
export function formatWon(n: number): string {
  return n.toLocaleString('ko-KR');
}

/** 막대 위에 쓰는 짧은 금액. 1만 원 이상은 만 단위 소수 한 자리. 예: 30.4만 */
export function shortWon(n: number): string {
  if (n < 10_000) return formatWon(n);
  const man = Math.round(n / 1000) / 10;
  return `${Number.isInteger(man) ? man : man.toFixed(1)}만`;
}

export function createExpense(input: ExpenseInput, now: Date = new Date()): Expense {
  const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return { id, ...input, memo: input.memo.trim(), activityId: null, createdAt: now.toISOString() };
}

export function updateExpense(list: readonly Expense[], id: string, input: ExpenseInput): Expense[] {
  return list.map((e) => (e.id === id ? { ...e, ...input, memo: input.memo.trim() } : e));
}

export function removeExpense(list: readonly Expense[], id: string): Expense[] {
  return list.filter((e) => e.id !== id);
}

const yearOf = (e: Expense) => Number(e.date.slice(0, 4));
const monthOf = (e: Expense) => Number(e.date.slice(5, 7));

/** 해당 연도의 1~12월 합계. 배열의 0번이 1월이다. */
export function monthlyTotals(list: readonly Expense[], year: number): number[] {
  const totals = Array<number>(12).fill(0);
  for (const e of list) if (yearOf(e) === year) totals[monthOf(e) - 1] += e.amount;
  return totals;
}

/** 해당 월의 항목별 합계. EXPENSE_CATEGORIES 순서이며 지출이 없는 항목은 0이다. */
export function categoryTotals(
  list: readonly Expense[],
  year: number,
  month: number,
): { category: ExpenseCategory; total: number }[] {
  const sums = new Map<ExpenseCategory, number>();
  for (const e of list) {
    if (yearOf(e) === year && monthOf(e) === month) sums.set(e.category, (sums.get(e.category) ?? 0) + e.amount);
  }
  return EXPENSE_CATEGORIES.map((category) => ({ category, total: sums.get(category) ?? 0 }));
}

/** 해당 월의 지출을 최근 결제일부터 돌려준다. 같은 날은 나중에 적은 것이 먼저다. */
export function expensesIn(list: readonly Expense[], year: number, month: number): Expense[] {
  return list
    .filter((e) => yearOf(e) === year && monthOf(e) === month)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}
