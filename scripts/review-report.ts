import fs from 'node:fs';
import path from 'node:path';
import { COURSES, loadCourse } from './lib/load';
import { reviewReport, type ReviewCounts } from './lib/validate';

const names: Record<string, string> = { sq: 'Albanian', sk: 'Slovak' };
const pct = (c: ReviewCounts) => (c.total ? Math.round((c.reviewed / c.total) * 100) : 0);
const listDrafts = process.argv.includes('--list');
const writeFile = process.argv.includes('--write');

const lines: string[] = ['# Native review progress', ''];
lines.push('An item counts as reviewed only when a named native speaker has checked it.', '');
lines.push('| Course | Items | Reviewed | Draft | Progress |', '| --- | ---: | ---: | ---: | ---: |');

const details: string[] = [];
for (const course of COURSES) {
  const report = reviewReport(loadCourse(course));
  const row = (label: string, c: ReviewCounts) =>
    lines.push(`| ${label} | ${c.total} | ${c.reviewed} | ${c.draft.length} | ${pct(c)}% |`);
  row(names[course], report.standard);
  if (report.gheg.total) {
    row(`${names[course]} (Gheg variants)`, report.gheg);
    details.push(`\n## ${names[course]}: Gheg items without a recording (${report.ghegMissingAudio.length})\n`);
    details.push(report.ghegMissingAudio.map((id) => `- ${id}`).join('\n'));
    details.push(`\n## ${names[course]}: Gheg variants still in draft (${report.gheg.draft.length})\n`);
    details.push(report.gheg.draft.map((id) => `- ${id}`).join('\n'));
  }
  details.push(`\n## ${names[course]}: items still in draft (${report.standard.draft.length})\n`);
  details.push(report.standard.draft.map((id) => `- ${id}`).join('\n'));
}

const summary = lines.join('\n');
console.log(listDrafts ? `${summary}\n${details.join('\n')}` : summary);

if (writeFile) {
  const out = path.resolve(__dirname, '../docs/REVIEW_STATUS.md');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${summary}\n${details.join('\n')}\n`);
  console.log(`\nwrote ${path.relative(process.cwd(), out)}`);
}
