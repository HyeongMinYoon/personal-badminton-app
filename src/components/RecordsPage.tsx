import { ChevronDown } from './icons';

interface Props {
  /** 고를 수 있는 장소(기본 장소와 지금까지 기록한 장소) */
  places: string[];
  /** 고른 장소. 아직 고르지 않았으면 null */
  place: string | null;
  onChange: (place: string) => void;
}

/**
 * 기록 화면. 상단에서 장소를 먼저 고른다.
 * 고른 장소의 게임 기록 목록은 표시할 내용을 정한 뒤 이 아래에 더한다.
 */
export function RecordsPage({ places, place, onChange }: Props) {
  return (
    <div className="page">
      <h1 className="page__title">기록</h1>
      <label className="place-select">
        <span className="place-select__label">장소</span>
        {/* 휴대폰의 기본 선택 화면을 쓰도록 select를 그대로 두고 모양만 바꾼다. */}
        <select className={`place-select__input${place ? '' : ' place-select__input--empty'}`} value={place ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled>
            장소 선택
          </option>
          {places.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <span className="place-select__icon">
          <ChevronDown />
        </span>
      </label>
    </div>
  );
}
