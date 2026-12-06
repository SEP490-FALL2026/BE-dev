export function taxLabelOf<T extends { value: string | null }>(
  label: T,
  rate: { value: string | null },
  parseRate: (text: string) => string | null,
): T {
  if (label.value === null || rate.value === null) return label;
  const value = label.value.replace(/[\s:：;,]+$/u, '');
  const suffix = /(?:\s+\(?|\()\s*(\d+(?:[.,]\d+)?)\s*%?\)?$/u.exec(value);
  const name = suffix && parseRate(suffix[1]) === rate.value ? value.slice(0, suffix.index) : value;
  // shortcut: normalize display punctuation only; a qualifier omitted by AI (incl.) cannot be reconstructed here.
  return { ...label, value: name.replace(/(?:\s+(?:at|@))?[\s:：;,]*$/iu, '') };
}
