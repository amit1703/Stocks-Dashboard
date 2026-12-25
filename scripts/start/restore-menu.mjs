// Run by restore.command: asks which backup to bring back.
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { BACKUPS, listBackups, restore } from './restore.mjs';
import { siteStatus } from './status.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const backups = listBackups();

if (await siteStatus() !== 'free') {
  console.log('האתר פועל עכשיו. סגור קודם את החלון שלו, ואז לחץ שוב על restore.command.');
} else if (backups.length === 0) {
  console.log(`אין עדיין גיבויים. הם נשמרים כאן:\n${BACKUPS}`);
} else {
  console.log('הגיבויים שיש, מהחדש לישן:\n');
  backups.forEach((name, i) => console.log(`${i + 1})  ${name.slice(4, 14).split('-').reverse().join('.')}`));
  const input = createInterface({ input: process.stdin, output: process.stdout });
  const chosen = backups[Number(await input.question('\nכתוב את המספר של הגיבוי ולחץ Enter. כדי לבטל, רק Enter: ')) - 1];
  input.close();
  if (chosen) {
    restore(root, join(BACKUPS, chosen), new Date());
    console.log('\nהגיבוי חזר. עכשיו אפשר להפעיל את האתר. מה שהיה קודם נשמר לידו, בתיקייה data.');
  } else {
    console.log('\nלא שיניתי כלום.');
  }
}
