import { useState, type FormEvent } from 'react';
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

interface Props {
  /** 수정할 경기. 새 경기면 null */
  match: Match | null;
  /** 이 활동의 장소에 등록한 사람 */
  people: Person[];
  placeLabel: string;
  onAddPerson: (name: string) => void;
  onSave: (input: MatchInput) => void;
}

const RESULTS: MatchResult[] = ['win', 'loss'];

/** 입력한 점수가 어느 팀의 점수인지 알려주는 이름. */
const SCORE_LABEL: Record<MatchResult, string> = { win: '상대 팀 점수', loss: '우리 팀 점수' };

/** 경기 한 판의 입력 화면. 승패와 패한 팀 점수만으로 저장할 수 있고 선수는 비워둘 수 있다. */
export function MatchForm({ match, people, placeLabel, onAddPerson, onSave }: Props) {
  const [result, setResult] = useState<MatchResult | null>(match?.result ?? null);
  const [score, setScore] = useState(match ? String(match.loserScore) : '');
  const [partnerId, setPartnerId] = useState<string | null>(match?.partnerId ?? null);
  const [opponentIds, setOpponentIds] = useState<string[]>(match?.opponentIds ?? []);
  const [newName, setNewName] = useState('');

  const loserScore = parseLoserScore(score);
  const ready = result !== null && loserScore !== null;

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
    if (result === null || loserScore === null) return;
    onSave({ result, loserScore, partnerId, opponentIds });
  };

  return (
    <div className="match-form">
      <div className="match-form__row">
        <div className="segmented" role="radiogroup" aria-label="내 팀 승패">
          {RESULTS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={result === r}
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
      <p className="match-form__preview" aria-live="polite">
        {ready ? (
          <>
            <strong>{scoreText(result, loserScore)}</strong> 우리 팀–상대 팀
          </>
        ) : (
          '승패와 패한 팀 점수를 넣으면 전체 점수가 표시됩니다.'
        )}
      </p>

      <section className="players">
        <h2 className="players__title">파트너</h2>
        {people.length === 0 ? (
          <p className="players__empty">{placeLabel}에 등록한 사람이 없습니다. 아래에서 이름을 추가하세요.</p>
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

      <section className="players">
        <h2 className="players__title">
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
    </div>
  );
}
