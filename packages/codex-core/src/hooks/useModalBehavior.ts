import { useEffect } from 'react';

/**
 * Lock document body scrolling while a modal or drawer is open and
 * dismiss it cleanly when Escape is pressed.
 */
export function useModalBehavior(open: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);
}
