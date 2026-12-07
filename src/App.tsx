import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar } from './components/Calendar';
import { CareerHeader } from './components/CareerHeader';
import { DaySheet } from './components/DaySheet';
import { TabBar, type Tab } from './components/TabBar';
import { activitiesOn, createActivity, knownPlaces, typesByDate, type ActivityType } from './lib/activities';
import { addMonths, toISODate, type ISODate } from './lib/date';
import { loadData, saveData, type AppData } from './lib/storage';

/** 본문을 아직 만들지 않은 메뉴의 안내. 각 화면은 해당 기능 작업에서 채운다. */
const PAGES: Record<Exclude<Tab, 'calendar'>, { title: string; note: string }> = {
  records: { title: '기록', note: '이전 게임 기록을 모아보는 화면입니다. 표시할 내용은 정한 뒤 구현합니다.' },
  basics: { title: '기본기', note: '레슨이나 경기 직전에 볼 한 줄 카드를 모아두는 화면입니다. 카드 작성과 상태 지정은 기본기 작업에서 구현합니다.' },
  expenses: { title: '지출', note: '결제 기록과 합계를 보는 화면입니다. 지출 작업에서 구현합니다.' },
};

export default function App() {
  const [data, setData] = useState<AppData>(() => loadData());
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState<ISODate>(() => toISODate(new Date()));
  const [tab, setTab] = useState<Tab>('calendar');
  const [shown, setShown] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const [selected, setSelected] = useState<ISODate | null>(null);

  // 앱을 다시 화면에 띄웠을 때 날짜가 바뀌었으면 구력과 오늘 표시를 갱신한다.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setToday(toISODate(new Date()));
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const update = (next: AppData) => {
    setData(next);
    setSaveFailed(!saveData(next));
  };

  const types = useMemo(() => typesByDate(data.activities), [data.activities]);
  const places = useMemo(() => knownPlaces(data.activities), [data.activities]);

  const shiftMonth = useCallback((step: 1 | -1) => setShown((s) => addMonths(s.year, s.month, step)), []);

  const addActivity = (place: string, type: ActivityType) => {
    if (!selected) return;
    update({ ...data, activities: [...data.activities, createActivity({ date: selected, type, place })] });
  };

  const changeTab = (next: Tab) => {
    setSelected(null);
    setTab(next);
  };

  if (tab !== 'calendar') {
    const page = PAGES[tab];
    return (
      <>
        <main className="app">
          <div className="page">
            <h1 className="page__title">{page.title}</h1>
            <p className="page__note">{page.note}</p>
          </div>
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
          {saveFailed && (
            <p className="alert" role="alert">
              기기에 저장하지 못했습니다. 브라우저 저장 공간 설정을 확인해 주세요.
            </p>
          )}
        </div>
        <Calendar
          year={shown.year}
          month={shown.month}
          today={today}
          selected={selected}
          types={types}
          onShift={shiftMonth}
          onSelect={setSelected}
        />
        {selected && (
          <DaySheet
            key={selected}
            date={selected}
            activities={activitiesOn(data.activities, selected)}
            places={places}
            onAdd={addActivity}
            onClose={() => setSelected(null)}
          />
        )}
      </main>
      <TabBar current={tab} onChange={changeTab} />
    </>
  );
}
