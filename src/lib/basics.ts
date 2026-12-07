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
  /**
   * 구역 안에서의 자리(0부터). 카드를 끌어 놓을 때 그 구역의 모든 카드에 다시 매긴다.
   * 한 번도 자리를 정하지 않은 카드에는 없고, 자리가 있는 카드 아래에 시각 순서로 놓인다.
   */
  order?: number;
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
 * id가 같은 카드를 status 구역의 index번째 자리(0부터, 그 카드를 뺀 나머지 기준)에 놓은 새 목록을 돌려준다.
 * 같은 구역 안에서 순서만 바꿀 수도 있고, 다른 구역의 원하는 자리에 놓을 수도 있다.
 * index가 카드 수보다 크면 맨 아래에 놓는다. 놓은 구역의 카드에는 위에서부터 0, 1, 2…를 order로 매긴다.
 * 구역이 바뀌면 옮긴 시각을 남긴다. 자리가 그대로면 아무것도 바꾸지 않는다.
 */
export function placeBasic(
  list: readonly BasicCard[],
  id: string,
  status: BasicStatus,
  index: number,
  now: Date = new Date(),
): BasicCard[] {
  const card = list.find((c) => c.id === id);
  if (!card) return [...list];
  const current = basicsByStatus(list)[status];
  const others = current.filter((c) => c.id !== id);
  const at = Number.isNaN(index) ? others.length : Math.max(0, Math.min(Math.floor(index), others.length));
  const changed = card.status !== status;
  if (!changed && current[at]?.id === id) return [...list];
  const orderOf = new Map([...others.slice(0, at), card, ...others.slice(at)].map((c, i) => [c.id, i]));
  return list.map((c) => {
    const order = orderOf.get(c.id);
    if (order === undefined) return c;
    if (c.id === id && changed) return { ...c, status, order, movedAt: now.toISOString() };
    return c.order === order ? c : { ...c, order };
  });
}

/** id가 같은 카드 한 장만 뺀 새 목록을 돌려준다. */
export function removeBasic(list: readonly BasicCard[], id: string): BasicCard[] {
  return list.filter((c) => c.id !== id);
}

/** 구역 안에서 카드를 놓는 순서의 기준 시각: 옮긴 적이 있으면 옮긴 시각, 없으면 만든 시각. */
function placedAt(c: BasicCard): string {
  return c.movedAt ?? c.createdAt;
}

/** 표시 순서 비교: 자리(order)가 있는 카드가 먼저이고 작은 수부터, 자리가 없는 카드는 그 뒤에 시각 순서로 놓는다. */
function byPlace(a: BasicCard, b: BasicCard): number {
  if (a.order !== undefined && b.order !== undefined && a.order !== b.order) return a.order - b.order;
  if (a.order !== undefined && b.order === undefined) return -1;
  if (a.order === undefined && b.order !== undefined) return 1;
  return placedAt(a).localeCompare(placedAt(b)) || a.createdAt.localeCompare(b.createdAt);
}

/** 구역별 카드. 각 구역은 사용자가 정한 자리 순서이고, 자리를 정하지 않은 카드는 만들었거나 옮겨 온 순서로 그 아래에 온다. */
export function basicsByStatus(list: readonly BasicCard[]): Record<BasicStatus, BasicCard[]> {
  const groups: Record<BasicStatus, BasicCard[]> = { active: [], dim: [], mastered: [] };
  const sorted = [...list].sort(byPlace);
  for (const c of sorted) groups[c.status].push(c);
  return groups;
}

/** 화면 순서에서 한 칸 위(-1)나 아래(1)의 구역. 끝이면 null */
export function neighborStatus(status: BasicStatus, step: 1 | -1): BasicStatus | null {
  return BASIC_STATUSES[BASIC_STATUSES.indexOf(status) + step] ?? null;
}
