import { TYPE_LABEL, type ActivityType } from '../lib/activities';
import { formatKoreanDate, monthGrid, WEEKDAYS, type ISODate } from '../lib/date';
import { ChevronLeft, ChevronRight } from './icons';

interface Props {
  year: number;
  /** 1~12 */
  month: number;
  today: ISODate;
  selected: ISODate | null;
  types: Map<ISODate, ActivityType[]>;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (date: ISODate) => void;
}

/** 월간 달력. 활동이 있는 날짜에는 종류별 색 점과 글자를 띠로 표시한다. */
export function Calendar({ year, month, today, selected, types, onPrev, onNext, onSelect }: Props) {
  const weeks = monthGrid(year, month);
  return (
    <section className="calendar" aria-label="월간 달력">
      <div className="calendar__bar">
        <button className="icon-btn" type="button" aria-label="이전 달" onClick={onPrev}>
          <ChevronLeft />
        </button>
        <h2 className="calendar__title" aria-live="polite">
          {year}년 {month}월
        </h2>
        <button className="icon-btn" type="button" aria-label="다음 달" onClick={onNext}>
          <ChevronRight />
        </button>
      </div>
      <div className="calendar__weekdays" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="calendar__grid">
        {weeks.flat().map((cell) => {
          const dayTypes = types.get(cell.iso) ?? [];
          const labels = dayTypes.map((t) => TYPE_LABEL[t]).join('·');
          const className = [
            'day',
            cell.inMonth ? '' : 'day--out',
            cell.iso === today ? 'day--today' : '',
            cell.iso === selected ? 'day--selected' : '',
          ].join(' ');
          return (
            <button
              key={cell.iso}
              type="button"
              className={className}
              aria-label={formatKoreanDate(cell.iso) + (labels ? `, ${labels}` : '')}
              aria-current={cell.iso === today ? 'date' : undefined}
              onClick={() => onSelect(cell.iso)}
            >
              <span className="day__num">{cell.day}</span>
              {dayTypes.map((t) => (
                <span key={t} className={`bar bar--${t}`}>
                  <span className={`dot dot--${t}`} />
                  {TYPE_LABEL[t]}
                </span>
              ))}
            </button>
          );
        })}
      </div>
    </section>
  );
}
