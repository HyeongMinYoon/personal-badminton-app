import { useState, type FormEvent } from 'react';
import { careerLabel, defaultStartDate, formatDotDate, type ISODate } from '../lib/date';

interface Props {
  startDate: ISODate | null;
  today: ISODate;
  onSaveStartDate: (date: ISODate) => void;
}

/** 구력 D+숫자와 입문일 설정. 입문일이 없으면 입력 양식을 먼저 보여준다. */
export function CareerHeader({ startDate, today, onSaveStartDate }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const showForm = editing || startDate === null;
  const value = draft || startDate || defaultStartDate(today);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value || value > today) return;
    onSaveStartDate(value);
    setEditing(false);
    setDraft('');
  };

  return (
    <div className="career">
      <h1 className="career__count">{startDate ? careerLabel(startDate, today) : 'D+?'}</h1>
      {showForm ? (
        <form className="career__form" onSubmit={submit}>
          <label className="career__label" htmlFor="start-date">
            입문일 (연도를 확인해 주세요)
          </label>
          <div className="career__row">
            <input
              id="start-date"
              className="career__input"
              type="date"
              required
              max={today}
              value={value}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button className="btn btn--primary" type="submit">
              저장
            </button>
            {startDate && (
              <button
                className="btn btn--tonal"
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft('');
                }}
              >
                취소
              </button>
            )}
          </div>
        </form>
      ) : (
        <button className="career__meta" type="button" onClick={() => setEditing(true)}>
          구력 · {formatDotDate(startDate!)} 입문
        </button>
      )}
    </div>
  );
}
