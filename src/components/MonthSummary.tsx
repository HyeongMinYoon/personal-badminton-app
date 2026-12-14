import type { MonthSummary as Summary } from '../lib/summary';

interface Props {
  month: number;
  summary: Summary;
}

/** 달력 아래에 보여주는 그 달의 요약: 레슨 수, 경기 수, 승패. */
export function MonthSummary({ month, summary }: Props) {
  // 승과 패의 자릿수가 많으면 칸 너비를 넘지 않도록 숫자를 줄인다.
  const long = String(summary.wins).length + String(summary.losses).length >= 5;
  return (
    <section className="summary" aria-label={`${month}월 요약`}>
      <p className="summary__tile">
        <span className="summary__value">{summary.lessons}</span>
        <span className="summary__label">레슨</span>
      </p>
      <p className="summary__tile">
        <span className="summary__value">{summary.games}</span>
        <span className="summary__label">{summary.estimated ? '게임 (추정 포함)' : '게임'}</span>
      </p>
      <p className="summary__tile">
        <span className={`summary__value${long ? ' summary__value--long' : ''}`}>
          {summary.wins}
          <span className="summary__unit"> 승 </span>
          {summary.losses}
          <span className="summary__unit"> 패</span>
        </span>
        <span className="summary__label">승패</span>
      </p>
    </section>
  );
}
