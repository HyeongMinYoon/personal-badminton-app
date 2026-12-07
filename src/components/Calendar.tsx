import { memo, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { TYPE_LABEL, type Activity } from '../lib/activities';
import { addMonths, formatKoreanDate, monthGrid, WEEKDAYS, type ISODate } from '../lib/date';
import { holidayName, isRedDay } from '../lib/holidays';
import { dragAxis, releaseStep, type DragAxis, type MonthStep } from '../lib/swipe';
import { ChevronLeft, ChevronRight } from './icons';

interface Props {
  year: number;
  /** 1~12 */
  month: number;
  today: ISODate;
  selected: ISODate | null;
  /** 날짜별 활동(만든 순서) */
  activities: Map<ISODate, Activity[]>;
  /** 1이면 다음 달, -1이면 이전 달로 이동 */
  onShift: (step: 1 | -1) => void;
  onSelect: (date: ISODate) => void;
}

/** 손을 뗀 뒤 달력이 자리 잡는 데 걸리는 시간(ms). */
const SETTLE_MS = 220;
/** 밀기 직후 같은 손가락 동작에서 따라오는 누르기를 무시하는 시간(ms). 손가락을 새로 대면 바로 해제한다. */
const CLICK_SUPPRESS_MS = 400;
/** 손을 떼기 직전 이 시간(ms) 동안의 이동으로 속도를 잰다. */
const VELOCITY_WINDOW_MS = 100;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface GridProps {
  year: number;
  month: number;
  today: ISODate;
  selected: ISODate | null;
  activities: Map<ISODate, Activity[]>;
  onSelect: (date: ISODate) => void;
}

/** 한 달 치 날짜 칸. 활동이 있는 날짜에는 활동 한 건마다 종류별 색 점과 글자를 띠 한 줄로 표시한다. */
const MonthGrid = memo(function MonthGrid({ year, month, today, selected, activities, onSelect }: GridProps) {
  return (
    <div className="calendar__grid">
      {monthGrid(year, month)
        .flat()
        .map((cell) => {
          const dayActivities = activities.get(cell.iso) ?? [];
          const holiday = holidayName(cell.iso);
          const details = [holiday, dayActivities.map((a) => TYPE_LABEL[a.type]).join('·')].filter(Boolean).join(', ');
          const className = [
            'day',
            cell.inMonth ? '' : 'day--out',
            isRedDay(cell.iso) ? 'day--red' : '',
            cell.iso === today ? 'day--today' : '',
            cell.iso === selected ? 'day--selected' : '',
          ].join(' ');
          return (
            <button
              key={cell.iso}
              type="button"
              className={className}
              aria-label={formatKoreanDate(cell.iso) + (details ? `, ${details}` : '')}
              aria-current={cell.iso === today ? 'date' : undefined}
              onClick={() => onSelect(cell.iso)}
            >
              <span className="day__num">{cell.day}</span>
              {dayActivities.map((a) => (
                <span key={a.id} className={`bar bar--${a.type}`}>
                  <span className={`dot dot--${a.type}`} />
                  {TYPE_LABEL[a.type]}
                </span>
              ))}
            </button>
          );
        })}
    </div>
  );
});

/**
 * 월간 달력. 이전 달·현재 달·다음 달을 가로로 나란히 두고 가운데만 보여준다.
 * 달력을 좌우로 끌면 손가락을 따라 움직이고, 손을 떼면 넘길 달이나 현재 달에 자리 잡는다.
 * 왼쪽으로 밀면 다음 달, 오른쪽으로 밀면 이전 달이다. 화살표 버튼도 같은 방향으로 움직인다.
 */
export function Calendar({ year, month, today, selected, activities, onShift, onSelect }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; axis: DragAxis | null; samples: { t: number; x: number }[] } | null>(null);
  /** 자리 잡는 움직임이 진행 중이면 그 목표. 멈춰 있으면 null */
  const pending = useRef<MonthStep | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const swipedAt = useRef(-Infinity);
  /** 자리 잡는 동안 제목에 미리 보여줄 이동 방향 */
  const [heading, setHeading] = useState<MonthStep>(0);

  // 끄는 동안에는 화면을 다시 그리지 않고 가로 위치만 직접 바꾼다. px는 가운데 달 기준 이동량이다.
  const moveTrack = (px: number, animate: boolean) => {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = animate ? `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)` : 'none';
    el.style.transform = `translate3d(calc(-100% + ${px}px), 0, 0)`;
  };

  // 진행 중인 움직임을 끝내고, 달을 넘기기로 했으면 실제로 넘긴다.
  // 달 변경과 위치 초기화를 같은 화면 갱신에 넣어 깜빡임을 막는다.
  const finish = () => {
    const step = pending.current;
    if (step === null) return;
    pending.current = null;
    window.clearTimeout(timer.current);
    flushSync(() => {
      setHeading(0);
      if (step !== 0) onShift(step);
    });
    moveTrack(0, false);
  };

  const settle = (step: MonthStep) => {
    const width = viewportRef.current?.clientWidth ?? 0;
    pending.current = step;
    if (prefersReducedMotion() || width === 0) {
      finish();
      return;
    }
    setHeading(step);
    // 초기화한 위치가 먼저 반영된 뒤에 움직임이 시작되도록 배치를 한 번 읽는다.
    void trackRef.current?.offsetWidth;
    moveTrack(-step * width, true);
    timer.current = window.setTimeout(finish, SETTLE_MS + 40);
  };

  const go = (step: 1 | -1) => {
    finish();
    settle(step);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // 달마다 주 수가 달라 높이가 다르다. 보이는 영역의 높이를 가운데 달에 맞춘다.
  useLayoutEffect(() => {
    const panel = currentRef.current, viewport = viewportRef.current;
    if (!panel || !viewport) return;
    const apply = () => {
      viewport.style.height = `${panel.offsetHeight}px`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [year, month]);

  // 손가락과 펜만 끌기로 다룬다. 두 번째 손가락이 닿으면(확대 동작 등) 추적을 그만둔다.
  const onPointerDown = (e: PointerEvent) => {
    // 새로 시작한 누르기는 직전 밀기와 무관하므로 무시 대상에서 뺀다.
    swipedAt.current = -Infinity;
    if (e.pointerType === 'mouse' || !e.isPrimary) {
      drag.current = null;
      return;
    }
    finish();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, samples: [{ t: e.timeStamp, x: e.clientX }] };
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (d.axis === null) {
      d.axis = dragAxis(dx, e.clientY - d.y);
      // 세로 움직임은 브라우저 스크롤에 맡긴다.
      if (d.axis === 'y') drag.current = null;
    }
    if (d.axis !== 'x') return;
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0].t > VELOCITY_WINDOW_MS) d.samples.shift();
    if (!prefersReducedMotion()) moveTrack(dx, false);
  };

  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || d.axis !== 'x') return;
    const first = d.samples[0];
    const elapsed = e.timeStamp - first.t;
    const velocity = elapsed > 0 ? (e.clientX - first.x) / elapsed : 0;
    // 가로로 끈 동작이 끝난 자리의 날짜나 버튼이 함께 눌리지 않게 한다.
    swipedAt.current = e.timeStamp;
    settle(releaseStep(e.clientX - d.x, viewportRef.current?.clientWidth ?? 0, velocity));
  };

  // 끄는 도중 브라우저가 동작을 가져가면(스크롤 등) 현재 달로 되돌린다.
  const onPointerCancel = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.axis === 'x') settle(0);
  };

  const onClickCapture = (e: MouseEvent) => {
    if (e.timeStamp - swipedAt.current < CLICK_SUPPRESS_MS) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const title = heading === 0 ? { year, month } : addMonths(year, month, heading);
  const panels = [addMonths(year, month, -1), { year, month }, addMonths(year, month, 1)];

  return (
    <section
      className="calendar"
      aria-label="월간 달력"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={onClickCapture}
    >
      <div className="calendar__bar">
        <button className="icon-btn" type="button" aria-label="이전 달" onClick={() => go(-1)}>
          <ChevronLeft />
        </button>
        <h2 className="calendar__title" aria-live="polite">
          {title.year}년 {title.month}월
        </h2>
        <button className="icon-btn" type="button" aria-label="다음 달" onClick={() => go(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="calendar__weekdays" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div ref={viewportRef} className="calendar__viewport">
        <div ref={trackRef} className="calendar__track" onTransitionEnd={(e) => e.target === trackRef.current && finish()}>
          {panels.map((p, i) => (
            // 양옆 달은 보이지 않는 동안 누르거나 읽을 수 없게 한다.
            <div
              key={`${p.year}-${p.month}`}
              ref={i === 1 ? currentRef : undefined}
              className="calendar__panel"
              inert={i !== 1}
              aria-hidden={i !== 1 || undefined}
            >
              <MonthGrid year={p.year} month={p.month} today={today} selected={selected} activities={activities} onSelect={onSelect} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
