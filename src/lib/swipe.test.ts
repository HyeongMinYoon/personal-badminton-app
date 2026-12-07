import { describe, expect, it } from 'vitest';
import { swipeDirection } from './swipe';

describe('swipeDirection', () => {
  it('왼쪽으로 밀면 다음 달, 오른쪽으로 밀면 이전 달', () => {
    expect(swipeDirection(-120, 6)).toBe('next');
    expect(swipeDirection(120, -6)).toBe('prev');
  });

  it('누르기 수준의 짧은 이동은 밀기가 아니다', () => {
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(-12, 3)).toBeNull();
    expect(swipeDirection(47, 0)).toBeNull();
    expect(swipeDirection(48, 0)).toBe('prev');
  });

  it('세로 이동이 큰 움직임은 스크롤로 보고 무시한다', () => {
    expect(swipeDirection(-20, 200)).toBeNull();
    expect(swipeDirection(-100, 100)).toBeNull();
    expect(swipeDirection(-90, 60)).toBe('next');
  });
});
