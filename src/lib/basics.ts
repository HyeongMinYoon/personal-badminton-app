/** 기본기 카드가 놓이는 구역. 화면에 보여주는 순서와 같다. 저장 값은 이전 버전과 같다. */
export const BASIC_STATUSES = ['active', 'dim', 'mastered'] as const;
export type BasicStatus = (typeof BASIC_STATUSES)[number];

/** 구역의 표시 이름. Main: 지금 의식할 것, Future: 나중에 연습할 것, Done: 몸에 익은 것. */
export const STATUS_LABEL: Record<BasicStatus, string> = { active: 'Main', dim: 'Future', mastered: 'Done' };

/** 레슨이나 경기 직전에 볼 한 줄. 레슨·경기 기록과 따로 저장한다. */
export interface BasicCard {
  id: string;
  text: string;
  status: BasicStatus;
  createdAt: string;
  /** 다른 구역으로 마지막으로 옮긴 시각. 옮긴 적이 없으면 없다. */
  movedAt?: string;
}

/** 한 줄에 적을 수 있는 가장 긴 글자 수. */
export const MAX_BASIC_TEXT = 40;

/** 새 카드가 놓이는 구역. 지금 의식하려고 적는 내용이므로 Main에서 시작한다. */
export const DEFAULT_STATUS: BasicStatus = 'active';

export function isBasicStatus(v: unknown): v is BasicStatus {
  return typeof v === 'string' && (BASIC_STATUSES as readonly string[]).includes(v);
}

/** 입력한 글을 한 줄로 정리한다. 줄바꿈과 이어진 공백은 공백 하나로 바꾸고 앞뒤 공백을 지운다. */
export function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_BASIC_TEXT).trim();
}

function newId(now: Date): string {
  return `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 새 카드를 만든다. 정리한 글이 비어 있으면 null */
export function createBasic(text: string, now: Date = new Date()): BasicCard | null {
  const cleaned = cleanText(text);
  if (!cleaned) return null;
  return { id: newId(now), text: cleaned, status: DEFAULT_STATUS, createdAt: now.toISOString() };
}

/** id가 같은 카드의 글을 바꾼 새 목록을 돌려준다. 정리한 글이 비어 있으면 바꾸지 않는다. */
export function renameBasic(list: readonly BasicCard[], id: string, text: string): BasicCard[] {
  const cleaned = cleanText(text);
  return list.map((c) => (c.id === id && cleaned ? { ...c, text: cleaned } : c));
}

/**
 * id가 같은 카드를 다른 구역으로 옮긴 새 목록을 돌려준다.
 * 옮긴 시각을 남겨 그 구역의 맨 아래에 놓이게 한다. 같은 구역이면 바꾸지 않는다.
 */
export function moveBasic(list: readonly BasicCard[], id: string, status: BasicStatus, now: Date = new Date()): BasicCard[] {
  return list.map((c) => (c.id === id && c.status !== status ? { ...c, status, movedAt: now.toISOString() } : c));
}

/** id가 같은 카드 한 장만 뺀 새 목록을 돌려준다. */
export function removeBasic(list: readonly BasicCard[], id: string): BasicCard[] {
  return list.filter((c) => c.id !== id);
}

/** 구역 안에서 카드를 놓는 순서의 기준 시각: 옮긴 적이 있으면 옮긴 시각, 없으면 만든 시각. */
function placedAt(c: BasicCard): string {
  return c.movedAt ?? c.createdAt;
}

/** 구역별 카드. 각 구역은 그 구역에 놓인 순서(만들었거나 옮겨 온 순서)다. */
export function basicsByStatus(list: readonly BasicCard[]): Record<BasicStatus, BasicCard[]> {
  const groups: Record<BasicStatus, BasicCard[]> = { active: [], dim: [], mastered: [] };
  const sorted = [...list].sort((a, b) => placedAt(a).localeCompare(placedAt(b)) || a.createdAt.localeCompare(b.createdAt));
  for (const c of sorted) groups[c.status].push(c);
  return groups;
}

/** 화면 순서에서 한 칸 위(-1)나 아래(1)의 구역. 끝이면 null */
export function neighborStatus(status: BasicStatus, step: 1 | -1): BasicStatus | null {
  return BASIC_STATUSES[BASIC_STATUSES.indexOf(status) + step] ?? null;
}
