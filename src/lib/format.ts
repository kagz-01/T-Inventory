// Currency and date formatting was duplicated across four report pages with
// slightly different output. Everything that renders money goes through here so
// a printed invoice and a dashboard tile cannot disagree.

export function formatCurrency(
  amount: number | null | undefined,
  currency = "KES"
): string {
  const value = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return `${currency} ${value.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(
  date: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }
): string {
  if (!date) return "—";
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-KE", options);
}

export function formatNumber(value: number | null | undefined): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return n.toLocaleString("en-KE", { maximumFractionDigits: 2 });
}

// Receipts in Kenya customarily state the amount in words, and a mismatch
// between the figure and the words is a genuine dispute risk on hand-signed
// paperwork.
export function numberToWords(amount: number | null | undefined): string {
  const value = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  const negative = value < 0;
  let whole = Math.floor(Math.abs(value));
  const cents = Math.round((Math.abs(value) - whole) * 100);

  const ones = [
    "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
    "eighteen", "nineteen",
  ];
  const tens = [
    "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety",
  ];

  const underThousand = (n: number): string => {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    if (n < 100) return `${tens[Math.floor(n / 10)]}${n % 10 ? `-${ones[n % 10]}` : ""}`;
    const rest = n % 100;
    return `${ones[Math.floor(n / 100)]} hundred${rest ? ` ${underThousand(rest)}` : ""}`;
  };

  const parts: string[] = [];
  const scales: [number, string][] = [
    [1_000_000_000, "billion"],
    [1_000_000, "million"],
    [1_000, "thousand"],
  ];

  for (const [value_, name] of scales) {
    const count = Math.floor(whole / value_);
    if (count > 0) {
      parts.push(`${underThousand(count)} ${name}`);
      whole -= count * value_;
    }
  }
  if (whole > 0) parts.push(underThousand(whole));

  let words = parts.length ? parts.join(" ") : "zero";
  if (cents > 0) {
    words += ` and ${underThousand(cents)} cent${cents === 1 ? "" : "s"}`;
  }

  const capitalised = words.charAt(0).toUpperCase() + words.slice(1);
  return `${negative ? "Minus " : ""}${capitalised}`;
}