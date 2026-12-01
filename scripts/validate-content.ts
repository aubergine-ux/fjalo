import { COURSES, loadCourse } from './lib/load';
import { validateCourse } from './lib/validate';

const skipAudio = process.argv.includes('--skip-audio');
let errors = 0;
let warnings = 0;

for (const course of COURSES) {
  const loaded = loadCourse(course);
  const issues = validateCourse(loaded, { skipAudio });
  for (const i of issues) {
    if (i.level === 'error') errors++;
    else warnings++;
    console.log(`${i.level === 'error' ? 'ERROR' : 'warn '}  ${i.where}: ${i.message}`);
  }
  const b = loaded.bundle;
  console.log(
    `${course}: ${b.units.length} units, ${Object.keys(b.lessons).length} lessons, ` +
      `${Object.keys(b.words).length} words, ${Object.keys(b.sentences).length} sentences`,
  );
}

console.log(`\n${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
