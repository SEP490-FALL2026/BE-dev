/** The longest excerpt of the reason a row of the queue shows; the whole reason is read on the request. */
export const REASON_EXCERPT_LENGTH = 200;

/** The reason cut to the first `REASON_EXCERPT_LENGTH` characters (by character, not by byte), with an ellipsis when it was cut. */
export function reasonExcerptOf(reason: string): string {
  const characters = [...reason.trim()];

  return characters.length <= REASON_EXCERPT_LENGTH
    ? characters.join('')
    : `${characters.slice(0, REASON_EXCERPT_LENGTH).join('').trimEnd()}…`;
}
