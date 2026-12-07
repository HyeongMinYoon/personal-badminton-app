import { useEffect, useRef, useState } from 'react';
import { parseISODate, type ISODate } from '../lib/date';
import {
  CATEGORY_LABEL,
  categoryTotals,
  EXPENSE_CATEGORIES,
  expensesIn,
  formatWon,
  monthlyTotals,
  parseAmount,
  shortWon,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
} from '../lib/expenses';
import { ChevronLeft, ChevronRight, Plus } from './icons';

interface Props {
  expenses: Expense[];
  today: ISODate;
  /** id가 null이면 새 지출을 더하고, 아니면 그 지출을 고친다. */
  onSave: (id: string | null, input: ExpenseInput) => void;
  onDelete: (id: string) => void;
}

/** 요약, 월 내역, 입력(새 지출은 'new', 수정은 그 지출의 id) */
type View = { name: 'summary' } | { name: 'list' } | { name: 'form'; id: string | 'new'; from: 'summary' | 'list' };

/** 월별 막대가 가장 큰 달일 때의 높이(px). */
const BAR_MAX = 96;

/** 지출 화면(시안 2안): 연 합계와 월별 막대, 고른 달의 항목별 합계, 월 내역, 입력. */
export function ExpensesPage({ expenses, today, onSave, onDelete }: Props) {
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(today.slice(5, 7)));
  const [view, setView] = useState<View>({ name: 'summary' });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // 화면이 바뀌면 맨 위로 올리고 제목으로 초점을 옮긴다. 처음 열 때는 옮기지 않는다.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [view]);

  const monthItems = expensesIn(expenses, year, month);

  if (view.name === 'form') {
    const editing = view.id === 'new' ? null : expenses.find((e) => e.id === view.id) ?? null;
    const back = () => setView(view.from === 'list' ? { name: 'list' } : { name: 'summary' });
    return (
      <div className="detail">
        <div className="detail__head">
          <button className="icon-btn detail__back" type="button" aria-label="뒤로" onClick={back}>
            <ChevronLeft />
          </button>
          <div className="detail__titles">
            <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
              지출 {editing ? '수정' : '추가'}
            </h1>
          </div>
        </div>
        <ExpenseForm
          key={view.id}
          expense={editing}
          today={today}
          onSave={(input) => {
            onSave(editing ? editing.id : null, input);
            // 저장한 결제일의 연·월로 옮겨 방금 넣은 지출이 바로 보이게 한다.
            setYear(Number(input.date.slice(0, 4)));
            setMonth(Number(input.date.slice(5, 7)));
            back();
          }}
          onDelete={
            editing
              ? () => {
                  if (!window.confirm('이 지출을 삭제할까요?')) return;
                  onDelete(editing.id);
                  back();
                }
              : undefined
          }
        />
      </div>
    );
  }

  if (view.name === 'list') {
    const total = monthItems.reduce((sum, e) => sum + e.amount, 0);
    return (
      <div className="detail">
        <div className="detail__head">
          <button className="icon-btn detail__back" type="button" aria-label="지출 요약으로" onClick={() => setView({ name: 'summary' })}>
            <ChevronLeft />
          </button>
          <div className="detail__titles">
            <p className="detail__date">{year}년</p>
            <h1 ref={headingRef} className="detail__place" tabIndex={-1}>
              {month}월 내역
            </h1>
          </div>
          <p className="detail__count">{formatWon(total)}원</p>
        </div>
        {monthItems.length === 0 ? (
          <p className="detail__empty">내역 없음</p>
        ) : (
          <ul className="expense-list">
            {monthItems.map((e) => (
              <li key={e.id}>
                <button className="expense" type="button" onClick={() => setView({ name: 'form', id: e.id, from: 'list' })}>
                  <span className="expense__date">
                    {Number(e.date.slice(5, 7))}.{e.date.slice(8, 10)}
                  </span>
                  <span className="expense__body">
                    <span className="expense__category">{CATEGORY_LABEL[e.category]}</span>
                    {e.memo && <span className="expense__memo">{e.memo}</span>}
                  </span>
                  <span className="expense__amount">{formatWon(e.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className="btn btn--primary btn--block" type="button" onClick={() => setView({ name: 'form', id: 'new', from: 'list' })}>
          + 지출
        </button>
      </div>
    );
  }

  const months = monthlyTotals(expenses, year);
  const yearTotal = months.reduce((a, b) => a + b, 0);
  const maxMonth = Math.max(...months);
  const categories = categoryTotals(expenses, year, month);
  const maxCategory = Math.max(...categories.map((c) => c.total));

  return (
    <div className="page expenses">
      <div className="expenses__head">
        <h1 className="page__title">지출</h1>
        <button className="pill-btn" type="button" aria-label="지출 추가" onClick={() => setView({ name: 'form', id: 'new', from: 'summary' })}>
          <Plus />
          지출
        </button>
      </div>

      <div className="expenses__year">
        <button className="icon-btn" type="button" aria-label="이전 해" onClick={() => setYear(year - 1)}>
          <ChevronLeft />
        </button>
        <h2 className="calendar__title" aria-live="polite">
          {year}년
        </h2>
        <button className="icon-btn" type="button" aria-label="다음 해" onClick={() => setYear(year + 1)}>
          <ChevronRight />
        </button>
      </div>

      <div>
        <p className="expenses__label">연 합계</p>
        <p className="expenses__total">
          {formatWon(yearTotal)}
          <span>원</span>
        </p>
      </div>

      <div className="month-bars" role="group" aria-label={`${year}년 월별 지출`}>
        <div className="month-bars__plot">
          {months.map((total, i) => {
            const selected = i + 1 === month;
            return (
              <button
                key={i}
                type="button"
                className="month-bars__col"
                aria-pressed={selected}
                aria-label={`${i + 1}월 ${formatWon(total)}원`}
                onClick={() => setMonth(i + 1)}
              >
                {selected && total > 0 && <span className="month-bars__value">{shortWon(total)}</span>}
                {total > 0 && (
                  <span className="month-bars__bar" style={{ height: Math.max(2, Math.round((total / maxMonth) * BAR_MAX)) }} />
                )}
              </button>
            );
          })}
        </div>
        <div className="month-bars__axis" aria-hidden="true">
          {months.map((_, i) => (
            <span key={i} className={i + 1 === month ? 'month-bars__tick month-bars__tick--current' : 'month-bars__tick'}>
              {i + 1}
            </span>
          ))}
        </div>
      </div>

      <section className="expenses__month">
        <h2 className="expenses__month-title">
          <span>{month}월 항목별</span>
          <span>{formatWon(months[month - 1])}원</span>
        </h2>
        <ul className="category-bars">
          {categories.map((c) => (
            <li key={c.category} className="category-bars__row">
              <span className="category-bars__name">{CATEGORY_LABEL[c.category]}</span>
              <span className="category-bars__track">
                {c.total > 0 && <span className="category-bars__bar" style={{ width: `${(c.total / maxCategory) * 100}%` }} />}
              </span>
              <span className="category-bars__amount">{formatWon(c.total)}</span>
            </li>
          ))}
        </ul>
      </section>

      <button className="btn btn--tonal btn--block expenses__more" type="button" onClick={() => setView({ name: 'list' })}>
        <span>
          {month}월 내역 {monthItems.length}건 보기
        </span>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

function ExpenseForm({
  expense,
  today,
  onSave,
  onDelete,
}: {
  expense: Expense | null;
  today: ISODate;
  onSave: (input: ExpenseInput) => void;
  onDelete?: () => void;
}) {
  const [amount, setAmount] = useState(expense ? formatWon(expense.amount) : '');
  const [date, setDate] = useState<ISODate>(expense?.date ?? today);
  const [category, setCategory] = useState<ExpenseCategory | null>(expense?.category ?? null);
  const [memo, setMemo] = useState(expense?.memo ?? '');

  const parsed = parseAmount(amount);
  const ready = parsed !== null && category !== null && parseISODate(date) !== null;

  // 숫자만 받아 세 자리마다 쉼표를 넣는다.
  const changeAmount = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    setAmount(digits ? formatWon(Number(digits)) : '');
  };

  return (
    <form
      className="match-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed === null || category === null || !parseISODate(date)) return;
        onSave({ date, amount: parsed, category, memo });
      }}
    >
      <div className="match-form__row">
        <label className="field field--grow">
          <span className="score-field__label">금액(원)</span>
          <input
            className="score-field__input field__amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(e) => changeAmount(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="score-field__label">결제일</span>
          <input className="field__date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      <section className="players" role="group" aria-labelledby="category-title">
        <h2 id="category-title" className="players__title">
          항목
        </h2>
        <div className="chips">
          {EXPENSE_CATEGORIES.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </section>

      <label className="field">
        <span className="score-field__label">메모</span>
        <input
          className="career__input field__memo"
          type="text"
          maxLength={30}
          autoComplete="off"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
      </label>

      <button className="btn btn--primary btn--block" type="submit" disabled={!ready}>
        저장
      </button>
      {onDelete && (
        <button className="btn btn--block btn--danger" type="button" onClick={onDelete}>
          삭제
        </button>
      )}
    </form>
  );
}
