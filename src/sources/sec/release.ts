import { z } from 'zod';

/** A filing that may hold the results of a quarter: an 8-K with item 2.02, or a 6-K, which does not say what is in it. */
export interface Release { at: string; accession: string; document: string; form: '8-K' | '6-K'; size: number }

const DAY = 24 * 60 * 60 * 1000;
const RECENT = 120 * DAY; // companies report every three months, and the fourth quarter takes longer
const KEPT = 40;

const recentSchema = z.object({ filings: z.object({ recent: z.object({
  accessionNumber: z.array(z.string()), acceptanceDateTime: z.array(z.string()), form: z.array(z.string()),
  items: z.array(z.string()), primaryDocument: z.array(z.string()), size: z.array(z.number()).default([]),
}) }) });

/** From https://data.sec.gov/submissions/CIK##########.json, newest first. */
export function parseReleases(json: unknown): Release[] {
  const parsed = recentSchema.safeParse(json);
  if (!parsed.success) return [];
  const { recent } = parsed.data.filings;
  return recent.form.flatMap((form, i): Release[] => {
    const isResults = form === '6-K' || (form === '8-K' && (recent.items[i] ?? '').split(',').includes('2.02'));
    if (!isResults || Number.isNaN(Date.parse(recent.acceptanceDateTime[i]))) return [];
    return [{ at: recent.acceptanceDateTime[i], accession: recent.accessionNumber[i], document: recent.primaryDocument[i], form, size: recent.size[i] ?? 0 }];
  }).slice(0, KEPT);
}

/**
 * The filings to look for the latest results in, the likeliest first. A foreign company files many 6-Ks, and those
 * with results are far larger than the rest, because of their tables and pictures.
 */
export function likelyReleases(releases: Release[], now: Date): Release[] {
  const recent = releases.filter(({ at }) => now.getTime() - Date.parse(at) <= RECENT);
  const results = recent.filter(({ form }) => form === '8-K');
  if (results.length > 0) return results.slice(0, 1);
  const largest = Math.max(...recent.map(({ size }) => size));
  return recent.filter(({ size }) => size >= largest / 2)
    .sort((a, b) => b.at.slice(0, 10).localeCompare(a.at.slice(0, 10)) || b.size - a.size).slice(0, 3);
}

const folderOf = (cik: string, { accession }: Release) => `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replaceAll('-', '')}`;
export const indexUrl = (cik: string, release: Release) => `${folderOf(cik, release)}/${release.accession}-index.htm`;
export const documentUrl = (cik: string, release: Release, name = release.document) => `${folderOf(cik, release)}/${name}`;

/** The names of the release and of what came with it, such as a letter to shareholders, in the order of the filing. */
export function exhibitsIn(indexHtml: string): string[] {
  return [...indexHtml.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)].flatMap(([row]) => {
    const name = row.match(/<a\s[^>]*href="[^"]*\/([^"/]+\.html?)"/i)?.[1];
    return name && />\s*EX-99(?:\.\d+)?\s*</i.test(row) ? [name] : [];
  });
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  ndash: '–', mdash: '—', bull: '•', reg: '®', trade: '™',
};

/** The words of a filing: each paragraph and each row of a table on a line of its own. */
export function textOf(html: string): string {
  return html
    .replace(/<(script|style|head|ix:header)[\s>][\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|tr|li|h[1-6])>|<br[^>]*>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_all, code: string) => {
      const point = /^x/i.test(code) ? Number.parseInt(code.slice(1), 16) : Number(code);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ' ';
    })
    .replace(/&([a-z]+);/gi, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all)
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n[\s]*/g, '\n')
    .trim();
}

const OPENING = 8000; // characters

/** Whether a text opens as the results of a quarter or a year do. */
export const isResultsText = (text: string): boolean => {
  const opening = text.slice(0, OPENING);
  return /\b(quarter|full[- ]year|half[- ]year|fiscal year)\b/i.test(opening) && /\b(results|revenues?)\b/i.test(opening) && /\d/.test(opening);
};
