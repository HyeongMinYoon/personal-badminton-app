import { useEffect, useRef, useState, type FormEvent } from 'react';
import { displayPlace, type Activity } from '../lib/activities';
import { formatKoreanDate } from '../lib/date';
import {
  cleanExercise,
  entryText,
  gymEntriesOf,
  MAX_EXERCISE_NAME,
  MAX_REPS,
  MAX_SETS,
  parseGymNumber,
  type GymEntry,
  type GymEntryInput,
} from '../lib/gym';
import { cleanNote, MAX_NOTE } from '../lib/training';
import { DeleteButton } from './DeleteButton';
import { ChevronLeft } from './icons';

interface Props {
  activity: Activity;
  /** 고를 수 있는 종목 이름 */
  exercises: string[];
  onAddExercise: (name: string) => void;
  /** entryId가 null이면 새 줄을 더하고, 아니면 그 줄을 고친다. */
  onSaveEntry: (entryId: string | null, input: GymEntryInput) => void;
  onDeleteEntry: (entryId: string) => void;
  /** 예전에 글로 적어 둔 내용을 고친다. 빈 글이면 지운다. */
  onSaveNote: (text: string) => void;
  onBack: () => void;
}

/** 종목 줄 목록, 또는 줄 하나의 입력(새 줄은 'new', 수정은 그 줄의 id) */
type Editing = null | 'new' | string;

/** 헬스장 훈련의 상세: 종목 줄(종목, 횟수, 세트) 목록과 줄 입력. */
export function GymDetail({ activity, exercises, onAddExercise, onSaveEntry, onDeleteEntry, onSaveNote, onBack }: Props) {
  const [editing, setEditing] = useState<Editing>(null);
  const savedNote = activity.note ?? '';
  const [note, setNote] = useState(savedNote);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 화면이 바뀔 때마다 맨 위로 올리고 제목으로 초점을 옮긴다.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [editing]);

  const entries = gymEntriesOf(activity);
  const placeLabel = activity.place ? displayPlace(activity.place) : '장소 없음';
  const editingEntry = editing && editing !== 'new' ? entries.find((e) => e.id === editing) ?? null : null;

  if (editing) {
    return (
      <div className="detail">
        <div className="detail__head">
          <button className="icon-btn detail__back" type="button" aria-label="종목 목록으로" onClick={() => setEditing(null)}>
            <ChevronLeft />
          </button>
          <div className="detail__titles">
            <p className="detail__date">
              {formatKoreanDate(activity.date)} · {placeLabel}
            </p>
            <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
              종목 {editingEntry ? '수정' : '추가'}
            </h1>
          </div>
        </div>
        <GymForm
          key={editing}
          entry={editingEntry}
          exercises={exercises}
          onAddExercise={onAddExercise}
          onSave={(input) => {
            onSaveEntry(editingEntry ? editingEntry.id : null, input);
            setEditing(null);
          }}
          onDelete={
            editingEntry
              ? () => {
                  onDeleteEntry(editingEntry.id);
                  setEditing(null);
                }
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="detail">
      <div className="detail__head">
        <button className="icon-btn detail__back" type="button" aria-label="활동 목록으로" onClick={onBack}>
          <ChevronLeft />
        </button>
        <div className="detail__titles">
          <p className="detail__date">{formatKoreanDate(activity.date)} · 훈련</p>
          <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
            {placeLabel}
          </h1>
        </div>
        <p className="detail__count">{entries.length} 종목</p>
      </div>

      {entries.length === 0 ? (
        <p className="detail__empty">기록한 종목이 없습니다.</p>
      ) : (
        <ol className="match-list">
          {entries.map((e) => (
            <li key={e.id}>
              <button className="match gym-entry" type="button" onClick={() => setEditing(e.id)}>
                <span className="gym-entry__name">{e.exercise}</span>
                <span className="gym-entry__count">{entryText(e)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <button className="btn btn--primary btn--block" type="button" onClick={() => setEditing('new')}>
        + 종목
      </button>

      {savedNote !== '' && (
        // 종목 줄로 적기 전에 글로 적어 둔 내용. 고치거나 비워서 지울 수 있다.
        <form
          className="match-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveNote(note);
          }}
        >
          <label className="field">
            <span className="score-field__label">메모</span>
            <textarea className="career__input note-input" rows={5} maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn btn--tonal btn--block" type="submit" disabled={cleanNote(note) === savedNote}>
            메모 저장
          </button>
        </form>
      )}
    </div>
  );
}

/** 종목 줄 하나의 입력 화면: 종목을 고르거나 새로 더하고, 횟수와 세트를 숫자로 적는다. */
function GymForm({
  entry,
  exercises,
  onAddExercise,
  onSave,
  onDelete,
}: {
  entry: GymEntry | null;
  exercises: string[];
  onAddExercise: (name: string) => void;
  onSave: (input: GymEntryInput) => void;
  onDelete?: () => void;
}) {
  const [exercise, setExercise] = useState<string | null>(entry?.exercise ?? null);
  const [reps, setReps] = useState(entry ? String(entry.reps) : '');
  const [sets, setSets] = useState(entry ? String(entry.sets) : '');
  const [newName, setNewName] = useState('');

  const typed = cleanExercise(newName);
  // 이름을 적어두고 추가를 누르지 않았어도 그 종목으로 저장한다.
  const chosen = exercise ?? (typed || null);
  const repsN = parseGymNumber(reps, MAX_REPS);
  const setsN = parseGymNumber(sets, MAX_SETS);
  const ready = chosen !== null && repsN !== null && setsN !== null;

  const submitExercise = (e: FormEvent) => {
    e.preventDefault();
    if (!typed) return;
    onAddExercise(typed);
    setExercise(typed);
    setNewName('');
  };

  const save = () => {
    if (chosen === null || repsN === null || setsN === null) return;
    onSave({ exercise: chosen, reps: repsN, sets: setsN });
  };

  return (
    <div className="match-form">
      <section className="players" role="group" aria-labelledby="exercise-title">
        <h2 id="exercise-title" className="players__title">
          종목
        </h2>
        {exercises.length === 0 ? (
          <p className="players__empty">등록한 종목 없음</p>
        ) : (
          <div className="chips">
            {exercises.map((name) => (
              <button key={name} type="button" className="chip" aria-pressed={exercise === name} onClick={() => setExercise(exercise === name ? null : name)}>
                {name}
              </button>
            ))}
          </div>
        )}
      </section>

      <form className="sheet__custom" onSubmit={submitExercise}>
        <label className="visually-hidden" htmlFor="new-exercise">
          새 종목 추가
        </label>
        <input
          id="new-exercise"
          className="career__input"
          type="text"
          placeholder="새 종목 이름"
          maxLength={MAX_EXERCISE_NAME}
          autoComplete="off"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button className="btn btn--tonal" type="submit" disabled={!typed}>
          추가
        </button>
      </form>

      <div className="gym-form__numbers">
        <label className="score-field gym-form__number">
          <span className="score-field__label">횟수</span>
          <input
            className="score-field__input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            autoComplete="off"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
        </label>
        <label className="score-field gym-form__number">
          <span className="score-field__label">세트</span>
          <input
            className="score-field__input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={2}
            autoComplete="off"
            value={sets}
            onChange={(e) => setSets(e.target.value)}
          />
        </label>
      </div>

      <button className="btn btn--primary btn--block" type="button" disabled={!ready} onClick={save}>
        저장
      </button>
      {onDelete && <DeleteButton question="이 종목을 삭제할까요?" onConfirm={onDelete} />}
    </div>
  );
}
