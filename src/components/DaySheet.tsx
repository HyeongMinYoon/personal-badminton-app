import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addableTypes, displayPlace, TYPE_LABEL, type Activity, type ActivityType } from '../lib/activities';
import { formatKoreanDate, type ISODate } from '../lib/date';
import { shownGameTotal } from '../lib/gameTotals';
import { trainingSummary } from '../lib/training';
import { DeleteButton } from './DeleteButton';
import { ChevronLeft, ChevronRight, Close } from './icons';

interface Props {
  date: ISODate;
  activities: Activity[];
  places: string[];
  /** 활동 id별 경기 수. 게임 카드 오른쪽에 표시한다. */
  matchCounts: Map<string, number>;
  /** 게임이나 훈련 활동을 눌러 상세 화면을 연다. */
  onOpen: (activity: Activity) => void;
  onAdd: (place: string, type: ActivityType) => void;
  /** 자동으로 추가된 활동을 지운다. 상세 화면이 없는 레슨에서 쓴다. */
  onDeleteAutomatic: (id: string) => void;
  onClose: () => void;
}

type Step = { name: 'list' } | { name: 'place' } | { name: 'type'; place: string };

/** 날짜를 눌렀을 때 화면 아래에서 열리는 패널: 그날의 활동 목록과 활동 추가. */
export function DaySheet({ date, activities, places, matchCounts, onOpen, onAdd, onDeleteAutomatic, onClose }: Props) {
  const [step, setStep] = useState<Step>({ name: 'list' });
  const [customPlace, setCustomPlace] = useState('');
  const sheetRef = useRef<HTMLDivElement>(null);

  // 패널이 열리거나 단계가 바뀌면 키보드와 화면 낭독기의 위치를 패널로 옮긴다.
  // 눌렀던 버튼이 단계 전환으로 사라져도 초점이 패널 밖으로 빠지지 않는다.
  useEffect(() => {
    sheetRef.current?.focus();
  }, [step.name]);

  // 초점 위치와 관계없이 Esc로 닫는다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submitCustomPlace = (e: FormEvent) => {
    e.preventDefault();
    const place = displayPlace(customPlace.trim());
    if (place) setStep({ name: 'type', place });
  };

  const title =
    step.name === 'list' ? formatKoreanDate(date) : step.name === 'place' ? '장소 선택' : `${step.place} · 종류 선택`;

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
      >
        <div className="sheet__handle" />
        <div className="sheet__head">
          {step.name !== 'list' && (
            <button
              className="icon-btn sheet__back"
              type="button"
              aria-label="뒤로"
              onClick={() => setStep(step.name === 'type' ? { name: 'place' } : { name: 'list' })}
            >
              <ChevronLeft />
            </button>
          )}
          <h2 id="sheet-title" className="sheet__title">
            {title}
          </h2>
          <button className="icon-btn sheet__close" type="button" aria-label="닫기" onClick={onClose}>
            <Close />
          </button>
        </div>

        {step.name === 'list' && (
          <>
            {activities.length === 0 ? (
              <p className="sheet__empty">기록된 활동이 없습니다.</p>
            ) : (
              <ul className="sheet__list">
                {activities.map((a) => {
                  const total = shownGameTotal(a, matchCounts.get(a.id) ?? 0);
                  const main = (
                    <span className="activity__main">
                      <span className="activity__type">
                        <span className={`dot dot--${a.type}`} />
                        {TYPE_LABEL[a.type]}{a.source === 'venue' ? ' · 자동' : ''}
                      </span>
                      <span className="activity__place">{a.place ? displayPlace(a.place) : '장소 없음'}</span>
                      {a.type === 'training' && trainingSummary(a) && <span className="activity__note">{trainingSummary(a)}</span>}
                    </span>
                  );
                  // 게임은 눌러서 경기 기록을, 훈련은 눌러서 세부 내용을 연다. 다른 종류의 상세는 해당 기능 작업에서 더한다.
                  return a.type === 'game' || a.type === 'training' ? (
                    <li key={a.id}>
                      <button className={`activity activity--open activity--${a.type}`} type="button" onClick={() => onOpen(a)}>
                        {main}
                        {a.type === 'game' ? (
                          <span className="activity__count">
                            {a.gameTotal?.kind === 'review' && a.gameTotal.count > total.count
                              ? '추정 확인' : `${total.approximate ? '약 ' : ''}${total.count} 게임`}
                          </span>
                        ) : (
                          <span className="activity__arrow">
                            <ChevronRight />
                          </span>
                        )}
                      </button>
                    </li>
                  ) : (
                    <li key={a.id} className={`activity activity--${a.type}`}>
                      {main}
                      {a.source === 'venue' && (
                        <DeleteButton quiet question="자동 추가된 활동을 삭제할까요?" onConfirm={() => onDeleteAutomatic(a.id)} />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <button className="btn btn--primary btn--block" type="button" onClick={() => setStep({ name: 'place' })}>
              + 활동 추가
            </button>
          </>
        )}

        {step.name === 'place' && (
          <>
            <div className="choices">
              {places.map((p) => (
                <button key={p} className="btn btn--tonal btn--choice" type="button" onClick={() => setStep({ name: 'type', place: p })}>
                  {p}
                </button>
              ))}
            </div>
            <form className="sheet__custom" onSubmit={submitCustomPlace}>
              <label className="visually-hidden" htmlFor="custom-place">
                다른 장소
              </label>
              <input
                id="custom-place"
                className="career__input"
                type="text"
                placeholder="다른 장소 입력"
                maxLength={30}
                value={customPlace}
                onChange={(e) => setCustomPlace(e.target.value)}
              />
              <button className="btn btn--primary" type="submit" disabled={!customPlace.trim()}>
                다음
              </button>
            </form>
          </>
        )}

        {step.name === 'type' && (
          <div className="choices">
            {addableTypes(step.place).map((t) => (
              <button
                key={t}
                className={`btn btn--choice activity--${t}`}
                type="button"
                onClick={() => {
                  onAdd(step.place, t);
                  setCustomPlace('');
                  setStep({ name: 'list' });
                }}
              >
                <span className={`dot dot--${t}`} />
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
