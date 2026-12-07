import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { TYPE_LABEL, type ActivityType } from '../lib/activities';
import { formatKoreanDate, monthGrid, WEEKDAYS, type ISODate } from '../lib/date';
import { swipeDirection } from '../lib/swipe';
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

/** 밀기 직후 같은 손가락 동작에서 따라오는 누르기를 무시하는 시간(ms). 손가락을 새로 대면 바로 해제한다. */
const CLICK_SUPPRESS_MS = 400;

/**
 * 월간 달력. 활동이 있는 날짜에는 종류별 색 점과 글자를 띠로 표시한다.
 * 달력 영역을 왼쪽으로 밀면 다음 달, 오른쪽으로 밀면 이전 달로 이동한다.
 */
export function Calendar({ year, month, today, selected, types, onPrev, onNext, onSelect }: Props) {
  const weeks = monthGrid(year, month);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const swipedAt = useRef(-Infinity);

  // 손가락과 펜만 밀기로 다룬다. 두 번째 손가락이 닿으면(확대 동작 등) 추적을 그만둔다.
  const onPointerDown = (e: PointerEvent) => {
    // 새로 시작한 누르기는 직전 밀기와 무관하므로 무시 대상에서 뺀다.
    swipedAt.current = -Infinity;
    touch.current = e.pointerType !== 'mouse' && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  };
  const onPointerUp = (e: PointerEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || start.id !== e.pointerId) return;
    const direction = swipeDirection(e.clientX - start.x, e.clientY - start.y);
    if (!direction) return;
    swipedAt.current = e.timeStamp;
    if (direction === 'next') onNext();
    else onPrev();
  };
  // 세로 스크롤이 시작되면 브라우저가 pointercancel을 보내므로 밀기로 처리하지 않는다.
  const onPointerCancel = () => {
    touch.current = null;
  };
  // 밀기가 끝난 자리의 날짜나 버튼이 함께 눌리지 않게 한다.
  const onClickCapture = (e: MouseEvent) => {
    if (e.timeStamp - swipedAt.current < CLICK_SUPPRESS_MS) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <section
      className="calendar"
      aria-label="월간 달력"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={onClickCapture}
    >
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
