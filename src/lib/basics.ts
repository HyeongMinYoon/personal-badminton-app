/** 기본기 카드의 상태. 화면에 묶어 보여주는 순서와 같다. */
export const BASIC_STATUSES = ['active', 'dim', 'mastered'] as const;
export type BasicStatus = (typeof BASIC_STATUSES)[number];

export const STATUS_LABEL: Record<BasicStatus, string> = { active: '활성', dim: '희미', mastered: '숙지' };

/** 레슨이나 경기 직전에 볼 한 줄. 레슨·경기 기록과 따로 저장한다. */
export interface BasicCard {
  id: string;
  text: string;
  status: BasicStatus;
  createdAt: string;
}

export interface BasicInput {
  text: string;
  status: BasicStatus;
}

/** 한 줄에 적을 수 있는 가장 긴 글자 수. */
export const MAX_BASIC_TEXT = 40;

/** 새 카드의 상태. 지금 의식하려고 적는 내용이므로 활성으로 시작한다. */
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

/** id가 같은 카드의 글과 상태를 바꾼 새 목록을 돌려준다. 글이 비어 있으면 글은 그대로 두고 상태만 바꾼다. */
export function updateBasic(list: readonly BasicCard[], id: string, input: BasicInput): BasicCard[] {
  const cleaned = cleanText(input.text);
  return list.map((c) => (c.id === id ? { ...c, text: cleaned || c.text, status: input.status } : c));
}

/** 상태별 카드. 각 묶음은 만든 순서다. */
export function basicsByStatus(list: readonly BasicCard[]): Record<BasicStatus, BasicCard[]> {
  const groups: Record<BasicStatus, BasicCard[]> = { active: [], dim: [], mastered: [] };
  for (const c of [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) groups[c.status].push(c);
  return groups;
}
