import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BasicsPage } from './components/BasicsPage';
import { Calendar } from './components/Calendar';
import { CareerHeader } from './components/CareerHeader';
import { DaySheet } from './components/DaySheet';
import { DeleteButton } from './components/DeleteButton';
import { ExpensesPage } from './components/ExpensesPage';
import { GameDetail } from './components/GameDetail';
import { MonthSummary } from './components/MonthSummary';
import { RecordsPage, type RecordsPeriod } from './components/RecordsPage';
import type { StatSort } from './components/StatCards';
import { TabBar, type Tab } from './components/TabBar';
import { TrainingDetail } from './components/TrainingDetail';
import { activitiesByDate, activitiesOn, activityYears, createActivity, knownPlaces, recordPlaces, type ActivityType } from './lib/activities';
import { createBasic, placeBasic, removeBasic, renameBasic, type BasicStatus } from './lib/basics';
import { addMonths, toISODate, type ISODate } from './lib/date';
import { createExpense, removeExpense, updateExpense, type ExpenseInput } from './lib/expenses';
import { addPerson, createMatch, matchCounts, matchesOf, removeMatch, updateMatch, type MatchInput } from './lib/matches';
import { withRoster } from './lib/roster';
import { hasSample, refreshSample, withoutSample } from './lib/sample';
import { placeMonthStats } from './lib/stats';
import { loadData, saveData, type AppData } from './lib/storage';
import { monthSummary } from './lib/summary';
import { addExercise, knownExercises, removeGymEntry, saveGymEntry, type GymEntryInput } from './lib/gym';
import { setActivityDrills, setActivityNote, type DrillCounts } from './lib/training';

export default function App() {
  const [data, setData] = useState<AppData>(() => {
    const loaded = loadData();
    // 미리 등록하는 사람과 예시 기록을 판마다 한 번만 넣고, 예전 판의 예시 기록은 새 판으로 바꾼다.
    // 예시 경기가 등록한 사람을 쓰므로 사람을 먼저 넣는다. 저장에 실패해도 화면에는 보여준다.
    const seeded = refreshSample(withRoster(loaded));
    if (seeded !== loaded) saveData(seeded);
    return seeded;
  });
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState<ISODate>(() => toISODate(new Date()));
  const [tab, setTab] = useState<Tab>('calendar');
  const [shown, setShown] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const [selected, setSelected] = useState<ISODate | null>(null);
  /** 기록 화면에서 고른 장소. 앱을 켜 둔 동안 유지한다. */
  const [recordsPlace, setRecordsPlace] = useState<string | null>(null);
  /** 기록 화면에서 고른 연·월. 처음에는 이번 달이다. */
  const [recordsPeriod, setRecordsPeriod] = useState<RecordsPeriod>(() => ({
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  }));
  /** 기록 화면의 파트너 표와 상대 표를 줄 세우는 기준. 처음에는 경기 수다. */
  const [recordsSort, setRecordsSort] = useState<StatSort>({ partners: 'games', opponents: 'games' });
  /** 상세 화면을 열어 둔 게임 활동의 id */
  const [openId, setOpenId] = useState<string | null>(null);
  // 한 번의 조작에서 연달아 고쳐도 앞선 변경을 잃지 않도록 최신 데이터를 따로 들고 있는다.
  const latest = useRef(data);

  // 앱을 다시 화면에 띄웠을 때 날짜가 바뀌었으면 구력과 오늘 표시를 갱신한다.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setToday(toISODate(new Date()));
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const update = (change: (prev: AppData) => AppData) => {
    const next = change(latest.current);
    latest.current = next;
    setData(next);
    setSaveFailed(!saveData(next));
  };

  const byDate = useMemo(() => activitiesByDate(data.activities), [data.activities]);
  const places = useMemo(() => knownPlaces(data.activities), [data.activities]);
  const placesForRecords = useMemo(() => recordPlaces(data.activities), [data.activities]);
  const years = useMemo(() => activityYears(data.activities, Number(today.slice(0, 4))), [data.activities, today]);
  const counts = useMemo(() => matchCounts(data.matches), [data.matches]);
  // 달력에 보이는 달의 요약. 달을 넘기면 함께 바뀐다.
  const summary = useMemo(
    () => monthSummary(data.activities, data.matches, shown.year, shown.month),
    [data.activities, data.matches, shown.year, shown.month],
  );
  // 기록 화면에서 고른 장소와 연·월의 경기 집계. 장소를 고르기 전에는 계산하지 않는다.
  const recordsStats = useMemo(
    () =>
      recordsPlace ? placeMonthStats(data.activities, data.matches, data.people, recordsPlace, recordsPeriod.year, recordsPeriod.month) : null,
    [data.activities, data.matches, data.people, recordsPlace, recordsPeriod.year, recordsPeriod.month],
  );
  const sampleShown = useMemo(() => hasSample(data), [data]);
  const openActivity = openId ? data.activities.find((a) => a.id === openId && (a.type === 'game' || a.type === 'training')) ?? null : null;

  const shiftMonth = useCallback((step: 1 | -1) => setShown((s) => addMonths(s.year, s.month, step)), []);

  const addActivity = (place: string, type: ActivityType) => {
    if (!selected) return;
    const activity = createActivity({ date: selected, type, place });
    update((d) => ({ ...d, activities: [...d.activities, activity] }));
  };

  const saveMatch = (activityId: string, matchId: string | null, input: MatchInput) => {
    update((d) => ({
      ...d,
      matches: matchId ? updateMatch(d.matches, matchId, input) : [...d.matches, createMatch(activityId, input)],
    }));
  };

  // 경기 기록만 지운다. 활동과 장소별 사람 목록은 그대로 둔다.
  const deleteMatch = (matchId: string) => {
    update((d) => ({ ...d, matches: removeMatch(d.matches, matchId) }));
  };

  // 훈련의 세부 내용을 저장한다. 집 훈련은 종목별 횟수(drills)도 함께 저장하고, 다른 장소는 글만 저장한다.
  const saveTraining = (activityId: string, text: string, drills: DrillCounts | null) => {
    update((d) => {
      const activities = setActivityNote(d.activities, activityId, text);
      return { ...d, activities: drills ? setActivityDrills(activities, activityId, drills) : activities };
    });
  };

  // 헬스 종목 줄을 더하거나 고친다. 처음 쓰는 종목 이름은 고를 수 있는 목록에도 등록한다.
  const saveGym = (activityId: string, entryId: string | null, input: GymEntryInput) => {
    update((d) => ({
      ...d,
      exercises: addExercise(d.exercises, input.exercise),
      activities: saveGymEntry(d.activities, activityId, entryId, input),
    }));
  };

  const deleteGym = (activityId: string, entryId: string) => {
    update((d) => ({ ...d, activities: removeGymEntry(d.activities, activityId, entryId) }));
  };

  const registerExercise = (name: string) => {
    update((d) => ({ ...d, exercises: addExercise(d.exercises, name) }));
  };

  const registerPerson = (name: string, place: string | null) => {
    update((d) => ({ ...d, people: addPerson(d.people, name, place).people }));
  };

  const saveExpense = (id: string | null, input: ExpenseInput) => {
    update((d) => ({
      ...d,
      expenses: id ? updateExpense(d.expenses, id, input) : [...d.expenses, createExpense(input)],
    }));
  };

  const deleteExpense = (id: string) => {
    update((d) => ({ ...d, expenses: removeExpense(d.expenses, id) }));
  };

  const addBasic = (text: string) => {
    const card = createBasic(text);
    if (card) update((d) => ({ ...d, basics: [...d.basics, card] }));
  };

  const renameBasicCard = (id: string, text: string) => {
    update((d) => ({ ...d, basics: renameBasic(d.basics, id, text) }));
  };

  // 카드를 status 구역의 index번째 자리에 놓는다. 같은 구역 안의 순서 바꾸기도 여기서 처리한다.
  const placeBasicCard = (id: string, status: BasicStatus, index: number) => {
    update((d) => ({ ...d, basics: placeBasic(d.basics, id, status, index) }));
  };

  const deleteBasicCard = (id: string) => {
    update((d) => ({ ...d, basics: removeBasic(d.basics, id) }));
  };

  const clearSample = () => {
    update((d) => withoutSample(d));
  };

  const changeTab = (next: Tab) => {
    setSelected(null);
    setOpenId(null);
    setTab(next);
  };

  const saveAlert = saveFailed && (
    <p className="alert" role="alert">
      기기에 저장하지 못했습니다. 브라우저 저장 공간 설정을 확인해 주세요.
    </p>
  );

  if (tab === 'records') {
    return (
      <>
        <main className="app">
          <RecordsPage
            places={placesForRecords}
            place={recordsPlace}
            onPlaceChange={setRecordsPlace}
            years={years}
            period={recordsPeriod}
            onPeriodChange={setRecordsPeriod}
            stats={recordsStats}
            sort={recordsSort}
            onSortChange={setRecordsSort}
          />
        </main>
        <TabBar current={tab} onChange={changeTab} />
      </>
    );
  }

  if (tab === 'expenses') {
    return (
      <>
        <main className="app">
          {saveAlert && <div className="top">{saveAlert}</div>}
          <ExpensesPage expenses={data.expenses} today={today} onSave={saveExpense} onDelete={deleteExpense} />
        </main>
        <TabBar current={tab} onChange={changeTab} />
      </>
    );
  }

  if (tab === 'basics') {
    return (
      <>
        <main className="app">
          {saveAlert && <div className="top">{saveAlert}</div>}
          <BasicsPage cards={data.basics} onAdd={addBasic} onRename={renameBasicCard} onPlace={placeBasicCard} onDelete={deleteBasicCard} />
        </main>
        <TabBar current={tab} onChange={changeTab} />
      </>
    );
  }

  // 상세를 닫으면 selected가 남아 있어 그날의 활동 목록으로 돌아간다.
  if (openActivity?.type === 'training') {
    return (
      <>
        <main className="app">
          {saveAlert && <div className="top">{saveAlert}</div>}
          <TrainingDetail
            key={openActivity.id}
            activity={openActivity}
            onSave={(text, drills) => saveTraining(openActivity.id, text, drills)}
            exercises={knownExercises(data.exercises, data.activities)}
            onAddExercise={registerExercise}
            onSaveEntry={(entryId, input) => saveGym(openActivity.id, entryId, input)}
            onDeleteEntry={(entryId) => deleteGym(openActivity.id, entryId)}
            onBack={() => setOpenId(null)}
          />
        </main>
        <TabBar current={tab} onChange={changeTab} />
      </>
    );
  }

  if (openActivity) {
    return (
      <>
        <main className="app">
          {saveAlert && <div className="top">{saveAlert}</div>}
          <GameDetail
            key={openActivity.id}
            activity={openActivity}
            matches={matchesOf(data.matches, openActivity.id)}
            people={data.people}
            onSaveMatch={(matchId, input) => saveMatch(openActivity.id, matchId, input)}
            onDeleteMatch={deleteMatch}
            onAddPerson={(name) => registerPerson(name, openActivity.place)}
            onBack={() => setOpenId(null)}
          />
        </main>
        <TabBar current={tab} onChange={changeTab} />
      </>
    );
  }

  return (
    <>
      <main className="app">
        <div className="top">
          <CareerHeader today={today} />
          {saveAlert}
        </div>
        <Calendar
          year={shown.year}
          month={shown.month}
          today={today}
          selected={selected}
          activities={byDate}
          onShift={shiftMonth}
          onSelect={setSelected}
        />
        <MonthSummary month={shown.month} summary={summary} />
        {sampleShown && (
          <div className="sample-clear">
            <DeleteButton quiet label="예시 기록 지우기" confirmLabel="지우기" question="예시 기록을 모두 지울까요?" onConfirm={clearSample} />
          </div>
        )}
        {selected && (
          <DaySheet
            key={selected}
            date={selected}
            activities={activitiesOn(data.activities, selected)}
            places={places}
            matchCounts={counts}
            onOpen={(a) => setOpenId(a.id)}
            onAdd={addActivity}
            onClose={() => setSelected(null)}
          />
        )}
      </main>
      <TabBar current={tab} onChange={changeTab} />
    </>
  );
}
