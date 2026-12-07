/** 가로 밀기로 인정하는 최소 이동 거리(px). 날짜를 누를 때 생기는 손가락 흔들림보다 크게 잡는다. */
export const SWIPE_MIN_DISTANCE = 48;
/** 가로 이동이 세로 이동의 몇 배 이상이어야 가로 밀기로 보는지. 세로 스크롤과 구분한다. */
export const SWIPE_AXIS_RATIO = 1.5;

export type SwipeDirection = 'next' | 'prev';

/**
 * 손가락을 댄 지점에서 뗀 지점까지의 이동량(dx, dy)으로 달 이동 방향을 정한다.
 * 왼쪽으로 밀면(dx < 0) 다음 달, 오른쪽으로 밀면(dx > 0) 이전 달.
 * 거리가 짧거나 세로 성분이 크면 밀기가 아니므로 null.
 */
export function swipeDirection(dx: number, dy: number): SwipeDirection | null {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < SWIPE_MIN_DISTANCE || ax < ay * SWIPE_AXIS_RATIO) return null;
  return dx < 0 ? 'next' : 'prev';
}
