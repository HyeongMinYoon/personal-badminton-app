import { describe, expect, it } from 'vitest';
import {
  categoryTotals,
  createExpense,
  expensesIn,
  formatWon,
  monthlyTotals,
  parseAmount,
  removeExpense,
  shortWon,
  updateExpense,
  type Expense,
} from './expenses';

const at = (s: number) => new Date(Date.UTC(2026, 11, 1, 0, 0, s));
const list: Expense[] = [
  createExpense({ date: '2026-12-01', amount: 160000, category: 'lesson', memo: '12월 레슨' }, at(0)),
  createExpense({ date: '2026-12-01', amount: 50000, category: 'club', memo: '' }, at(1)),
  createExpense({ date: '2026-12-05', amount: 12000, category: 'court', memo: '에이원' }, at(2)),
  createExpense({ date: '2026-12-19', amount: 10000, category: 'court', memo: '' }, at(3)),
  createExpense({ date: '2026-12-12', amount: 35000, category: 'tournament', memo: '1월 대회' }, at(4)),
  createExpense({ date: '2026-11-20', amount: 28000, category: 'gear', memo: '셔틀콕' }, at(5)),
  createExpense({ date: '2027-01-03', amount: 9000, category: 'gear', memo: '그립' }, at(6)),
];

describe('금액', () => {
  it('쉼표가 있어도 1 이상의 정수만 읽는다', () => {
    expect(parseAmount('12,000')).toBe(12000);
    expect(parseAmount(' 9000 ')).toBe(9000);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('1.5')).toBeNull();
    expect(parseAmount('-3000')).toBeNull();
    expect(parseAmount('100000000')).toBeNull();
  });

  it('금액을 표시한다', () => {
    expect(formatWon(304000)).toBe('304,000');
    expect(shortWon(304000)).toBe('30.4만');
    expect(shortWon(250000)).toBe('25만');
    expect(shortWon(9000)).toBe('9,000');
  });
});

describe('합계', () => {
  it('월별 합계는 결제일의 연·월로 계산한다', () => {
    const totals = monthlyTotals(list, 2026);
    expect(totals[11]).toBe(267000);
    expect(totals[10]).toBe(28000);
    expect(totals.slice(0, 10).every((t) => t === 0)).toBe(true);
    expect(monthlyTotals(list, 2027)[0]).toBe(9000);
  });

  it('월별 합계를 모두 더하면 그 해에 결제한 금액의 합이다', () => {
    const sum = monthlyTotals(list, 2026).reduce((a, b) => a + b, 0);
    expect(sum).toBe(160000 + 50000 + 12000 + 10000 + 35000 + 28000);
  });

  it('항목별 합계는 정해진 순서로, 없는 항목은 0으로 돌려준다', () => {
    expect(categoryTotals(list, 2026, 12)).toEqual([
      { category: 'lesson', total: 160000 },
      { category: 'club', total: 50000 },
      { category: 'court', total: 22000 },
      { category: 'tournament', total: 35000 },
      { category: 'gear', total: 0 },
    ]);
  });

  it('월 내역은 최근 결제일부터 보여준다', () => {
    expect(expensesIn(list, 2026, 12).map((e) => e.date)).toEqual([
      '2026-12-19',
      '2026-12-12',
      '2026-12-05',
      '2026-12-01',
      '2026-12-01',
    ]);
    expect(expensesIn(list, 2026, 12)[3].category).toBe('club');
    expect(expensesIn(list, 2026, 10)).toEqual([]);
  });
});

describe('수정과 삭제', () => {
  it('결제일을 바꾸면 합계가 바뀐 달로 옮겨간다', () => {
    const target = list[4];
    const next = updateExpense(list, target.id, { date: '2026-11-30', amount: 35000, category: 'tournament', memo: ' 1월 대회 ' });
    expect(next).toHaveLength(list.length);
    expect(monthlyTotals(next, 2026)[11]).toBe(232000);
    expect(monthlyTotals(next, 2026)[10]).toBe(63000);
    expect(next[4].memo).toBe('1월 대회');
  });

  it('삭제하면 합계에서 빠진다', () => {
    const next = removeExpense(list, list[0].id);
    expect(next).toHaveLength(list.length - 1);
    expect(monthlyTotals(next, 2026)[11]).toBe(107000);
  });
});
