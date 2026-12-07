import { describe, expect, it } from 'vitest';
import { basicsByStatus, cleanText, createBasic, isBasicStatus, MAX_BASIC_TEXT, updateBasic, type BasicCard } from './basics';

const card = (id: string, status: BasicCard['status'], createdAt: string, text = id): BasicCard => ({ id, text, status, createdAt });

describe('기본기 카드', () => {
  it('글을 한 줄로 정리한다', () => {
    expect(cleanText('  스플릿   스텝\n하기 ')).toBe('스플릿 스텝 하기');
    expect(cleanText('가'.repeat(MAX_BASIC_TEXT + 5))).toHaveLength(MAX_BASIC_TEXT);
  });

  it('새 카드는 활성으로 만들고, 빈 글이면 만들지 않는다', () => {
    const now = new Date('2026-12-07T09:00:00Z');
    const made = createBasic(' 스플릿 스텝 하기 ', now);
    expect(made).toMatchObject({ text: '스플릿 스텝 하기', status: 'active', createdAt: now.toISOString() });
    expect(createBasic('   ', now)).toBeNull();
  });

  it('고른 카드의 글과 상태만 바꾼다', () => {
    const list = [card('a', 'active', '1'), card('b', 'dim', '2')];
    const next = updateBasic(list, 'b', { text: ' 라켓 들기 ', status: 'mastered' });
    expect(next).toEqual([card('a', 'active', '1'), card('b', 'mastered', '2', '라켓 들기')]);
    expect(list[1].status).toBe('dim');
  });

  it('글을 비우고 저장하면 글은 그대로 두고 상태만 바꾼다', () => {
    const next = updateBasic([card('a', 'active', '1', '스플릿 스텝 하기')], 'a', { text: '  ', status: 'dim' });
    expect(next[0]).toMatchObject({ text: '스플릿 스텝 하기', status: 'dim' });
  });

  it('상태별로 묶고 각 묶음은 만든 순서다', () => {
    const groups = basicsByStatus([card('c', 'active', '3'), card('a', 'active', '1'), card('b', 'mastered', '2')]);
    expect(groups.active.map((c) => c.id)).toEqual(['a', 'c']);
    expect(groups.dim).toEqual([]);
    expect(groups.mastered.map((c) => c.id)).toEqual(['b']);
  });

  it('상태 값을 확인한다', () => {
    expect(isBasicStatus('dim')).toBe(true);
    expect(isBasicStatus('done')).toBe(false);
  });
});
