/**
 * What the answer covers so far, as text (plan item 30 and review R5): under a minute "15 soniya tayyor", from 60 s
 * "1 daqiqa 10 soniya tayyor", a whole number of minutes "2 daqiqa tayyor". Never a clock ("0:15 / 2:00" reads as a
 * running timer). The words are the doc's own; nothing new is written here.
 */
export function coverageText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} soniya tayyor`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest === 0 ? `${m} daqiqa tayyor` : `${m} daqiqa ${rest} soniya tayyor`;
}
