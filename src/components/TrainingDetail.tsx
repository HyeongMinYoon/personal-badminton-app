import { useEffect, useRef, useState } from 'react';
import { displayPlace, type Activity } from '../lib/activities';
import { formatKoreanDate } from '../lib/date';
import { cleanNote, HOME_DRILLS, MAX_NOTE, parseDrillCount, TRAINING_LABEL, trainingKind, type DrillCounts, type DrillKey } from '../lib/training';
import type { GymEntryInput } from '../lib/gym';
import { GymDetail } from './GymDetail';
import { ChevronLeft } from './icons';

interface Props {
  activity: Activity;
  /**
   * 세부 내용을 저장한다. text는 글로 적은 내용(빈 글이면 지움)이고,
   * drills는 집 훈련의 종목별 횟수다. 집이 아닌 장소에서는 null을 넘긴다.
   */
  onSave: (text: string, drills: DrillCounts | null) => void;
  /** 헬스 훈련에서 고를 수 있는 종목 이름 */
  exercises: string[];
  onAddExercise: (name: string) => void;
  /** 헬스 종목 줄을 저장한다. entryId가 null이면 새 줄을 더한다. */
  onSaveEntry: (entryId: string | null, input: GymEntryInput) => void;
  onDeleteEntry: (entryId: string) => void;
  onBack: () => void;
}

/** 훈련 활동 하나의 상세. 장소에 따라 헬스장은 종목 줄 화면을, 그 밖은 횟수나 글을 적는 화면을 보여준다. */
export function TrainingDetail(props: Props) {
  if (trainingKind(props.activity.place) === 'gym') {
    return (
      <GymDetail
        activity={props.activity}
        exercises={props.exercises}
        onAddExercise={props.onAddExercise}
        onSaveEntry={props.onSaveEntry}
        onDeleteEntry={props.onDeleteEntry}
        onSaveNote={(text) => props.onSave(text, null)}
        onBack={props.onBack}
      />
    );
  }
  return <NoteDetail activity={props.activity} onSave={props.onSave} onBack={props.onBack} />;
}

/**
 * 집과 그 밖의 장소의 훈련 상세: 날짜, 장소와 세부 내용 입력.
 * 집은 종목(벽치기, 그립 훈련)마다 횟수를 적고, 그 밖의 장소는 글로 적는다.
 * 집 훈련에 예전에 적어 둔 글이 있으면 메모로 함께 보여준다.
 */
function NoteDetail({ activity, onSave, onBack }: Pick<Props, 'activity' | 'onSave' | 'onBack'>) {
  const kind = trainingKind(activity.place);
  const savedNote = activity.note ?? '';
  const savedCount = (key: DrillKey) => activity.drills?.[key] ?? 0;
  const [text, setText] = useState(savedNote);
  // 횟수 입력란의 글자. 0회는 빈칸으로 보여준다.
  const [counts, setCounts] = useState<Record<DrillKey, string>>(() => ({
    wall: savedCount('wall') ? String(savedCount('wall')) : '',
    grip: savedCount('grip') ? String(savedCount('grip')) : '',
  }));
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 화면을 열면 맨 위로 올리고 제목으로 초점을 옮긴다.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, []);

  const home = kind === 'home';
  const showNote = !home || savedNote !== '';
  const parsed = HOME_DRILLS.map(({ key }) => [key, parseDrillCount(counts[key])] as const);
  const valid = !home || parsed.every(([, n]) => n !== null);
  const changed = cleanNote(text) !== savedNote || (home && parsed.some(([key, n]) => n !== savedCount(key)));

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
          if (!valid || !changed) return;
          onSave(text, home ? Object.fromEntries(parsed.map(([key, n]) => [key, n ?? 0])) : null);
          onBack();
        }}
      >
        {home && (
          <div className="count-fields">
            {HOME_DRILLS.map(({ key, label }) => (
              <label key={key} className="count-field">
                <span className="count-field__label">{label}</span>
                <input
                  className="score-field__input count-field__input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={5}
                  autoComplete="off"
                  placeholder="0"
                  aria-invalid={parseDrillCount(counts[key]) === null}
                  value={counts[key]}
                  onChange={(e) => setCounts({ ...counts, [key]: e.target.value })}
                />
                <span className="count-field__unit">회</span>
              </label>
            ))}
          </div>
        )}
        {showNote && (
          <label className="field">
            <span className="score-field__label">{TRAINING_LABEL[kind]}</span>
            <textarea className="career__input note-input" rows={8} maxLength={MAX_NOTE} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        )}
        {/* 저장된 내용과 같거나 횟수가 숫자가 아니면 저장할 수 없다. */}
        <button className="btn btn--primary btn--block" type="submit" disabled={!valid || !changed}>
          저장
        </button>
      </form>
    </div>
  );
}
