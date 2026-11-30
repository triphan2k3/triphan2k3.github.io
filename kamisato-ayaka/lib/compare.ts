export type Mark = {
  text: string;
  state: 'hit' | 'miss' | 'extra';
};

export type Comparison = {
  answer: Mark[];
  typed: Mark[];
  correct: number;
  total: number;
  accuracy: number;
};

type Token = { raw: string; key: string };

const STRIP = /[^\p{L}\p{N}'’]/gu;

function tokenize(input: string): Token[] {
  return input
    .split(/\s+/)
    .map((raw) => ({ raw, key: raw.toLowerCase().replace(STRIP, '').replace(/’/g, "'") }))
    .filter((t) => t.raw.length > 0 && t.key.length > 0);
}

/** Word-level LCS: shows which words you actually caught, not just how many. */
export function compare(answer: string, typed: string): Comparison {
  const a = tokenize(answer);
  const b = tokenize(typed);
  const table: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));

  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = a[i].key === b[j].key ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const answerMarks: Mark[] = [];
  const typedMarks: Mark[] = [];
  let i = 0;
  let j = 0;
  let correct = 0;

  while (i < a.length && j < b.length) {
    if (a[i].key === b[j].key) {
      answerMarks.push({ text: a[i].raw, state: 'hit' });
      typedMarks.push({ text: b[j].raw, state: 'hit' });
      correct += 1;
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      answerMarks.push({ text: a[i].raw, state: 'miss' });
      i += 1;
    } else {
      typedMarks.push({ text: b[j].raw, state: 'extra' });
      j += 1;
    }
  }

  while (i < a.length) answerMarks.push({ text: a[i++].raw, state: 'miss' });
  while (j < b.length) typedMarks.push({ text: b[j++].raw, state: 'extra' });

  return {
    answer: answerMarks,
    typed: typedMarks,
    correct,
    total: a.length,
    accuracy: a.length === 0 ? 0 : correct / a.length,
  };
}
