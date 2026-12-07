const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES: [number, string][] = [
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
  [1e3, "thousand"],
];

function below100(n: number): string {
  if (n < 20) return ONES[n]!;
  const t = TENS[Math.floor(n / 10)]!;
  return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (!h) return below100(rest);
  return rest ? `${ONES[h]} hundred ${below100(rest)}` : `${ONES[h]} hundred`;
}

/** 0 .. 999 trillion, as said aloud: "one hundred forty", "thirty-three". No "and". */
export function numberToWords(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`numberToWords needs a non-negative integer, got ${n}`);
  if (n < 1000) return below1000(n);
  const parts: string[] = [];
  let rest = n;
  for (const [size, name] of SCALES) {
    if (rest >= size) {
      parts.push(`${below1000(Math.floor(rest / size))} ${name}`);
      rest %= size;
    }
  }
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** "2.6" -> "two point six". Digits after the point are read one by one. */
export function decimalToWords(text: string): string {
  const [whole = "0", frac] = text.replace(/,/g, "").split(".");
  const w = numberToWords(Number(whole));
  return frac ? `${w} point ${[...frac].map((d) => ONES[Number(d)]).join(" ")}` : w;
}

const ORDINAL_END: Record<string, string> = {
  one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth",
};

/** 1 -> "first", 21 -> "twenty-first", 100 -> "one hundredth". */
export function ordinalToWords(n: number): string {
  const words = numberToWords(n);
  const m = words.match(/^(.*?)([a-z]+)$/)!;
  const last = m[2]!;
  const head = m[1]!;
  if (ORDINAL_END[last]) return head + ORDINAL_END[last];
  if (last.endsWith("y")) return `${head}${last.slice(0, -1)}ieth`;
  return `${head}${last}th`;
}

/**
 * A calendar year as said aloud: 1900 "nineteen hundred", 1906 "nineteen oh six",
 * 1950 "nineteen fifty", 2006 "two thousand six", 2026 "twenty twenty-six".
 * Outside 1100-2099 it is just a number.
 */
export function yearToWords(y: number): string {
  if (y < 1100 || y > 2099) return numberToWords(y);
  if (y >= 2000 && y < 2010) return y === 2000 ? "two thousand" : `two thousand ${ONES[y - 2000]}`;
  const head = Math.floor(y / 100);
  const tail = y % 100;
  if (tail === 0) return `${numberToWords(head)} hundred`;
  return `${numberToWords(head)} ${tail < 10 ? `oh ${ONES[tail]}` : below100(tail)}`;
}
