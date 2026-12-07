import { useEffect, useRef, useState } from 'react';

interface Props {
  /** 다시 물을 때 보여주는 문장. 예: 이 경기를 삭제할까요? */
  question: string;
  onConfirm: () => void;
  /** 처음 보이는 버튼의 글자. 기본은 삭제 */
  label?: string;
  /** 다시 물을 때 지우는 쪽 버튼의 글자. 기본은 삭제 */
  confirmLabel?: string;
  /** true면 화면 폭을 채우지 않는 작고 옅은 버튼으로 보여준다. */
  quiet?: boolean;
}

/**
 * 삭제 버튼. 한 번 누르면 같은 자리에서 다시 묻고, 거기서 삭제를 눌러야 지운다.
 * 브라우저 확인 창을 띄울 수 없는 환경에서도 동작하도록 화면 안에서 묻는다.
 */
export function DeleteButton({ question, onConfirm, label = '삭제', confirmLabel = '삭제', quiet = false }: Props) {
  const [asking, setAsking] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // 다시 묻는 동안에는 지우지 않는 쪽(취소)에 초점을 둔다.
  useEffect(() => {
    if (asking) cancelRef.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <button className={quiet ? 'btn btn--quiet' : 'btn btn--block btn--danger'} type="button" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }

  return (
    <div className="confirm" role="group" aria-label={question}>
      <p className="confirm__text">{question}</p>
      <div className="confirm__actions">
        <button ref={cancelRef} className="btn btn--tonal" type="button" onClick={() => setAsking(false)}>
          취소
        </button>
        <button className="btn btn--danger-solid" type="button" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
