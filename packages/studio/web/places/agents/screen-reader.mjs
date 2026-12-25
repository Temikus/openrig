// @ts-check
// Screen reader mode's announcements (xterm 5.5.0's live region), made to work while watching.
const CLEAR_MS = 500;
const STILL_MS = 1000, LONGEST_WAIT_MS = 5000;
const LAST_LINES = 15;   // room for a permission prompt, its choices and the line under them

/** The last lines with words on the terminal's screen, wherever the person has scrolled to. @param {any} term */
export function lastLines(term) {
  const b = term.buffer.active, out = [];
  for (let y = b.baseY; y < b.baseY + term.rows; y++) {
    const text = b.getLine(y)?.translateToString(true).trim() ?? "";
    if (/[\p{L}\p{N}]/u.test(text)) out.push(text);
  }
  return out.slice(-LAST_LINES).join("\n");
}

/** xterm keeps what it announced until a key or a blur: it reads the backlog again with every new line, and drops everything past 20 lines.
 *  In Watch no key comes, so a waiting prompt went unheard. So: clear after each announcement, and when lines were dropped, say the end of the
 *  screen once the output is still (or after LONGEST_WAIT_MS, if it never is). Call it each time screenReaderMode is turned on.
 *  @param {any} term @param {string} tooMuch xterm's own words for dropped lines */
export function announceOutput(term, tooMuch) {
  const region = term.element.querySelector(".xterm-accessibility .live-region");
  // xterm's own method, not public. A made-up blur would clear it too, but can send the agent a focus code.
  const clear = () => term._core._accessibilityManager.value?._clearLiveRegion();
  let clearing = 0, waiting = 0, droppedAt = 0;
  const sayEnd = () => { droppedAt = 0; if (!region.isConnected) return; clear(); region.textContent = lastLines(term); };
  const whenStill = () => {
    if (!droppedAt) return;
    clearTimeout(waiting); waiting = window.setTimeout(sayEnd, Math.max(0, Math.min(STILL_MS, droppedAt + LONGEST_WAIT_MS - Date.now())));
  };
  new MutationObserver(() => {
    if (!region.textContent) return;
    if (region.textContent.includes(tooMuch)) { droppedAt ||= Date.now(); whenStill(); }
    clearTimeout(clearing); clearing = window.setTimeout(clear, CLEAR_MS);
  }).observe(region, { childList: true });
  const written = term.onWriteParsed(() => (region.isConnected ? whenStill() : written.dispose()));
}
