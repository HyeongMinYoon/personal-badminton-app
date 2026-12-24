import { STAT_SORT_KEYS, STAT_SORT_LABEL, sortStats, type PersonStat, type PlaceMonthStats, type StatSortKey } from '../lib/stats';

/** 파트너 표와 상대 표를 줄 세우는 기준 */
export interface StatSort {
  partners: StatSortKey;
  opponents: StatSortKey;
}

interface Props {
  stats: PlaceMonthStats;
  sort: StatSort;
  onSortChange: (sort: StatSort) => void;
}

/** 승률을 정수 퍼센트로 쓴다. 예: 0.667 → 67 */
function percent(rate: number): number {
  return Math.round(rate * 100);
}

/** 평균 점수를 소수 한 자리로 쓴다. 예: 21.67 → 21.7 */
function points(avg: number, scoredGames?: number): string {
  return scoredGames === 0 ? '–' : avg.toFixed(1);
}

/**
 * 기록 화면의 분석 카드. 고른 장소와 연·월의 게임 경기를 전체, 파트너별, 상대별로 보여준다.
 * 경기가 없으면 카드 대신 한 줄만 보여준다.
 */
export function StatCards({ stats, sort, onSortChange }: Props) {
  const { total, partners, opponents } = stats;
  if (total.games === 0) return <p className="detail__empty">기록한 경기가 없습니다.</p>;
  return (
    <div className="stats">
      <section className="stat-card" aria-label="전체">
        <h2 className="stat-card__title">
          전체
          <span className="stat-card__count">
            {total.games}경기 {total.wins}승 {total.losses}패
          </span>
        </h2>
        <dl className="stat-tiles">
          <div className="stat-tiles__tile">
            <dd className="stat-tiles__value">{percent(total.winRate)}%</dd>
            <dt className="stat-tiles__label">승률</dt>
          </div>
          <div className="stat-tiles__tile">
            <dd className="stat-tiles__value">{points(total.avgFor, total.scoredGames)}</dd>
            <dt className="stat-tiles__label">평균 득점</dt>
          </div>
          <div className="stat-tiles__tile">
            <dd className="stat-tiles__value">{points(total.avgAgainst, total.scoredGames)}</dd>
            <dt className="stat-tiles__label">평균 실점</dt>
          </div>
        </dl>
      </section>
      <PersonCard
        title="파트너"
        rows={partners}
        empty="입력한 파트너가 없습니다."
        sortKey={sort.partners}
        onSort={(key) => onSortChange({ ...sort, partners: key })}
      />
      <PersonCard
        title="상대"
        rows={opponents}
        empty="입력한 상대가 없습니다."
        sortKey={sort.opponents}
        onSort={(key) => onSortChange({ ...sort, opponents: key })}
      />
    </div>
  );
}

/**
 * 사람별 표. 한 줄에 이름과 전적, 승률 막대, 평균 득점, 평균 실점을 둔다.
 * 머리글(경기 수, 승률, 평균 득점, 평균 실점)을 누르면 그 값이 큰 사람부터 줄 세운다.
 */
function PersonCard({
  title,
  rows,
  empty,
  sortKey,
  onSort,
}: {
  title: string;
  rows: PersonStat[];
  empty: string;
  sortKey: StatSortKey;
  onSort: (key: StatSortKey) => void;
}) {
  const sorted = sortStats(rows, sortKey);
  return (
    <section className="stat-card" aria-label={title}>
      <h2 className="stat-card__title">{title}</h2>
      {rows.length === 0 ? (
        <p className="detail__empty">{empty}</p>
      ) : (
        <table className="stat-table">
          <thead>
            <tr>
              {STAT_SORT_KEYS.map((key) => (
                <th key={key} scope="col" aria-sort={key === sortKey ? 'descending' : undefined}>
                  <button
                    className={`stat-table__sort${key === sortKey ? ' stat-table__sort--on' : ''}`}
                    type="button"
                    onClick={() => onSort(key)}
                  >
                    {STAT_SORT_LABEL[key]}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.personId}>
                <th scope="row">
                  <span className="stat-table__name">{r.name}</span>
                  <span className="stat-table__record">
                    {r.games}전 {r.wins}승 {r.losses}패
                  </span>
                </th>
                <td>
                  <span className="stat-table__rate">{percent(r.winRate)}%</span>
                  <span className="stat-table__track" aria-hidden="true">
                    <span className="stat-table__bar" style={{ width: `${percent(r.winRate)}%` }} />
                  </span>
                </td>
                <td>{points(r.avgFor, r.scoredGames)}</td>
                <td>{points(r.avgAgainst, r.scoredGames)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
