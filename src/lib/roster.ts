import { placeKey, type Person } from './matches';
import type { AppData } from './storage';

/**
 * 장소별로 미리 등록해 두는 사람. 경기를 입력할 때 이름을 새로 적지 않고 바로 고를 수 있게 한다.
 * 이름은 withRoster가 가나다순으로 줄 세워 넣는다.
 */
const ROSTER: Readonly<Record<string, readonly string[]>> = {
  수도클럽: ['주빈', '형권 행님', '회장님', '시명 행님', '준혁 행님', '수민', '민주', '재환', '기봉 행님', '성철 행님'],
};

const pad = (n: number) => String(n).padStart(3, '0');

/** 미리 등록하는 사람 목록. 장소마다 가나다순이고, 등록 시각을 그 순서대로 매겨 고르는 화면에도 가나다순으로 나온다. */
export function rosterPeople(): Person[] {
  return Object.entries(ROSTER).flatMap(([place, names], p) =>
    [...names]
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

/**
 * 미리 등록하는 사람을 더한 새 데이터를 돌려준다. 같은 장소에 같은 이름이 이미 있으면 더하지 않는다.
 * 한 번 넣었다는 표시(rosterSeeded)를 남겨 다음에 열 때 다시 넣지 않는다.
 */
export function withRoster(data: AppData): AppData {
  const has = (p: Person) => data.people.some((q) => q.id === p.id || (q.name === p.name && placeKey(q.place) === placeKey(p.place)));
  return { ...data, rosterSeeded: true, people: [...data.people, ...rosterPeople().filter((p) => !has(p))] };
}
