/**
 * Generates speech for every word and sentence that has no audio yet, or whose text changed.
 *
 *   npm run audio                      Azure Speech (needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION)
 *   npm run audio -- --provider edge   Edge online voices through the edge-tts CLI, for local development
 *   npm run audio -- --course sk       one course only
 *   npm run audio -- --prune           delete files whose item no longer exists
 *
 * Only standard forms are synthesized. The voices do not speak Gheg, so Gheg variants
 * are skipped here and wait for human recordings in content/audio/recordings.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { audioName, audioPaths, CONTENT_DIR, COURSES, loadCourse } from './lib/load';

const run = promisify(execFile);

const VOICES: Record<string, { locale: string; voices: string[] }> = {
  sq: { locale: 'sq-AL', voices: ['sq-AL-AnilaNeural', 'sq-AL-IlirNeural'] },
  sk: { locale: 'sk-SK', voices: ['sk-SK-ViktoriaNeural', 'sk-SK-LukasNeural'] },
};

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const provider = flag('provider') ?? 'azure';
const onlyCourse = flag('course');
const prune = args.includes('--prune');
const concurrency = Number(flag('jobs') ?? 4);

interface ManifestEntry {
  text: string;
  voice: string;
  provider: string;
}

function pickVoice(course: string, id: string): string {
  const { voices } = VOICES[course];
  const h = crypto.createHash('sha1').update(id).digest()[0];
  // Mostly the first voice, with the second one mixed in so learners hear both.
  return voices[h % 3 === 0 ? 1 : 0];
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function azure(course: string, voice: string, text: string, out: string): Promise<void> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION, or use --provider edge');
  const ssml =
    `<speak version="1.0" xml:lang="${VOICES[course].locale}">` +
    `<voice name="${voice}"><prosody rate="-8%">${escapeXml(text)}</prosody></voice></speak>`;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'fjalo-audio',
    },
    body: ssml,
  });
  if (!res.ok) throw new Error(`Azure Speech ${res.status}: ${await res.text()}`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
}

async function edge(_course: string, voice: string, text: string, out: string): Promise<void> {
  const bin = process.env.EDGE_TTS_BIN ?? 'edge-tts';
  await run(bin, ['--voice', voice, '--rate=-8%', '--text', text, '--write-media', out]);
}

async function main() {
  const synth = provider === 'edge' ? edge : azure;
  let made = 0;
  let failed = 0;

  for (const course of COURSES) {
    if (onlyCourse && course !== onlyCourse) continue;
    const { bundle } = loadCourse(course);
    const dir = path.join(CONTENT_DIR, 'audio', 'tts', course);
    fs.mkdirSync(dir, { recursive: true });
    const manifestFile = path.join(dir, 'manifest.json');
    const manifest: Record<string, ManifestEntry> = fs.existsSync(manifestFile)
      ? JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
      : {};

    const items = [...Object.values(bundle.words), ...Object.values(bundle.sentences)];
    const wanted = new Set(items.map((i) => audioName(i.id)));
    const todo = items.filter((item) => {
      const name = audioName(item.id);
      const file = audioPaths(course, item.id).tts;
      return !fs.existsSync(file) || manifest[name]?.text !== item.text;
    });
    console.log(`${course}: ${items.length} items, ${todo.length} to generate (${provider})`);

    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const item = todo[next++];
        const name = audioName(item.id);
        const voice = pickVoice(course, item.id);
        const file = audioPaths(course, item.id).tts;
        try {
          await synth(course, voice, item.text, file);
          if (fs.statSync(file).size < 500) throw new Error('empty audio');
          manifest[name] = { text: item.text, voice, provider };
          made++;
        } catch (e) {
          failed++;
          if (fs.existsSync(file)) fs.rmSync(file);
          console.error(`  failed ${item.id}: ${(e as Error).message.split('\n')[0]}`);
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));

    if (prune) {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.mp3') || wanted.has(f.slice(0, -4))) continue;
        fs.rmSync(path.join(dir, f));
        delete manifest[f.slice(0, -4)];
        console.log(`  pruned ${f}`);
      }
    }
    const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(manifestFile, `${JSON.stringify(sorted, null, 1)}\n`);
  }

  console.log(`generated ${made} file(s), ${failed} failure(s)`);
  process.exit(failed ? 1 : 0);
}

main();
