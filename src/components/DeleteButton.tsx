import { useEffect, useRef, useState } from 'react';

interface Props {
  /** 다시 물을 때 보여주는 문장. 예: 이 경기를 삭제할까요? */
  question: string;
  onConfirm: () => void;
}

/**
 * 삭제 버튼. 한 번 누르면 같은 자리에서 다시 묻고, 거기서 삭제를 눌러야 지운다.
 * 브라우저 확인 창을 띄울 수 없는 환경에서도 동작하도록 화면 안에서 묻는다.
 */
export function DeleteButton({ question, onConfirm }: Props) {
  const [asking, setAsking] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // 다시 묻는 동안에는 지우지 않는 쪽(취소)에 초점을 둔다.
  useEffect(() => {
    if (asking) cancelRef.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <button className="btn btn--block btn--danger" type="button" onClick={() => setAsking(true)}>
        삭제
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
          삭제
        </button>
      </div>
    </div>
  );
}
