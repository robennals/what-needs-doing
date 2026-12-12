/** "1 comment", "3 comments". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "1 reply", "3 replies". */
export const repliesLabel = (n: number) => (n === 1 ? "1 reply" : `${n} replies`);
