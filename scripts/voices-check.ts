// Summarizes the newest video of one person with the real Gemini and prints the result. Nothing is stored.
// Run with `npm run voices-check`, or `npm run voices-check -- nate-endicott`. Needs GEMINI_API_KEY in .env.local.
import { DEFAULT_MODEL, geminiClient } from '../src/news/gemini';
import { defaultFetch } from '../src/news/sources';
import { feedUrl, parseVideoFeed, videoUrl } from '../src/voices/feed';
import { PEOPLE } from '../src/voices/people';
import { watchVideo } from '../src/voices/watch';

async function main() {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    console.log('No .env.local found.');
  }
  const person = process.argv[2] ? PEOPLE.find(({ id }) => id === process.argv[2]) : PEOPLE[0];
  if (!person) throw new Error(`Unknown person. Use one of: ${PEOPLE.map(({ id }) => id).join(', ')}`);
  const [video] = parseVideoFeed(await defaultFetch.text(feedUrl(person.channelId)), person.id);
  console.log(`${person.name.en}: ${video.title}\n${videoUrl(video.id)}`);

  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const started = Date.now();
  const generate = geminiClient(key, model, async (...request) => {
    const response = await fetch(...request);
    const { usageMetadata: usage } = await response.clone().json().catch(() => ({}));
    console.log(`${model}: status ${response.status}, ${usage?.promptTokenCount ?? '?'} tokens in, ${usage?.candidatesTokenCount ?? '?'} out, ${Math.round((Date.now() - started) / 1000)} seconds`);
    return response;
  });
  console.log(JSON.stringify(await watchVideo(video, person, generate), null, 2));
}

main().catch((error) => {
  console.error('Failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
