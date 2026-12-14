import { useEffect, useRef, useState } from 'react';
import { displayPlace, type Activity } from '../lib/activities';
import { formatKoreanDate } from '../lib/date';
import {
  peopleAt,
  playerNames,
  RESULT_LABEL,
  scoreText,
  type Match,
  type MatchInput,
  type Person,
} from '../lib/matches';
import { ChevronLeft } from './icons';
import { MatchForm } from './MatchForm';
import { DeleteButton } from './DeleteButton';

interface Props {
  activity: Activity;
  /** 이 활동의 경기(기록한 순서) */
  matches: Match[];
  /** 등록한 사람 전체. 이 활동의 장소에 해당하는 사람만 골라 쓴다. */
  people: Person[];
  /** matchId가 null이면 새 경기를 더하고, 아니면 그 경기를 고친다. */
  onSaveMatch: (matchId: string | null, input: MatchInput) => void;
  onDeleteMatch: (matchId: string) => void;
  onAddPerson: (name: string) => void;
  onDeleteActivity?: () => void;
  onBack: () => void;
}

/** 목록을 보는 중이면 null, 새 경기는 'new', 수정은 그 경기의 id */
type Editing = null | 'new' | string;

function playersLine(match: Match, people: Person[]): string {
  const { partner, opponents } = playerNames(match, people);
  const parts: string[] = [];
  if (partner) parts.push(`파트너 ${partner}`);
  if (opponents.length > 0) parts.push(`상대 ${opponents.join(', ')}`);
  return parts.length > 0 ? parts.join(' · ') : '선수 미입력';
}

/** 게임 활동 하나의 상세: 날짜, 장소, 경기 수, 경기 목록과 경기 입력. */
export function GameDetail({ activity, matches, people, onSaveMatch, onDeleteMatch, onAddPerson, onDeleteActivity, onBack }: Props) {
  const [editing, setEditing] = useState<Editing>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 화면이 바뀔 때마다 맨 위로 올리고 제목으로 초점을 옮긴다.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [editing]);

  const placeLabel = activity.place ? displayPlace(activity.place) : '장소 없음';
  const placePeople = peopleAt(people, activity.place);
  const editingMatch = editing && editing !== 'new' ? matches.find((m) => m.id === editing) ?? null : null;

  if (editing) {
    const number = editingMatch ? matches.indexOf(editingMatch) + 1 : matches.length + 1;
    return (
      <div className="detail">
        <div className="detail__head">
          <button className="icon-btn detail__back" type="button" aria-label="경기 목록으로" onClick={() => setEditing(null)}>
            <ChevronLeft />
          </button>
          <div className="detail__titles">
            <p className="detail__date">
              {formatKoreanDate(activity.date)} · {placeLabel}
            </p>
            <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
              {number}번째 경기 {editingMatch ? '수정' : '추가'}
            </h1>
          </div>
        </div>
        <MatchForm
          key={editing}
          match={editingMatch}
          people={placePeople}
          placeLabel={placeLabel}
          onAddPerson={onAddPerson}
          onSave={(input) => {
            onSaveMatch(editingMatch ? editingMatch.id : null, input);
            setEditing(null);
          }}
          onDelete={
            editingMatch
              ? () => {
                  onDeleteMatch(editingMatch.id);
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
          <p className="detail__date">{formatKoreanDate(activity.date)} · 게임{activity.source === 'venue' ? ' · 자동 기록' : ''}</p>
          <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
            {placeLabel}
          </h1>
        </div>
        <p className="detail__count">{matches.length} 게임</p>
      </div>

      {matches.length === 0 ? (
        <p className="detail__empty">기록한 경기가 없습니다.</p>
      ) : (
        <ol className="match-list">
          {matches.map((m, i) => (
            <li key={m.id}>
              <button className="match" type="button" onClick={() => setEditing(m.id)}>
                <span className="match__no">{i + 1}</span>
                <span className={`match__result match__result--${m.result}`}>{RESULT_LABEL[m.result]}</span>
                <span className="match__body">
                  <span className="match__score">{scoreText(m.result, m.loserScore)}</span>
                  <span className="match__players">{playersLine(m, people)}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <button className="btn btn--primary btn--block" type="button" onClick={() => setEditing('new')}>
        + 경기
      </button>
      {onDeleteActivity && <DeleteButton label="자동 활동 삭제"
        question={matches.length > 0 ? `자동 활동과 연결된 경기 ${matches.length}건을 삭제할까요?` : '자동으로 추가된 활동을 삭제할까요?'}
        onConfirm={onDeleteActivity} />}
    </div>
  );
}
