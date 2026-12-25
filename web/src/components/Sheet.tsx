import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

/** A short errand over the page. The browser's own dialog keeps the focus inside and gives it back. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  // Closed before it leaves the page, so the browser hands the focus back to the button that opened it
  useLayoutEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    // A press on the dialog itself is a press on the veil: the content fills the dialog. Esc does the same for the keyboard.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog ref={box} aria-label={title} className="sheet" onCancel={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="h2">{title}</h2>
        <button type="button" className="btn bare round" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
