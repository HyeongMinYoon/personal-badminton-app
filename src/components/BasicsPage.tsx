import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  BASIC_STATUSES,
  basicsByStatus,
  cleanText,
  MAX_BASIC_TEXT,
  STATUS_LABEL,
  type BasicCard,
  type BasicInput,
  type BasicStatus,
} from '../lib/basics';
import { ChevronLeft } from './icons';

interface Props {
  cards: BasicCard[];
  onAdd: (text: string) => void;
  onSave: (id: string, input: BasicInput) => void;
}

/**
 * 기본기 화면. 한 줄 카드를 상태별(활성, 희미, 숙지)로 묶어 보여준다.
 * 아래 입력란으로 카드를 더하고, 카드를 누르면 글과 상태를 고친다.
 */
export function BasicsPage({ cards, onAdd, onSave }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // 목록과 수정 화면을 오갈 때 맨 위로 올리고 제목으로 초점을 옮긴다. 처음 열 때는 옮기지 않는다.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [editingId]);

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
          onSave={(input) => {
            onSave(editing.id, input);
            setEditingId(null);
          }}
        />
      </div>
    );
  }

  const groups = basicsByStatus(cards);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!cleanText(text)) return;
    onAdd(text);
    setText('');
  };

  return (
    <div className="page basics">
      <h1 ref={headingRef} className="page__title basics__title" tabIndex={-1}>
        기본기
      </h1>
      {BASIC_STATUSES.map((status) =>
        groups[status].length === 0 ? null : (
          <section key={status} className="basics__group" aria-labelledby={`basics-${status}`}>
            <h2 id={`basics-${status}`} className="basics__heading">
              {STATUS_LABEL[status]} <span className="basics__n">{groups[status].length}</span>
            </h2>
            <ul className={`basics__list basics__list--${status}`}>
              {groups[status].map((c) => (
                <li key={c.id}>
                  <button className={`basic basic--${status}`} type="button" onClick={() => setEditingId(c.id)}>
                    <span className="basic__text">{c.text}</span>
                    <span className="basic__status">{STATUS_LABEL[status]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ),
      )}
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
    </div>
  );
}

/** 카드 한 장의 글과 상태를 고치는 입력 화면. */
function BasicForm({ card, onSave }: { card: BasicCard; onSave: (input: BasicInput) => void }) {
  const [text, setText] = useState(card.text);
  const [status, setStatus] = useState<BasicStatus>(card.status);
  const statusRefs = useRef<Partial<Record<BasicStatus, HTMLButtonElement | null>>>({});

  // 라디오 묶음의 키보드 조작: 방향키로 이웃한 상태를 고른다. 끝에서는 반대쪽 끝으로 넘어간다.
  const onStatusKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const n = BASIC_STATUSES.length;
    const next = BASIC_STATUSES[(BASIC_STATUSES.indexOf(status) + step + n) % n];
    setStatus(next);
    statusRefs.current[next]?.focus();
  };

  const ready = cleanText(text) !== '';

  return (
    <form
      className="match-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({ text, status });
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
      <div className="segmented segmented--3" role="radiogroup" aria-label="상태" onKeyDown={onStatusKey}>
        {BASIC_STATUSES.map((s) => (
          <button
            key={s}
            ref={(el) => {
              statusRefs.current[s] = el;
            }}
            type="button"
            role="radio"
            aria-checked={status === s}
            tabIndex={status === s ? 0 : -1}
            className="segmented__item"
            onClick={() => setStatus(s)}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      <button className="btn btn--primary btn--block" type="submit" disabled={!ready}>
        저장
      </button>
    </form>
  );
}
