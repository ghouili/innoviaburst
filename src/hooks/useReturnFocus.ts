import { useCallback, useRef } from "react";

/**
 * Remembers what had focus when a dialog opened and gives focus back to it when
 * the dialog closes.
 *
 * Radix restores focus on its own, but only to the element that was focused when
 * its content mounted. That is not the trigger when one dialog hands over to
 * another (quick view to request form, request form to call form) or when the
 * trigger was re-rendered in between. So the trigger is captured during render,
 * on the false to true edge of `isOpen`, before any dialog effect has moved focus.
 *
 * Pass the returned handler to `onCloseAutoFocus` of the dialog content.
 * `fallback` names where focus goes when the trigger no longer exists.
 */
export function useReturnFocus(isOpen: boolean, fallback?: () => HTMLElement | null) {
  const trigger = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  if (typeof document !== "undefined") {
    if (isOpen && !wasOpen.current) {
      const active = document.activeElement;
      trigger.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }
    wasOpen.current = isOpen;
  }

  return useCallback((event: Event) => {
    const usable = (node: HTMLElement | null | undefined) =>
      !!node && node.isConnected && node.getClientRects().length > 0 && !node.closest('[aria-hidden="true"]');
    // The trigger may be gone by now (it sat in another dialog that has closed).
    // Then the caller's fallback, usually the control that opened that dialog.
    const el = usable(trigger.current) ? trigger.current : fallback?.() ?? null;
    if (usable(el)) {
      event.preventDefault();
      el.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
