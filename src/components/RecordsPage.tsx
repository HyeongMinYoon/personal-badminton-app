import type { ReactNode } from 'react';
import type { PlaceMonthStats } from '../lib/stats';
import { ChevronDown } from './icons';
import { StatCards, type StatSort } from './StatCards';

/** 기록 화면에서 보는 연·월 */
export interface RecordsPeriod {
  year: number;
  month: number;
}

interface Props {
  /** 고를 수 있는 장소(기본 장소와 지금까지 기록한 장소. 에이원은 기록이 있을 때만) */
  places: string[];
  /** 고른 장소. 아직 고르지 않았으면 null */
  place: string | null;
  onPlaceChange: (place: string) => void;
  /** 고를 수 있는 연도(오름차순) */
  years: number[];
  period: RecordsPeriod;
  onPeriodChange: (period: RecordsPeriod) => void;
  /** 고른 장소와 연·월의 경기 집계. 장소를 고르지 않았으면 null */
  stats: PlaceMonthStats | null;
  /** 파트너 표와 상대 표를 줄 세우는 기준 */
  sort: StatSort;
  onSortChange: (sort: StatSort) => void;
}

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/**
 * 기록 화면. 상단에서 장소를 먼저 고르고, 장소를 고르면 그 아래에서 연도와 월을 고른다.
 * 고른 조건의 게임 경기를 분석한 카드를 그 아래에 보여준다.
 */
export function RecordsPage({ places, place, onPlaceChange, years, period, onPeriodChange, stats, sort, onSortChange }: Props) {
  return (
    <div className="page">
      <h1 className="page__title">기록</h1>
      <SelectBox label="장소" value={place ?? ''} empty={!place} onChange={onPlaceChange}>
        <option value="" disabled>
          장소 선택
        </option>
        {places.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </SelectBox>
      {place && (
        <div className="records__period">
          <SelectBox label="연도" value={String(period.year)} onChange={(v) => onPeriodChange({ ...period, year: Number(v) })}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </SelectBox>
          <SelectBox label="월" value={String(period.month)} onChange={(v) => onPeriodChange({ ...period, month: Number(v) })}>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}월
              </option>
            ))}
          </SelectBox>
        </div>
      )}
      {stats && <StatCards stats={stats} sort={sort} onSortChange={onSortChange} />}
    </div>
  );
}

/** 이름표가 안쪽 위에 있는 선택 상자. 휴대폰의 기본 선택 화면을 쓰도록 select를 그대로 두고 모양만 바꾼다. */
function SelectBox({
  label,
  value,
  empty = false,
  onChange,
  children,
}: {
  label: string;
  value: string;
  /** 아직 고른 값이 없으면 글자를 옅게 표시한다. */
  empty?: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="place-select">
      <span className="place-select__label">{label}</span>
      <select className={`place-select__input${empty ? ' place-select__input--empty' : ''}`} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <span className="place-select__icon">
        <ChevronDown />
      </span>
    </label>
  );
}
