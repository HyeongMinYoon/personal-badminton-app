import { useEffect, useMemo, useState } from 'react';
import { Calendar } from './components/Calendar';
import { CareerHeader } from './components/CareerHeader';
import { DaySheet } from './components/DaySheet';
import { ChevronLeft, ChevronRight, Note } from './components/icons';
import { activitiesOn, createActivity, knownPlaces, typesByDate, type ActivityType } from './lib/activities';
import { addMonths, toISODate, type ISODate } from './lib/date';
import { loadData, saveData, type AppData } from './lib/storage';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadData());
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState<ISODate>(() => toISODate(new Date()));
  const [view, setView] = useState<'home' | 'review'>('home');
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

  const addActivity = (place: string, type: ActivityType) => {
    if (!selected) return;
    update({ ...data, activities: [...data.activities, createActivity({ date: selected, type, place })] });
  };

  if (view === 'review') {
    return (
      <main className="app">
        <div className="page-head">
          <button className="icon-btn" type="button" aria-label="첫 화면으로" onClick={() => setView('home')}>
            <ChevronLeft />
          </button>
          <h1 className="page-head__title">복기 보기</h1>
        </div>
        <p className="page-note">복기 카드 작성과 상태 지정은 복기 페이지 작업에서 구현합니다.</p>
      </main>
    );
  }

  return (
    <main className="app">
      <div className="top">
        <CareerHeader
          startDate={data.startDate}
          today={today}
          onSaveStartDate={(startDate) => update({ ...data, startDate })}
        />
        <button className="review-btn" type="button" onClick={() => setView('review')}>
          <span className="review-btn__icon">
            <Note />
          </span>
          <span className="review-btn__label">복기 보기</span>
          <span className="review-btn__icon">
            <ChevronRight size={18} />
          </span>
        </button>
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
        onPrev={() => setShown(addMonths(shown.year, shown.month, -1))}
        onNext={() => setShown(addMonths(shown.year, shown.month, 1))}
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
  );
}
