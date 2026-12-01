/**
 * Imports recordings exported from the app's recording mode.
 *
 *   npm run audio:import -- <folder with .m4a files>
 *
 * Each file is converted to mono MP3, loudness-normalized and stored under
 * content/audio/recordings/<course>/, where it replaces the synthesized audio
 * for the item with the same name. Needs ffmpeg.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { audioName, CONTENT_DIR, COURSES, loadCourse } from './lib/load';

const source = process.argv[2];
if (!source || !fs.existsSync(source)) {
  console.error('Usage: npm run audio:import -- <folder with recordings>');
  process.exit(1);
}

const known = new Map<string, string>();
for (const course of COURSES) {
  const { bundle } = loadCourse(course);
  for (const item of [...Object.values(bundle.words), ...Object.values(bundle.sentences)]) {
    known.set(audioName(item.id), course);
    if (item.gheg) known.set(audioName(`${item.id}.gheg`), course);
  }
}

let imported = 0;
let skipped = 0;
for (const file of fs.readdirSync(source)) {
  const name = file.replace(/\.(m4a|mp3|wav|ogg|aac)$/i, '');
  if (name === file) continue;
  const course = known.get(name);
  if (!course) {
    console.warn(`skipped ${file}: no item with this name`);
    skipped++;
    continue;
  }
  const outDir = path.join(CONTENT_DIR, 'audio', 'recordings', course);
  fs.mkdirSync(outDir, { recursive: true });
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-i', path.join(source, file),
    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,loudnorm=I=-18:TP=-2',
    '-ac', '1', '-ar', '24000', '-b:a', '48k',
    path.join(outDir, `${name}.mp3`),
  ]);
  imported++;
}
console.log(`imported ${imported} recording(s), skipped ${skipped}`);
