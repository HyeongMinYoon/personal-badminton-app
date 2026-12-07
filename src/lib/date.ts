/** 기기 현지 달력 날짜. 형식은 'YYYY-MM-DD'. */
export type ISODate = string;

const DAY_MS = 86_400_000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

export function isoFromParts(year: number, month: number, day: number): ISODate {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Date 객체의 현지 연·월·일을 ISODate로 바꾼다. */
export function toISODate(d: Date): ISODate {
  return isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** 실제로 존재하는 날짜일 때만 연·월·일을 돌려준다. */
export function parseISODate(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  const t = new Date(Date.UTC(year, month - 1, day));
  if (t.getUTCFullYear() !== year || t.getUTCMonth() !== month - 1 || t.getUTCDate() !== day) return null;
  return { year, month, day };
}

/** 달력 날짜를 UTC 자정 기준 일 번호로 바꾼다. 시간대와 서머타임의 영향을 받지 않는다. */
function dayNumber(iso: ISODate): number {
  const p = parseISODate(iso);
  if (!p) throw new Error(`잘못된 날짜: ${iso}`);
  return Date.UTC(p.year, p.month - 1, p.day) / DAY_MS;
}

function isoFromDayNumber(n: number): ISODate {
  const t = new Date(n * DAY_MS);
  return isoFromParts(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** from에서 to까지 지난 날짜 수. 같은 날이면 0, 다음 날이면 1. */
export function daysBetween(from: ISODate, to: ISODate): number {
  return dayNumber(to) - dayNumber(from);
}

/** 구력 표시. 입문 당일은 D+0, 다음 날은 D+1. 입문일이 미래면 D-숫자. */
export function careerLabel(startDate: ISODate, today: ISODate): string {
  const n = daysBetween(startDate, today);
  return n >= 0 ? `D+${n}` : `D${n}`;
}

/** 입문일 입력의 기본값: 오늘 이전의 가장 최근 8월 21일. 연도는 사용자가 확인한다. */
export function defaultStartDate(today: ISODate): ISODate {
  const year = Number(today.slice(0, 4));
  const thisYear = isoFromParts(year, 8, 21);
  return thisYear <= today ? thisYear : isoFromParts(year - 1, 8, 21);
}

export interface DayCell {
  iso: ISODate;
  day: number;
  /** 표시 중인 달에 속하는 날짜인지 여부 */
  inMonth: boolean;
}

/**
 * 한 달을 일요일 시작 주 단위로 나눈다. month는 1~12.
 * 첫 주와 마지막 주의 빈 칸은 이전 달과 다음 달 날짜로 채운다.
 */
export function monthGrid(year: number, month: number): DayCell[][] {
  const first = Date.UTC(year, month - 1, 1) / DAY_MS;
  const leading = new Date(first * DAY_MS).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weekCount = Math.ceil((leading + daysInMonth) / 7);
  const weeks: DayCell[][] = [];
  for (let w = 0; w < weekCount; w++) {
    const week: DayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const offset = w * 7 + d - leading;
      const iso = isoFromDayNumber(first + offset);
      week.push({ iso, day: Number(iso.slice(8)), inMonth: offset >= 0 && offset < daysInMonth });
    }
    weeks.push(week);
  }
  return weeks;
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12 + 12) % 12 + 1 };
}

/** '12월 10일 (목)' */
export function formatKoreanDate(iso: ISODate): string {
  const p = parseISODate(iso);
  if (!p) return iso;
  const weekday = WEEKDAYS[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()];
  return `${p.month}월 ${p.day}일 (${weekday})`;
}

/** '2025.08.21' */
export function formatDotDate(iso: ISODate): string {
  return iso.replaceAll('-', '.');
}

export { WEEKDAYS };
