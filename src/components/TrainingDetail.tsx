import { useEffect, useRef, useState } from 'react';
import { displayPlace, type Activity } from '../lib/activities';
import { formatKoreanDate } from '../lib/date';
import { cleanNote, MAX_NOTE, TRAINING_LABEL, trainingKind } from '../lib/training';
import { ChevronLeft } from './icons';

interface Props {
  activity: Activity;
  /** 세부 내용을 저장한다. 빈 글이면 세부 내용을 지운다. */
  onSave: (text: string) => void;
  onBack: () => void;
}

/**
 * 훈련 활동 하나의 상세: 날짜, 장소와 세부 내용 입력.
 * 입력란의 이름표는 장소에 따라 바뀐다(집: 벽치기, 헬스장: 헬스, 그 밖: 훈련).
 */
export function TrainingDetail({ activity, onSave, onBack }: Props) {
  const saved = activity.note ?? '';
  const [text, setText] = useState(saved);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const label = TRAINING_LABEL[trainingKind(activity.place)];

  // 화면을 열면 맨 위로 올리고 제목으로 초점을 옮긴다.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, []);

  return (
    <div className="detail">
      <div className="detail__head">
        <button className="icon-btn detail__back" type="button" aria-label="활동 목록으로" onClick={onBack}>
          <ChevronLeft />
        </button>
        <div className="detail__titles">
          <p className="detail__date">{formatKoreanDate(activity.date)} · 훈련</p>
          <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
            {activity.place ? displayPlace(activity.place) : '장소 없음'}
          </h1>
        </div>
      </div>
      <form
        className="match-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(text);
          onBack();
        }}
      >
        <label className="field">
          <span className="score-field__label">{label}</span>
          <textarea className="career__input note-input" rows={8} maxLength={MAX_NOTE} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {/* 저장된 내용과 같으면 저장할 것이 없다. */}
        <button className="btn btn--primary btn--block" type="submit" disabled={cleanNote(text) === saved}>
          저장
        </button>
      </form>
    </div>
  );
}
