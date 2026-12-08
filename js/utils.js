// Small helpers used all over the app: finding page elements,
// formatting numbers and times, and a few text/number tools.

export const select = selector => document.querySelector(selector);
export const selectAll = selector => document.querySelectorAll(selector);

/** A short random id such as "k3j9x0a". */
export const createId = () => Math.random().toString(36).slice(2, 9);

/** Makes text safe to put inside HTML (stops "<" and quotes from breaking the page). */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => '&#' + character.charCodeAt(0) + ';');
}

/** "2026-10-01" in the phone's own time zone. Used to group workouts per day. */
export function toDateKey(dateLike) {
  const date = new Date(dateLike);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 4_080_000 ms -> "1h 8m" */
export function formatDuration(milliseconds) {
  const totalMinutes = Math.round(milliseconds / 60000);
  const hours = Math.floor(totalMinutes / 60);
  return (hours ? hours + 'h ' : '') + (totalMinutes % 60) + 'm';
}

/** 9951 -> "9.95K", 950422 -> "950K", 850 -> "850" */
export function formatVolume(kg) {
  return kg >= 1000 ? +(kg / 1000).toPrecision(3) + 'K' : Math.round(kg) + '';
}

/** 90 -> "1:30" (a timer display) */
export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

/** "1:30" -> 90, "90" -> 90, junk -> 0 */
export function parseClockTime(text) {
  const [first, second] = String(text).split(':');
  if (second === undefined) return Math.round(+first) || 0;
  return Math.round(+first * 60 + +second) || 0;
}

/** "8-10" -> [8, 10]. Falls back to [8] when there are no numbers. */
function repRangeNumbers(range) {
  return (String(range).match(/\d+/g) || [8]).map(Number);
}

/** Top of a rep range: "6-8" -> 8 */
export const repRangeTop = range => Math.max(...repRangeNumbers(range));

/** Bottom of a rep range: "6-8" -> 6 */
export const repRangeBottom = range => Math.min(...repRangeNumbers(range));

export const roundToHalf = number => Math.round(number * 2) / 2;

/** True when two texts match ignoring capitals and spaces around them. */
export function sameText(first, second) {
  return String(first).trim().toLowerCase() === String(second).trim().toLowerCase();
}

/** The most impressive working set: most weight x reps, then heavier, then more reps.
 *  Bodyweight and timed sets have 0 kg, so for them the most reps (or seconds) wins.
 *  Warm-ups only count when there is nothing else. */
export function findBestSet(sets) {
  const better = (a, b) => (b.kg * b.reps - a.kg * a.reps) || (b.kg - a.kg) || (b.reps - a.reps);
  const workingSets = sets.filter(set => !set.warmup);
  return [...(workingSets.length ? workingSets : sets)].sort(better)[0];
}

/** Turns anything into a usable number: "12" -> 12, junk / Infinity / NaN -> the fallback. */
export function toFiniteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

/* ----- Typing prices and other decimals: "9,65" and "9.65" both work ----- */

// Currencies of countries that write cents after a comma (9,65) and thousands after a period (1.000).
const COMMA_DECIMAL_CURRENCIES = new Set([
  'BRL', 'CZK', 'DKK', 'EUR', 'GEL', 'HUF', 'IDR', 'NOK', 'PLN', 'RON', 'RUB', 'SEK', 'TRY', 'VND', 'ZAR',
]);

/** The character that starts the cents for this currency: "," (9,65) or "." (9.65).
 *  A comma when the currency's country uses one, or when the phone's language does. */
export function decimalMarkFor(currency, locale = undefined) {
  if (COMMA_DECIMAL_CURRENCIES.has(currency)) return ',';
  try {
    const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(1.1);
    return parts.find(part => part.type === 'decimal')?.value === ',' ? ',' : '.';
  } catch (error) {
    return '.';
  }
}

/** A number as it is typed in the price box: 9.65 -> "9,65" for euro, "9.65" for dollars. */
export const toInputText = (number, decimalMark) => String(number).replace('.', decimalMark);

/**
 * Reads a typed number that may use a comma or a period for the cents.
 *   "9,65" "9.65"          -> 9.65
 *   "1.234,56" "1,234.56"  -> 1234.56   (when both show up, the LAST one is the cents)
 *   "100.000" in euro      -> 100000    (a lone mark followed by exactly 3 digits is a thousands
 *                                        separator unless it is YOUR decimal mark)
 * Anything that is not a number gives 0.
 */
export function parseDecimal(text, decimalMark = '.') {
  let clean = String(text ?? '').replace(/[^\d.,]/g, '');
  const lastComma = clean.lastIndexOf(',');
  const lastPeriod = clean.lastIndexOf('.');
  let cents = '.';   // which character holds the cents; the other one is just thousands

  if (lastComma >= 0 && lastPeriod >= 0) {
    cents = lastComma > lastPeriod ? ',' : '.';
  } else if (lastComma >= 0 || lastPeriod >= 0) {
    const mark = lastComma >= 0 ? ',' : '.';
    const marks = clean.split(mark).length - 1;
    const digitsAfter = clean.length - clean.lastIndexOf(mark) - 1;
    if (marks > 1) cents = '';                                       // 1.234.567 -> thousands only
    else if (mark !== decimalMark && digitsAfter === 3) cents = '';   // "100.000" typed in euro
    else cents = mark;
  } else {
    cents = '';
  }

  const thousands = cents === ',' ? /\./g : cents === '.' ? /,/g : /[.,]/g;
  clean = clean.replace(thousands, '');
  if (cents) clean = clean.replace(cents, '.');
  const number = Number(clean);
  return Number.isFinite(number) ? number : 0;
}
