import { useEffect, useRef, useState } from 'react';

/**
 * Unsaved-changes safety catch. Takes a snapshot of the form (via `snapshot`)
 * once its initial state has settled, and reports it dirty when the current
 * snapshot differs (or `extraDirty` is true). Closing or reloading the tab
 * asks while dirty. `confirmDiscard()` asks before throwing edits away.
 */
export function useUnsavedChangesGuard({ snapshot, extraDirty = false, saved = false, name }: {
  snapshot: () => string; extraDirty?: boolean; saved?: boolean; name: string;
}) {
  const initialSnapshot = useRef<string | undefined>(undefined);
  const [armed, setArmed] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setArmed(true), 0); return () => clearTimeout(timer); }, []);
  useEffect(() => { if (armed && initialSnapshot.current === undefined) initialSnapshot.current = snapshot(); });
  const isDirtyRef = useRef<() => boolean>(() => false);
  isDirtyRef.current = () => !saved && initialSnapshot.current !== undefined && (initialSnapshot.current !== snapshot() || extraDirty);
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (isDirtyRef.current()) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);
  const confirmDiscard = () => !isDirtyRef.current() || window.confirm(`Discard your unsaved changes to “${name}”?\n\nChoose Cancel to keep editing, then save.`);
  return { confirmDiscard, isDirty: () => isDirtyRef.current() };
}

/**
 * Modal dialog keyboard behaviour: focuses the first control, Esc calls
 * `onEscape`, Tab/Shift+Tab stay inside the dialog, and focus returns to
 * where it was when the dialog closes. Attach the returned ref to the dialog.
 */
export function useDialogKeyboard(onEscape: () => void) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('input, textarea, select, button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') { event.preventDefault(); onEscapeRef.current(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      // Another dialog opened on top (link panel, preview) handles its own focus.
      const activeDialog = (document.activeElement as HTMLElement | null)?.closest('[aria-modal="true"]');
      if (activeDialog && activeDialog !== dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])')]
        .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previousFocus?.focus?.(); };
  }, []);
  return dialogRef;
}
