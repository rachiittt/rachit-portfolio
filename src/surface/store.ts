/**
 * The small public surface between React and the liquid. Components talk to this
 * object and never import Three.js, which loads later or not at all.
 */
export const surface = {
  /** Which project is in the window: 0 is the first, 1.5 is halfway to the third. Written by the gallery. */
  position: 0,
  /** A colour that wants to light the room for a moment, such as the project behind a chosen skill. */
  tint: null as string | null,
  /** True while the visitor presses and holds, so that dragging and selecting stand back. */
  holding: false,
  /** Set by the engine; asks for at least one frame. */
  wake: () => {},
  /** Set by the engine; re-reads the page after a route or layout change. */
  refresh: () => {},
};

const TAKEN = "a, button, input, select, textarea, summary, label, dialog, details, figure, img, table, pre, code, [role=tab], [role=option], .demo-panel, .arch";

/** Whether there are letters at this point, and not just the empty box of a heading or paragraph. */
function overText(x: number, y: number) {
  const caret = document.caretPositionFromPoint?.(x, y) ?? null;
  // Older Safari has the same thing under another name.
  const old = caret ? null : (document as Document & { caretRangeFromPoint?(x: number, y: number): Range | null }).caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode ?? old?.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE) return false;
  const range = document.createRange();
  range.selectNodeContents(node);
  for (const r of range.getClientRects()) if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 2 && y <= r.bottom + 2) return true;
  return false;
}

/** Empty ground: somewhere a press means nothing else. Text stays selectable and controls stay controls. */
export const isOpenGround = (target: EventTarget | null, x: number, y: number) => target instanceof Element && !target.closest(TAKEN) && !overText(x, y);

let dim: ReturnType<typeof setTimeout> | undefined;
/** Lets a colour light the room for a couple of seconds. */
export function tintRoom(color: string | null) {
  clearTimeout(dim);
  surface.tint = color;
  surface.wake();
  if (color) dim = setTimeout(() => { surface.tint = null; surface.wake(); }, 2400);
}
