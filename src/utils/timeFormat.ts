const FA_NUM = new Intl.NumberFormat("fa-IR");

export function formatFaNumber(n: number): string {
  return FA_NUM.format(Math.max(0, Math.floor(n || 0)));
}

export function formatToman(amount: number): string {
  return `${formatFaNumber(amount)} تومان`;
}

/** Formats seconds cleanly in Persian, e.g. "۴۵ دقیقه و ۲۰ ثانیه", "۳ ساعت", "۱۸ ثانیه". */
export function formatDurationFa(totalSeconds: number, compact = false): string {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (sec === 0) return "۰ ثانیه";
  if (sec < 60) return `${formatFaNumber(sec)} ثانیه`;

  const hours = Math.floor(sec / 3600);
  const remMins = Math.floor((sec % 3600) / 60);
  const remSecs = sec % 60;

  if (compact) {
    if (hours > 0 && remMins === 0) return `${formatFaNumber(hours)} ساعت`;
    if (hours > 0) return `${formatFaNumber(hours)} ساعت و ${formatFaNumber(remMins)} دقیقه`;
    return `${formatFaNumber(Math.floor(sec / 60))} دقیقه`;
  }

  if (hours > 0) {
    const parts: string[] = [`${formatFaNumber(hours)} ساعت`];
    if (remMins > 0) parts.push(`${formatFaNumber(remMins)} دقیقه`);
    return parts.join(" و ");
  }

  if (remSecs === 0) return `${formatFaNumber(remMins)} دقیقه`;
  return `${formatFaNumber(remMins)} دقیقه و ${formatFaNumber(remSecs)} ثانیه`;
}

export function formatMinutesLabel(minutes: number): string {
  const m = Math.max(0, Math.floor(Number(minutes) || 0));
  if (m >= 60 && m % 60 === 0) {
    const h = m / 60;
    return `${formatFaNumber(m)} دقیقه (${formatFaNumber(h)} ساعت)`;
  }
  return `${formatFaNumber(m)} دقیقه`;
}
