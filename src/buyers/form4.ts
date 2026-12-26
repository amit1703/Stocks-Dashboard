import { XMLParser } from 'fast-xml-parser';
import type { InsiderFiling, Role, Trade } from './types';

type Node = Record<string, unknown>;

const LISTS = new Set(['reportingOwner', 'nonDerivativeTransaction', 'nonDerivativeHolding', 'derivativeTransaction', 'derivativeHolding', 'footnote']);
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, isArray: (name) => LISTS.has(String(name)) });

const node = (value: unknown): Node => (value && typeof value === 'object' ? value as Node : {});
const list = (value: unknown): Node[] => (Array.isArray(value) ? value.map(node) : []);
/** Most fields hold their content in a <value>, beside footnotes. */
const text = (value: unknown): string => {
  const inner = value && typeof value === 'object' ? node(value).value : value;
  return typeof inner === 'string' ? inner.trim() : '';
};
const number = (value: unknown): number | null => {
  const words = text(value);
  return words !== '' && Number.isFinite(Number(words)) ? Number(words) : null;
};
const isSet = (value: unknown) => ['1', 'true'].includes(text(value).toLowerCase());

// Words that may stand beside the office. Any other word names a part of the company: "Chief Executive Officer, Optum".
const BESIDE = /\b(co-?|and|president|chair(man|woman|person)?|of the board|director|(co-?)?founder|interim|principal|executive|senior|vice|officer|treasurer|secretary|[es]?vp)\b/gi;
const holds = (title: string, office: RegExp) => office.test(title) && !/[a-z]/i.test(title.replace(office, ' ').replace(BESIDE, ' '));

function roleOf(relationship: Node, remarks: string): Role {
  if (isSet(relationship.isOfficer)) {
    const filed = text(relationship.officerTitle);
    const title = /remarks/i.test(filed) ? remarks.match(/title:?\s*([^.;]+)/i)?.[1] ?? '' : filed;
    if (holds(title, /\b(chief executive( officer)?|CEO)\b/i)) return 'ceo';
    if (holds(title, /\b(chief financial( officer)?|CFO)\b/i)) return 'cfo';
    return 'officer';
  }
  return isSet(relationship.isDirector) ? 'director' : 'holder';
}

const COMPANY = /\b(LLC|L\.?P|INC|CORP|LTD|TRUST|FUND|FUNDS|PARTNERS|CAPITAL|HOLDINGS?|GROUP|FOUNDATION|MANAGEMENT|PLC|N\.?V|S\.?A)\b/i;

/** The SEC writes the last name first: "HUANG JEN HSUN". A name in more than three words is left as it is, because its parts cannot be told apart. */
export function personName(filed: string): string {
  const words = filed.trim().split(/\s+/);
  if (COMPANY.test(filed)) return words.join(' ');
  const ordered = words.length === 2 || words.length === 3 ? [...words.slice(1), words[0]] : words;
  return ordered.map((word) => (word === word.toUpperCase() && word.replace(/\W/g, '').length > 1
    ? word.toLowerCase().replace(/(^|[-'])[a-z]/g, (start) => start.toUpperCase()) : word)).join(' ');
}

/** The footnotes that a row points to, anywhere in it. */
function notesOf(row: unknown, notes: Map<string, string>): string {
  if (Array.isArray(row)) return row.map((part) => notesOf(part, notes)).join(' ');
  if (!row || typeof row !== 'object') return '';
  return Object.entries(row).map(([key, value]) => (key === 'footnoteId'
    ? (Array.isArray(value) ? value : [value]).map((note) => notes.get(String(node(note)['@id'])) ?? '').join(' ') : notesOf(value, notes))).join(' ');
}
// A purchase out of each month's salary, and a sale that only pays the tax on shares received as pay. Nobody chose their day.
const PART_OF_PAY = { buy: /employee (stock|share) purchase|\bESPP\b/i, sell: /tax withholding|withholding tax|withholding obligation|sell[- ]to[- ]cover|(cover|satisfy|pay)\b[^.]{0,80}\btax(es)?\b/i };

const SIDES: Record<string, Trade['side']> = { P: 'buy', S: 'sell' };

/** The trades of a Form 4. Shares that came as pay, were given away, or were held back or sold for the tax on pay are not trades. Throws when the text is not such a form. */
export function parseForm4(xml: string): InsiderFiling {
  const form = node(node(parser.parse(xml)).ownershipDocument);
  const notes = new Map(list(node(form.footnotes).footnote).map((note) => [String(note['@id']), String(note['#text'] ?? '')]));
  const owners = list(form.reportingOwner).map((owner) => ({
    cik: text(node(owner.reportingOwnerId).rptOwnerCik),
    name: personName(text(node(owner.reportingOwnerId).rptOwnerName)),
    role: roleOf(node(owner.reportingOwnerRelationship), text(form.remarks)),
  }));
  const issuerCik = text(node(form.issuer).issuerCik);
  if (owners.length === 0 || !issuerCik) throw new Error('The answer is not a report of an insider');

  const table = node(form.nonDerivativeTable);
  const transactions = list(table.nonDerivativeTransaction);
  const trades = transactions.flatMap((row): Trade[] => {
    const side = SIDES[text(node(row.transactionCoding).transactionCode)];
    const amounts = node(row.transactionAmounts);
    const shares = number(amounts.transactionShares);
    const date = text(row.transactionDate).slice(0, 10);
    if (!side || !shares || Number.isNaN(Date.parse(date)) || PART_OF_PAY[side].test(notesOf(row, notes))) return [];
    const price = number(amounts.transactionPricePerShare);
    return [{ side, date, shares, dollars: price ? shares * price : null }];
  });

  // Each account, such as a trust, has its own row and its own rest. The last row of an account says what is left in it.
  // Options and shares of another class count too: a manager who uses options and sells the shares still holds the other options.
  const derivatives = node(form.derivativeTable);
  const accounts = new Map<string, number>();
  for (const row of [...list(table.nonDerivativeHolding), ...transactions, ...list(derivatives.derivativeHolding), ...list(derivatives.derivativeTransaction)]) {
    const left = number(node(row.postTransactionAmounts).sharesOwnedFollowingTransaction);
    const nature = node(row.ownershipNature);
    const account = [row.securityTitle, row.conversionOrExercisePrice, row.expirationDate, nature.directOrIndirectOwnership, nature.natureOfOwnership];
    if (left !== null) accounts.set(account.map(text).join('|').toLowerCase(), left);
  }
  return {
    issuerCik: String(Number(issuerCik)),
    // A fund often files together with its manager, who may sit on the board.
    owner: owners.find(({ role }) => role !== 'holder') ?? owners[0],
    planned: isSet(form.aff10b5One),
    trades,
    after: accounts.size > 0 ? [...accounts.values()].reduce((sum, left) => sum + left, 0) : null,
  };
}
