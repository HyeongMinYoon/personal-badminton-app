import { describe, expect, it } from 'vitest';
import { dragAxis, releaseStep } from './swipe';

describe('dragAxis', () => {
  it('조금 움직인 동안에는 정하지 않는다', () => {
    expect(dragAxis(0, 0)).toBeNull();
    expect(dragAxis(6, -7)).toBeNull();
  });

  it('가로가 더 크면 x, 세로가 같거나 더 크면 y', () => {
    expect(dragAxis(-14, 3)).toBe('x');
    expect(dragAxis(3, 14)).toBe('y');
    expect(dragAxis(12, 12)).toBe('y');
  });
});

describe('releaseStep', () => {
  const W = 374;

  it('폭의 25% 이상 끌면 왼쪽은 다음 달, 오른쪽은 이전 달', () => {
    expect(releaseStep(-120, W, 0)).toBe(1);
    expect(releaseStep(120, W, 0)).toBe(-1);
  });

  it('약하게 밀면 현재 달로 돌아온다', () => {
    expect(releaseStep(-60, W, -0.1)).toBe(0);
    expect(releaseStep(40, W, 0)).toBe(0);
    expect(releaseStep(0, W, 0)).toBe(0);
  });

  it('짧아도 같은 방향으로 빠르게 튕기면 넘긴다', () => {
    expect(releaseStep(-40, W, -0.8)).toBe(1);
    expect(releaseStep(40, W, 0.8)).toBe(-1);
    expect(releaseStep(-12, W, -0.8)).toBe(0);
  });

  it('멀리 끌었어도 반대 방향으로 튕기면 돌아온다', () => {
    expect(releaseStep(-200, W, 0.9)).toBe(0);
  });
});
