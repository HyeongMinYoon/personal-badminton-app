import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react';
import {
  BASIC_STATUSES,
  basicsByStatus,
  cleanText,
  MAX_BASIC_TEXT,
  neighborStatus,
  STATUS_LABEL,
  type BasicCard,
  type BasicStatus,
} from '../lib/basics';
import { DeleteButton } from './DeleteButton';
import { ChevronLeft, GripIcon } from './icons';

interface Props {
  cards: BasicCard[];
  onAdd: (text: string) => void;
  onRename: (id: string, text: string) => void;
  /** 카드를 status 구역의 index번째 자리(0부터, 그 카드를 뺀 나머지 기준)에 놓는다. */
  onPlace: (id: string, status: BasicStatus, index: number) => void;
  onDelete: (id: string) => void;
}

/** 끌고 있는 카드의 상태. 좌표는 화면(viewport) 기준이다. */
interface Drag {
  id: string;
  text: string;
  /** 끌기 시작한 구역과 그 구역 안의 자리 */
  from: BasicStatus;
  fromIndex: number;
  /** 지금 손가락 아래에 있는 구역과 그 구역 안의 자리. 손을 떼면 여기에 놓는다. */
  over: BasicStatus;
  index: number;
  x: number;
  y: number;
  /** 손가락과 카드 왼쪽 위 모서리의 거리. 끄는 동안 카드가 손가락에 붙어 있게 한다. */
  dx: number;
  dy: number;
  width: number;
}

/** 손가락이 화면 위아래 끝에서 이 거리 안에 들어오면 화면을 따라 움직인다(px). */
const SCROLL_EDGE = 72;
/** 화면을 따라 움직일 때 한 프레임에 움직이는 가장 큰 거리(px). */
const SCROLL_MAX = 14;
/** 하단 메뉴 높이(px). 아래쪽 끝을 이만큼 위로 잡는다. */
const TABBAR_H = 56;

/**
 * 기본기 화면. 한 줄 카드를 Main, Future, Done 구역에 나눠 보여준다.
 * 카드 오른쪽 손잡이를 끌어 놓으면 그 자리로 옮긴다. 다른 구역으로도, 같은 구역 안의 위아래로도 옮길 수 있다.
 * 카드를 누르면 글을 고치거나 지우고, 아래 입력란으로 카드를 더한다.
 */
export function BasicsPage({ cards, onAdd, onRename, onPlace, onDelete }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  /** 화면을 보지 않는 사용자에게 읽어주는 옮김 결과 */
  const [message, setMessage] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const sectionRefs = useRef<Partial<Record<BasicStatus, HTMLElement | null>>>({});
  const gripRefs = useRef(new Map<string, HTMLButtonElement>());
  const pointerY = useRef(0);
  /** 키보드로 옮긴 카드의 id. 옮긴 뒤 그 카드의 손잡이로 초점을 되돌린다. */
  const refocus = useRef<string | null>(null);
  const dragging = drag !== null;

  // 목록과 수정 화면을 오갈 때 맨 위로 올리고 제목으로 초점을 옮긴다. 처음 열 때는 옮기지 않는다.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [editingId]);

  // 키보드로 옮기면 카드가 다른 목록에서 다시 그려지므로 손잡이에 초점을 다시 준다.
  useEffect(() => {
    if (!refocus.current) return;
    gripRefs.current.get(refocus.current)?.focus();
    refocus.current = null;
  }, [cards]);

  /** 세로 위치 y에 있는 구역. 구역 사이나 바깥이면 가장 가까운 구역이다. */
  const sectionAt = (y: number): BasicStatus => {
    let best: BasicStatus = BASIC_STATUSES[0];
    let bestGap = Infinity;
    for (const s of BASIC_STATUSES) {
      const el = sectionRefs.current[s];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const gap = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (gap < bestGap) {
        best = s;
        bestGap = gap;
      }
    }
    return best;
  };

  /**
   * 세로 위치 y에 놓으면 들어갈 구역과 자리. 자리는 그 구역에서 끌고 있는 카드를 뺀 나머지 가운데
   * 세로 중심이 y보다 위에 있는 카드의 수다. 그리는 중인 목록이 아니라 화면의 실제 위치로 계산한다.
   */
  const targetAt = (y: number, dragId: string): { over: BasicStatus; index: number } => {
    const over = sectionAt(y);
    let index = 0;
    for (const el of sectionRefs.current[over]?.querySelectorAll<HTMLElement>('li.basic') ?? []) {
      if (el.dataset.id === dragId) continue;
      const r = el.getBoundingClientRect();
      if (y > r.top + r.height / 2) index += 1;
    }
    return { over, index };
  };

  // 끄는 동안 손가락이 화면 위아래 끝에 가까우면 화면을 따라 움직여 가려진 구역까지 갈 수 있게 한다.
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const tick = () => {
      const y = pointerY.current;
      const bottom = window.innerHeight - TABBAR_H - SCROLL_EDGE;
      const depth = y < SCROLL_EDGE ? y - SCROLL_EDGE : y > bottom ? y - bottom : 0;
      if (depth !== 0) {
        // 끝에 가까울수록 빠르게: 속도 = 끝으로 들어간 깊이 / 5, 최대 SCROLL_MAX
        const speed = Math.sign(depth) * Math.min(SCROLL_MAX, Math.ceil(Math.abs(depth) / 5));
        window.scrollBy(0, speed);
        setDrag((d) => (d ? { ...d, ...targetAt(y, d.id) } : d));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);

  const place = (card: Pick<BasicCard, 'id' | 'text'>, to: BasicStatus, index: number) => {
    onPlace(card.id, to, index);
    setMessage(`${card.text}: ${STATUS_LABEL[to]} ${index + 1}번째로 옮김`);
  };

  const startDrag = (e: PointerEvent<HTMLButtonElement>, card: BasicCard, index: number) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const item = e.currentTarget.closest('li');
    if (!item) return;
    const r = item.getBoundingClientRect();
    // 손가락이 손잡이를 벗어나도 이 손잡이가 계속 움직임을 받는다.
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerY.current = e.clientY;
    setDrag({
      id: card.id,
      text: card.text,
      from: card.status,
      fromIndex: index,
      over: card.status,
      index,
      x: e.clientX,
      y: e.clientY,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      width: r.width,
    });
  };

  const moveDrag = (e: PointerEvent) => {
    if (!drag) return;
    pointerY.current = e.clientY;
    setDrag({ ...drag, x: e.clientX, y: e.clientY, ...targetAt(e.clientY, drag.id) });
  };

  const endDrag = (e: PointerEvent) => {
    if (!drag) return;
    const to = targetAt(e.clientY, drag.id);
    setDrag(null);
    if (to.over !== drag.from || to.index !== drag.fromIndex) place(drag, to.over, to.index);
  };

  // 손잡이의 키보드 조작: 위아래 방향키로 구역 안에서 한 칸씩 옮기고, 구역의 끝에서는 이웃한 구역으로 넘어간다.
  const onGripKey = (e: KeyboardEvent, card: BasicCard, index: number, count: number) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const inside = index + step >= 0 && index + step < count;
    const to = inside ? card.status : neighborStatus(card.status, step);
    if (!to) return;
    refocus.current = card.id;
    // 아래 구역으로 넘어가면 그 구역의 맨 위, 위 구역으로 넘어가면 맨 아래에 놓는다.
    place(card, to, inside ? index + step : step === 1 ? 0 : cards.filter((c) => c.status === to).length);
  };

  const editing = editingId ? cards.find((c) => c.id === editingId) ?? null : null;

  if (editing) {
    return (
      <div className="detail">
        <div className="detail__head">
          <button className="icon-btn detail__back" type="button" aria-label="기본기 목록으로" onClick={() => setEditingId(null)}>
            <ChevronLeft />
          </button>
          <div className="detail__titles">
            <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
              기본기 수정
            </h1>
          </div>
        </div>
        <BasicForm
          key={editing.id}
          card={editing}
          onSave={(next) => {
            onRename(editing.id, next);
            setEditingId(null);
          }}
          onDelete={() => {
            onDelete(editing.id);
            setEditingId(null);
          }}
        />
      </div>
    );
  }

  const groups = basicsByStatus(cards);
  /**
   * 놓을 자리를 알려주는 선을 그릴 카드와 방향. 끌고 있는 카드를 뺀 나머지 가운데 index번째 카드의 위,
   * 맨 아래에 놓을 때는 마지막 카드의 아래다. 놓아도 자리가 그대로면 선을 그리지 않는다.
   */
  const dropMark = (() => {
    if (!drag || (drag.over === drag.from && drag.index === drag.fromIndex)) return null;
    const others = groups[drag.over].filter((c) => c.id !== drag.id);
    if (others.length === 0) return null;
    return drag.index < others.length ? { id: others[drag.index].id, side: 'before' } : { id: others[others.length - 1].id, side: 'after' };
  })();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!cleanText(text)) return;
    onAdd(text);
    setText('');
  };

  return (
    <div className={`page basics${dragging ? ' basics--dragging' : ''}`}>
      <h1 ref={headingRef} className="page__title basics__title" tabIndex={-1}>
        기본기
      </h1>
      {BASIC_STATUSES.map((status) => (
        <section
          key={status}
          ref={(el) => {
            sectionRefs.current[status] = el;
          }}
          className={`basics__group${drag?.over === status ? ' basics__group--over' : ''}`}
          aria-labelledby={`basics-${status}`}
        >
          <h2 id={`basics-${status}`} className="basics__heading">
            {STATUS_LABEL[status]} <span className="basics__n">{groups[status].length}</span>
          </h2>
          {groups[status].length === 0 ? (
            <div className="basics__empty" />
          ) : (
            <ul className={`basics__list basics__list--${status}`}>
              {groups[status].map((c, i) => (
                <li
                  key={c.id}
                  data-id={c.id}
                  className={`basic basic--${status}${drag?.id === c.id ? ' basic--lifted' : ''}${dropMark?.id === c.id ? ` basic--drop-${dropMark.side}` : ''}`}
                >
                  <button className="basic__main" type="button" onClick={() => setEditingId(c.id)}>
                    <span className="basic__text">{c.text}</span>
                  </button>
                  <button
                    ref={(el) => {
                      if (el) gripRefs.current.set(c.id, el);
                      else gripRefs.current.delete(c.id);
                    }}
                    className="basic__grip"
                    type="button"
                    aria-label={`${c.text} 옮기기`}
                    aria-keyshortcuts="ArrowUp ArrowDown"
                    onPointerDown={(e) => startDrag(e, c, i)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => onGripKey(e, c, i, groups[status].length)}
                  >
                    <GripIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <form className="sheet__custom basics__add" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="new-basic">
          한 줄 추가
        </label>
        <input
          id="new-basic"
          className="career__input"
          type="text"
          placeholder="한 줄 추가"
          maxLength={MAX_BASIC_TEXT}
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn btn--primary" type="submit" disabled={!cleanText(text)}>
          추가
        </button>
      </form>
      <p className="visually-hidden" aria-live="polite">
        {message}
      </p>
      {drag && (
        // 손가락을 따라다니는 카드. 원래 자리의 카드는 옅게 남겨 둔다.
        <div
          className={`basic basic--${drag.from} basic--floating`}
          style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.width }}
          aria-hidden="true"
        >
          <span className="basic__main">
            <span className="basic__text">{drag.text}</span>
          </span>
          <span className="basic__grip">
            <GripIcon />
          </span>
        </div>
      )}
    </div>
  );
}

/** 카드 한 장의 글을 고치거나 카드를 지우는 입력 화면. */
function BasicForm({ card, onSave, onDelete }: { card: BasicCard; onSave: (text: string) => void; onDelete: () => void }) {
  const [text, setText] = useState(card.text);
  const ready = cleanText(text) !== '';

  return (
    <form
      className="match-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave(text);
      }}
    >
      <label className="field">
        <span className="score-field__label">내용</span>
        <input
          className="career__input field__memo"
          type="text"
          maxLength={MAX_BASIC_TEXT}
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button className="btn btn--primary btn--block" type="submit" disabled={!ready}>
        저장
      </button>
      <DeleteButton question="이 카드를 삭제할까요?" onConfirm={onDelete} />
    </form>
  );
}
