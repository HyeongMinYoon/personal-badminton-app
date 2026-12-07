import { describe, expect, it } from 'vitest';
import { HOLIDAY_YEARS, holidayName, isRedDay, isSunday } from './holidays';

const countIn = (year: number) => {
  let n = 0;
  for (let m = 1; m <= 12; m++)
    for (let d = 1; d <= 31; d++) {
      if (holidayName(`${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)) n++;
    }
  return n;
};

describe('공휴일', () => {
  it('2026년은 22일, 2027년은 24일', () => {
    expect(HOLIDAY_YEARS).toEqual([2026, 2027]);
    expect(countIn(2026)).toBe(22);
    expect(countIn(2027)).toBe(24);
  });

  it('평일 공휴일과 대체공휴일을 찾는다', () => {
    expect(holidayName('2026-12-25')).toBe('성탄절');
    expect(holidayName('2026-10-09')).toBe('한글날');
    expect(holidayName('2026-10-05')).toBe('대체공휴일(개천절)');
    expect(holidayName('2026-08-17')).toBe('대체공휴일(광복절)');
    expect(holidayName('2027-02-09')).toBe('대체공휴일(설날)');
    expect(holidayName('2027-12-27')).toBe('대체공휴일(성탄절)');
    expect(holidayName('2026-12-24')).toBeNull();
  });

  it('대체공휴일 대상이 아닌 현충일에는 대체일이 없다', () => {
    expect(holidayName('2026-06-06')).toBe('현충일');
    expect(holidayName('2026-06-08')).toBeNull();
    expect(holidayName('2027-06-07')).toBeNull();
  });

  it('대체공휴일은 모두 평일이다', () => {
    for (const year of HOLIDAY_YEARS)
      for (let m = 1; m <= 12; m++)
        for (let d = 1; d <= 31; d++) {
          const iso = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          if (holidayName(iso)?.startsWith('대체공휴일')) {
            const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
            expect(day, iso).toBeGreaterThanOrEqual(1);
            expect(day, iso).toBeLessThanOrEqual(5);
          }
        }
  });

  it('일요일과 공휴일은 빨간 날, 그 밖의 토요일과 평일은 아니다', () => {
    expect(isSunday('2026-12-06')).toBe(true);
    expect(isRedDay('2026-12-06')).toBe(true);
    expect(isRedDay('2026-12-25')).toBe(true);
    expect(isRedDay('2026-12-05')).toBe(false);
    expect(isRedDay('2026-12-23')).toBe(false);
    expect(isRedDay('2028-12-25')).toBe(false); // 표에 없는 연도는 일요일만
    expect(isRedDay('2028-12-24')).toBe(true);
  });
});
