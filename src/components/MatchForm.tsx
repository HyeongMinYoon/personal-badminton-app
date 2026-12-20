import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  MAX_OPPONENTS,
  parseLoserScore,
  RESULT_LABEL,
  scoreText,
  type Match,
  type MatchInput,
  type MatchResult,
  type Person,
} from '../lib/matches';
import { DeleteButton } from './DeleteButton';

interface Props {
  /** 수정할 경기. 새 경기면 null */
  match: Match | null;
  /** 이 활동의 장소에 등록한 사람 */
  people: Person[];
  placeLabel: string;
  onAddPerson: (name: string) => void;
  onSave: (input: MatchInput) => void;
  /** 저장한 경기를 고칠 때만 넘긴다. 있으면 삭제 버튼을 보여준다. */
  onDelete?: () => void;
}

const RESULTS: MatchResult[] = ['win', 'loss'];

/** 입력한 점수가 어느 팀의 점수인지 알려주는 이름. */
const SCORE_LABEL: Record<MatchResult, string> = { win: '상대 팀 점수', loss: '우리 팀 점수' };

/** 경기 한 판의 입력 화면. 승패와 패한 팀 점수만으로 저장할 수 있고 선수는 비워둘 수 있다. */
export function MatchForm({ match, people, placeLabel, onAddPerson, onSave, onDelete }: Props) {
  const [result, setResult] = useState<MatchResult | null>(match?.result ?? null);
  const [score, setScore] = useState(match?.loserScore?.toString() ?? '');
  const [partnerId, setPartnerId] = useState<string | null>(match?.partnerId ?? null);
  const [opponentIds, setOpponentIds] = useState<string[]>(match?.opponentIds ?? []);
  const [newName, setNewName] = useState('');
  const resultRefs = useRef<Partial<Record<MatchResult, HTMLButtonElement | null>>>({});

  const loserScore = parseLoserScore(score);
  const ready = result !== null && (loserScore !== null || (match?.loserScore === null && score === ''));

  // 라디오 묶음의 키보드 조작: 방향키로 승과 패를 오가며 고른다.
  const onResultKey = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    // 지금 초점이 있는 쪽의 반대편을 고른다. 아직 고르지 않은 상태에서도 같은 규칙이다.
    const focused = RESULTS.find((r) => resultRefs.current[r] === document.activeElement) ?? result;
    const next: MatchResult = focused === 'win' ? 'loss' : 'win';
    setResult(next);
    resultRefs.current[next]?.focus();
  };

  const toggleOpponent = (id: string) => {
    setOpponentIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(0, MAX_OPPONENTS)));
  };

  const submitPerson = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddPerson(newName);
    setNewName('');
  };

  const save = () => {
    if (result === null || !ready) return;
    // 이름을 적어두고 추가를 누르지 않았어도 그 사람이 장소에 등록되도록 한다.
    if (newName.trim()) onAddPerson(newName);
    onSave({ result, loserScore, partnerId, opponentIds });
  };

  return (
    <div className="match-form">
      <div className="match-form__row">
        <div className="segmented" role="radiogroup" aria-label="내 팀 승패" onKeyDown={onResultKey}>
          {RESULTS.map((r, i) => (
            <button
              key={r}
              ref={(el) => {
                resultRefs.current[r] = el;
              }}
              type="button"
              role="radio"
              aria-checked={result === r}
              tabIndex={result === r || (result === null && i === 0) ? 0 : -1}
              className={`segmented__item segmented__item--${r}`}
              onClick={() => setResult(r)}
            >
              {RESULT_LABEL[r]}
            </button>
          ))}
        </div>
        <label className="score-field">
          <span className="score-field__label">{result ? SCORE_LABEL[result] : '패한 팀 점수'}</span>
          <input
            className="score-field__input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            autoComplete="off"
            value={score}
            onChange={(e) => setScore(e.target.value.replace(/\D/g, ''))}
          />
        </label>
      </div>
      {/* 전체 점수(우리 팀–상대 팀). 값이 없을 때도 자리를 유지해 아래 내용이 밀리지 않게 한다. */}
      <p className="match-form__preview" aria-live="polite">
        {result !== null && loserScore !== null && (
          <>
            <span className="visually-hidden">전체 점수, 우리 팀–상대 팀 순서 </span>
            {scoreText(result, loserScore)}
          </>
        )}
      </p>

      <section className="players" role="group" aria-labelledby="partner-title">
        <h2 id="partner-title" className="players__title">
          파트너
        </h2>
        {people.length === 0 ? (
          <p className="players__empty">등록한 사람 없음</p>
        ) : (
          <div className="chips">
            {people.map((p) => (
              <button
                key={p.id}
                type="button"
                className="chip"
                aria-pressed={partnerId === p.id}
                disabled={opponentIds.includes(p.id)}
                onClick={() => setPartnerId(partnerId === p.id ? null : p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="players" role="group" aria-labelledby="opponent-title">
        <h2 id="opponent-title" className="players__title">
          상대 <span className="players__count">{opponentIds.length}/{MAX_OPPONENTS}</span>
        </h2>
        {people.length > 0 && (
          <div className="chips">
            {people.map((p) => {
              const picked = opponentIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className="chip"
                  aria-pressed={picked}
                  disabled={partnerId === p.id || (!picked && opponentIds.length >= MAX_OPPONENTS)}
                  onClick={() => toggleOpponent(p.id)}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <form className="sheet__custom" onSubmit={submitPerson}>
        <label className="visually-hidden" htmlFor="new-person">
          {placeLabel}에 새 사람 추가
        </label>
        <input
          id="new-person"
          className="career__input"
          type="text"
          placeholder="새 사람 이름"
          maxLength={20}
          autoComplete="off"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button className="btn btn--tonal" type="submit" disabled={!newName.trim()}>
          추가
        </button>
      </form>

      <button className="btn btn--primary btn--block" type="button" disabled={!ready} onClick={save}>
        저장
      </button>
      {onDelete && <DeleteButton question="이 경기를 삭제할까요?" onConfirm={onDelete} />}
    </div>
  );
}
