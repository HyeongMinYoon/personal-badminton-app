import { describe, expect, it } from 'vitest';
import {
  basicsByStatus,
  cleanText,
  createBasic,
  isBasicStatus,
  MAX_BASIC_TEXT,
  moveBasic,
  neighborStatus,
  removeBasic,
  renameBasic,
  STATUS_LABEL,
  type BasicCard,
} from './basics';

const card = (id: string, status: BasicCard['status'], createdAt: string, text = id): BasicCard => ({ id, text, status, createdAt });

describe('기본기 카드', () => {
  it('구역 이름은 Main, Future, Done', () => {
    expect(STATUS_LABEL).toEqual({ active: 'Main', dim: 'Future', mastered: 'Done' });
  });

  it('글을 한 줄로 정리한다', () => {
    expect(cleanText('  스플릿   스텝\n하기 ')).toBe('스플릿 스텝 하기');
    expect(cleanText('가'.repeat(MAX_BASIC_TEXT + 5))).toHaveLength(MAX_BASIC_TEXT);
  });

  it('새 카드는 Main에 만들고, 빈 글이면 만들지 않는다', () => {
    const now = new Date('2026-12-07T09:00:00Z');
    const made = createBasic(' 스플릿 스텝 하기 ', now);
    expect(made).toMatchObject({ text: '스플릿 스텝 하기', status: 'active', createdAt: now.toISOString() });
    expect(createBasic('   ', now)).toBeNull();
  });

  it('고른 카드의 글만 바꾸고, 빈 글이면 바꾸지 않는다', () => {
    const list = [card('a', 'active', '1'), card('b', 'dim', '2')];
    expect(renameBasic(list, 'b', ' 라켓 들기 ')).toEqual([card('a', 'active', '1'), card('b', 'dim', '2', '라켓 들기')]);
    expect(renameBasic(list, 'b', '   ')).toEqual(list);
  });

  it('다른 구역으로 옮기면 구역과 옮긴 시각을 남기고, 같은 구역이면 그대로 둔다', () => {
    const list = [card('a', 'active', '1'), card('b', 'dim', '2')];
    const now = new Date('2026-12-07T09:00:00Z');
    expect(moveBasic(list, 'a', 'mastered', now)).toEqual([{ ...card('a', 'mastered', '1'), movedAt: now.toISOString() }, card('b', 'dim', '2')]);
    expect(moveBasic(list, 'a', 'active', now)).toEqual(list);
    expect(list[0].status).toBe('active');
  });

  it('고른 카드 한 장만 지운다', () => {
    const list = [card('a', 'active', '1'), card('b', 'dim', '2'), card('c', 'dim', '3')];
    expect(removeBasic(list, 'b').map((c) => c.id)).toEqual(['a', 'c']);
    expect(list).toHaveLength(3);
  });

  it('구역별로 묶고, 옮겨 온 카드는 그 구역의 맨 아래에 놓는다', () => {
    const list = [card('c', 'active', '2026-12-03'), card('a', 'active', '2026-12-01'), card('b', 'mastered', '2026-12-02')];
    expect(basicsByStatus(list).active.map((c) => c.id)).toEqual(['a', 'c']);
    expect(basicsByStatus(list).dim).toEqual([]);
    const moved = moveBasic([...list, card('d', 'dim', '2026-11-01')], 'd', 'active', new Date('2026-12-07T09:00:00Z'));
    expect(basicsByStatus(moved).active.map((c) => c.id)).toEqual(['a', 'c', 'd']);
  });

  it('이웃한 구역을 찾는다', () => {
    expect(neighborStatus('active', 1)).toBe('dim');
    expect(neighborStatus('dim', 1)).toBe('mastered');
    expect(neighborStatus('mastered', 1)).toBeNull();
    expect(neighborStatus('active', -1)).toBeNull();
    expect(neighborStatus('mastered', -1)).toBe('dim');
  });

  it('구역 값을 확인한다', () => {
    expect(isBasicStatus('dim')).toBe(true);
    expect(isBasicStatus('done')).toBe(false);
  });
});
