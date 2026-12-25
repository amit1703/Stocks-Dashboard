const START = '\u2066'; // left-to-right isolate
const END = '\u2069'; // pop directional isolate

const TOKEN = String.raw`(?:(?<![\u0590-\u05FF])[-+])?[$.]?[A-Za-z0-9]+(?:[._/&,'-]+[A-Za-z0-9]+)*%?`;
const LATIN_RUN = new RegExp(`${TOKEN}(?: ${TOKEN})*`, 'g');

export const isolate = (text: string): string => START + text + END;

/**
 * Wraps every figure and Latin name inside Hebrew text, so that each one reads left to right in its own place.
 * Without it a browser shows -$1.2B as $1.2B- and turns a list such as "P/E, P/S" around.
 */
export const isolateLatin = (text: string): string => text.replace(LATIN_RUN, (run) => isolate(run));

export const stripIsolates = (text: string): string => text.replaceAll(START, '').replaceAll(END, '');

/** The name of a setting under a Hebrew sentence, on a line of its own. Shown where line breaks are kept. */
export const settingLine = (name: string): string => `\n${isolate(`.env.local: ${name}`)}`;
