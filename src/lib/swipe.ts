/** 이만큼(px) 움직이기 전에는 누르기인지 밀기인지 정하지 않는다. */
export const DRAG_SLOP = 10;
/** 손을 뗐을 때 달력 폭의 이 비율 이상 밀려 있으면 달을 넘긴다. */
export const COMMIT_RATIO = 0.25;
/** 빠르게 튕긴 것으로 보는 속도(px/ms). */
export const FLICK_VELOCITY = 0.4;
/** 튕기기로 인정하는 최소 이동 거리(px). */
export const FLICK_MIN_DISTANCE = 24;

export type DragAxis = 'x' | 'y';

/**
 * 손가락을 댄 지점부터의 이동량으로 움직임의 축을 정한다.
 * 'x'면 달력을 좌우로 끄는 중, 'y'면 세로 스크롤, 아직 조금만 움직였으면 null.
 */
export function dragAxis(dx: number, dy: number): DragAxis | null {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < DRAG_SLOP) return null;
  return ax > ay ? 'x' : 'y';
}

/** 1은 다음 달, -1은 이전 달, 0은 현재 달로 복귀. */
export type MonthStep = 1 | -1 | 0;

/**
 * 손을 뗐을 때 어느 달에 자리 잡을지 정한다.
 * dx는 끈 거리(px, 왼쪽이 음수), width는 달력 폭(px), velocity는 뗄 때의 가로 속도(px/ms).
 * 폭의 25% 이상 끌었거나 같은 방향으로 빠르게 튕겼으면 넘기고, 반대 방향으로 튕겼으면 복귀한다.
 */
export function releaseStep(dx: number, width: number, velocity: number): MonthStep {
  const ax = Math.abs(dx);
  const fast = Math.abs(velocity) >= FLICK_VELOCITY;
  const sameDirection = Math.sign(velocity) === Math.sign(dx);
  if (fast && !sameDirection) return 0;
  const far = width > 0 && ax >= width * COMMIT_RATIO;
  const flick = fast && ax >= FLICK_MIN_DISTANCE;
  if (!far && !flick) return 0;
  return dx < 0 ? 1 : -1;
}
