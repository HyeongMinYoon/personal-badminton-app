import { describe, expect, it } from 'vitest';
import {
  addPerson,
  createMatch,
  fullScore,
  matchCounts,
  matchesOf,
  parseLoserScore,
  peopleAt,
  playerNames,
  removeMatch,
  scoreText,
  updateMatch,
  winnerScore,
  type Person,
} from './matches';

describe('25점제 점수', () => {
  it('패한 팀이 23점 이하면 이긴 팀은 25점이다', () => {
    expect(winnerScore(0)).toBe(25);
    expect(winnerScore(17)).toBe(25);
    expect(winnerScore(23)).toBe(25);
  });

  it('패한 팀이 24점 이상이면 이긴 팀은 2점 더 얻는다', () => {
    expect(winnerScore(24)).toBe(26);
    expect(winnerScore(27)).toBe(29);
    expect(winnerScore(29)).toBe(31);
  });

  it('전체 점수를 우리 팀, 상대 팀 순서로 표시한다', () => {
    expect(scoreText('win', 17)).toBe('25–17');
    expect(scoreText('win', 24)).toBe('26–24');
    expect(scoreText('win', 27)).toBe('29–27');
    expect(scoreText('loss', 27)).toBe('27–29');
    expect(scoreText('win', 29)).toBe('31–29');
    expect(fullScore('loss', 17)).toEqual({ ours: 17, theirs: 25 });
  });

  it('0 이상의 정수만 점수로 읽는다', () => {
    expect(parseLoserScore('17')).toBe(17);
    expect(parseLoserScore(' 0 ')).toBe(0);
    expect(parseLoserScore('')).toBeNull();
    expect(parseLoserScore('-1')).toBeNull();
    expect(parseLoserScore('1.5')).toBeNull();
    expect(parseLoserScore('열일곱')).toBeNull();
  });
});

describe('경기', () => {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 10, 10, 0, s));
  const score = { result: 'win' as const, loserScore: 17, partnerId: null, opponentIds: [] };

  it('승패와 패한 팀 점수만으로 경기를 만든다', () => {
    const m = createMatch('a1', score, at(0));
    expect(m).toMatchObject({ activityId: 'a1', result: 'win', loserScore: 17, partnerId: null, opponentIds: [] });
  });

  it('선수를 나중에 넣어도 경기 수는 그대로다', () => {
    const first = createMatch('a1', score, at(0));
    const list = updateMatch([first], first.id, { ...score, partnerId: 'p1', opponentIds: ['p2', 'p3'] });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: first.id, partnerId: 'p1', opponentIds: ['p2', 'p3'], createdAt: first.createdAt });
  });

  it('같은 사람이 파트너와 상대에 함께 들어가지 않고 상대는 2명까지다', () => {
    const m = createMatch('a1', { ...score, partnerId: 'p1', opponentIds: ['p1', 'p2', 'p2', 'p3', 'p4'] }, at(0));
    expect(m.opponentIds).toEqual(['p2', 'p3']);
  });

  it('활동별로 경기를 나누고 기록한 순서로 센다', () => {
    const m1 = createMatch('a1', score, at(0));
    const m2 = createMatch('a2', { ...score, result: 'loss' }, at(1));
    const m3 = createMatch('a1', { ...score, loserScore: 24 }, at(2));
    const list = [m3, m2, m1];
    expect(matchesOf(list, 'a1').map((m) => m.id)).toEqual([m1.id, m3.id]);
    expect(matchesOf(list, 'a2').map((m) => m.id)).toEqual([m2.id]);
    expect(matchCounts(list).get('a1')).toBe(2);
    expect(matchCounts(list).get('a2')).toBe(1);
    expect(matchCounts(list).get('a3')).toBeUndefined();
  });

  it('경기 한 판을 삭제하면 그 경기만 빠지고 경기 수가 하나 줄어든다', () => {
    const { people, person } = addPerson([], '김민수', '수도클럽', at(0));
    const m1 = createMatch('a1', { ...score, partnerId: person!.id }, at(0));
    const m2 = createMatch('a1', { ...score, loserScore: 24 }, at(1));
    const m3 = createMatch('a2', { ...score, result: 'loss' }, at(2));
    const list = [m1, m2, m3];
    const next = removeMatch(list, m1.id);
    expect(next).toEqual([m2, m3]);
    expect(matchCounts(next).get('a1')).toBe(1);
    expect(matchCounts(next).get('a2')).toBe(1);
    // 원래 목록과 장소에 등록한 사람은 그대로다.
    expect(list).toHaveLength(3);
    expect(peopleAt(people, '수도클럽').map((p) => p.name)).toEqual(['김민수']);
  });

  it('없는 경기를 삭제하면 목록이 그대로다', () => {
    const m1 = createMatch('a1', score, at(0));
    expect(removeMatch([m1], '없는 경기')).toEqual([m1]);
  });
});

describe('장소별 사람', () => {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 10, 10, 0, s));

  it('등록한 장소의 사람만 보여준다', () => {
    let people: Person[] = [];
    people = addPerson(people, '김민수', '수도클럽', at(0)).people;
    people = addPerson(people, '이서연', 'REM²', at(1)).people;
    people = addPerson(people, '박지훈', '수도클럽', at(2)).people;
    expect(peopleAt(people, '수도클럽').map((p) => p.name)).toEqual(['김민수', '박지훈']);
    expect(peopleAt(people, 'REM²').map((p) => p.name)).toEqual(['이서연']);
    expect(peopleAt(people, '에이원')).toEqual([]);
  });

  it('예전 장소 이름으로 저장된 활동에서도 같은 목록을 쓴다', () => {
    const { people } = addPerson([], '이서연', 'REM2', at(0));
    expect(people[0].place).toBe('REM²');
    expect(peopleAt(people, 'REM2').map((p) => p.name)).toEqual(['이서연']);
  });

  it('같은 장소에 같은 이름은 한 번만 등록하고 다른 장소에는 따로 등록한다', () => {
    const first = addPerson([], ' 김민수 ', '수도클럽', at(0));
    const again = addPerson(first.people, '김민수', '수도클럽', at(1));
    expect(again.people).toHaveLength(1);
    expect(again.person?.id).toBe(first.person?.id);
    expect(addPerson(again.people, '김민수', 'REM²', at(2)).people).toHaveLength(2);
  });

  it('빈 이름은 등록하지 않는다', () => {
    expect(addPerson([], '   ', '수도클럽')).toEqual({ people: [], person: null });
  });

  it('경기의 선수 이름을 찾는다', () => {
    const { people, person } = addPerson([], '김민수', '수도클럽', at(0));
    const names = playerNames({ partnerId: person!.id, opponentIds: ['없는 사람'] }, people);
    expect(names).toEqual({ partner: '김민수', opponents: [] });
  });
});
