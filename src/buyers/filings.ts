import { z } from 'zod';

const recentSchema = z.object({ filings: z.object({ recent: z.object({
  accessionNumber: z.array(z.string()), form: z.array(z.string()), filingDate: z.array(z.string()),
  reportDate: z.array(z.string()), primaryDocument: z.array(z.string()),
}) }) });

export interface Listed { accession: string; form: string; filed: string; period: string; document: string; }

/** The filings from https://data.sec.gov/submissions/CIK##########.json whose form is wanted, the latest first. */
export function listFilings(json: unknown, wanted: (form: string) => boolean): Listed[] {
  const { recent } = recentSchema.parse(json).filings;
  return recent.form.flatMap((form, i) => (wanted(form) ? [{
    accession: recent.accessionNumber[i], form, filed: recent.filingDate[i], period: recent.reportDate[i],
    // The listed document is the one a browser shows, in a folder of its own. The data is the file of the same name.
    document: recent.primaryDocument[i].split('/').at(-1)!,
  }] : []));
}

export const folderUrl = (cik: string, { accession }: Listed) =>
  `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replaceAll('-', '')}`;
/** The page of a filing for a reader. */
export const pageUrl = (cik: string, listed: Listed) => `${folderUrl(cik, listed)}/${listed.accession}-index.htm`;
