import type { ReactNode } from 'react';
import { BasicsIcon, CalendarIcon, CardIcon, ListIcon } from './icons';

export type Tab = 'calendar' | 'records' | 'basics' | 'expenses';

/** 하단 메뉴 순서: 캘린더 · 기록 · 기본기 · 지출 */
export const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'calendar', label: '캘린더', icon: <CalendarIcon /> },
  { id: 'records', label: '기록', icon: <ListIcon /> },
  { id: 'basics', label: '기본기', icon: <BasicsIcon /> },
  { id: 'expenses', label: '지출', icon: <CardIcon /> },
];

export function TabBar({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="하단 메뉴">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`tabbar__item${tab.id === current ? ' tabbar__item--current' : ''}`}
          aria-current={tab.id === current ? 'page' : undefined}
          onClick={() => onChange(tab.id)}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
