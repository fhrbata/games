// One error type for everything that can go wrong in a program.
// The message is in Czech and is shown to the player as it is.

export class KarelError extends Error {
  /**
   * @param {string} message  what is wrong (Czech)
   * @param {{line:number, col:number, endCol:number}|null} pos  where (line is 1-based, col is 0-based)
   * @param {{code?:string, tip?:string, guess?:string}} extra
   *   code = machine name, tip = advice how to fix it, guess = the word the player probably meant
   */
  constructor(message, pos = null, extra = {}) {
    super(message);
    this.name = 'KarelError';
    this.line = pos?.line ?? null;
    this.col = pos?.col ?? null;
    this.endCol = pos?.endCol ?? null;
    this.code = extra.code ?? 'syntax';
    this.tip = extra.tip ?? null;
    this.guess = extra.guess ?? null;
  }
}

// Czech quotation marks around a word.
export const q = (word) => `„${word}“`;
