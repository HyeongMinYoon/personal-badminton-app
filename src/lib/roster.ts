import { placeKey, type Person } from './matches';
import type { AppData } from './storage';

/**
 * 미리 등록하는 사람 목록의 판. 장소를 더할 때마다 올린다.
 * 기기에는 마지막으로 넣은 판(rosterVersion)을 저장하고, 그보다 나중 판에서 더한 장소의 사람만 새로 넣는다.
 */
export const ROSTER_VERSION = 2;

/**
 * 장소별로 미리 등록해 두는 사람. 경기를 입력할 때 이름을 새로 적지 않고 바로 고를 수 있게 한다.
 * since는 그 장소를 더한 판이다. 순서를 바꾸면 id가 달라지므로 새 장소는 맨 뒤에 더한다.
 * 이름은 rosterPeople이 가나다순으로 줄 세운다.
 */
const ROSTER: readonly { place: string; since: number; names: readonly string[] }[] = [
  { place: '수도클럽', since: 1, names: ['주빈', '형권 행님', '회장님', '시명 행님', '준혁 행님', '수민', '민주', '재환', '기봉 행님', '성철 행님'] },
  { place: 'REM²', since: 2, names: ['지혁', '규진', '보민', '정준', '다민', '상민', '창현', '동윤', '태호', '연욱'] },
];

const pad = (n: number) => String(n).padStart(3, '0');

/**
 * 미리 등록하는 사람 목록. 장소마다 가나다순이고, 등록 시각을 그 순서대로 매겨 고르는 화면에도 가나다순으로 나온다.
 * after를 주면 그 판보다 나중에 더한 장소의 사람만 돌려준다.
 */
export function rosterPeople(after = 0): Person[] {
  return ROSTER.flatMap(({ place, since, names }, p) =>
    since <= after
      ? []
      : [...names]
          .sort((a, b) => a.localeCompare(b, 'ko'))
          .map((name, i) => ({
            id: `roster-${p + 1}-${i + 1}`,
            name,
            place,
            // 직접 등록한 사람보다 앞에 오도록 이른 시각을 쓴다.
            createdAt: `2026-01-01T00:00:00.${pad(p * 100 + i)}Z`,
          })),
  );
}

/** 기기에 마지막으로 넣은 판. 판을 저장하기 전에 넣은 기기(rosterSeeded만 있음)는 1, 넣은 적이 없으면 0이다. */
function seededVersion(data: AppData): number {
  return data.rosterVersion ?? (data.rosterSeeded ? 1 : 0);
}

/**
 * 아직 넣지 않은 판의 사람을 더한 새 데이터를 돌려준다. 같은 장소에 같은 이름이 이미 있으면 더하지 않는다.
 * 넣은 판(rosterVersion)을 남겨 다음에 열 때 다시 넣지 않는다. 이미 최신 판이면 받은 데이터를 그대로 돌려준다.
 */
export function withRoster(data: AppData): AppData {
  const from = seededVersion(data);
  if (from >= ROSTER_VERSION) return data;
  const has = (p: Person) => data.people.some((q) => q.id === p.id || (q.name === p.name && placeKey(q.place) === placeKey(p.place)));
  return {
    ...data,
    rosterSeeded: true,
    rosterVersion: ROSTER_VERSION,
    people: [...data.people, ...rosterPeople(from).filter((p) => !has(p))],
  };
}
