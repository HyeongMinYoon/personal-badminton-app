import { describe, expect, it } from 'vitest';
import { addMonths, careerLabel, daysBetween, defaultStartDate, formatKoreanDate, monthGrid, parseISODate } from './date';

describe('구력', () => {
  it('입문 당일은 D+0, 다음 날은 D+1', () => {
    expect(careerLabel('2025-08-21', '2025-08-21')).toBe('D+0');
    expect(careerLabel('2025-08-21', '2025-08-22')).toBe('D+1');
  });

  it('해와 윤일을 넘겨도 날짜 수로 센다', () => {
    expect(careerLabel('2025-08-21', '2026-12-23')).toBe('D+489');
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
    expect(daysBetween('2025-02-28', '2025-03-01')).toBe(1);
  });

  it('입문일이 미래면 D-숫자', () => {
    expect(careerLabel('2025-08-21', '2025-08-18')).toBe('D-3');
  });

  it('기본 입문일은 오늘 이전의 가장 최근 8월 21일', () => {
    expect(defaultStartDate('2026-12-07')).toBe('2026-08-21');
    expect(defaultStartDate('2026-08-21')).toBe('2026-08-21');
    expect(defaultStartDate('2026-08-20')).toBe('2025-08-21');
  });
});

describe('parseISODate', () => {
  it('존재하지 않는 날짜와 다른 형식은 거부한다', () => {
    expect(parseISODate('2026-02-29')).toBeNull();
    expect(parseISODate('2026-2-9')).toBeNull();
    expect(parseISODate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
  });
});

describe('monthGrid', () => {
  it('2026년 12월은 화요일에 시작하는 5주', () => {
    const weeks = monthGrid(2026, 12);
    expect(weeks).toHaveLength(5);
    expect(weeks[0].map((c) => c.iso)).toEqual([
      '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05',
    ]);
    expect(weeks[0].map((c) => c.inMonth)).toEqual([false, false, true, true, true, true, true]);
    expect(weeks[4][6]).toEqual({ iso: '2027-01-02', day: 2, inMonth: false });
  });

  it('주 수는 달에 따라 4~6주', () => {
    expect(monthGrid(2026, 2)).toHaveLength(4); // 일요일 시작, 28일
    expect(monthGrid(2026, 8)).toHaveLength(6); // 토요일 시작, 31일
    for (const week of monthGrid(2026, 8)) expect(week).toHaveLength(7);
  });
});

describe('addMonths', () => {
  it('해를 넘겨 이동한다', () => {
    expect(addMonths(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths(2026, 6, -18)).toEqual({ year: 2024, month: 12 });
  });
});

describe('formatKoreanDate', () => {
  it('월, 일, 요일을 표시한다', () => {
    expect(formatKoreanDate('2026-12-10')).toBe('12월 10일 (목)');
  });
});
