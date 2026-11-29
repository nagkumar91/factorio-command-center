// Generator of the nutrients blueprint folder (agricultural loop, brief 5, revision 6). Deterministic: a re-run leaves the folder byte-identical.
//   node scripts/agri-supplies/rev6/05-nutrients/generate.mjs                  writes blueprint-sources/agri-supplies/rev6/05-nutrients/
//   node scripts/agri-supplies/rev6/05-nutrients/generate.mjs --out <folder>   candidate folder for exploration
// Needs only the pinned prototypes.json beside this file; no game and no raw dump.
import fs from 'node:fs/promises';
import path from 'node:path';
import { published, prototypes, prototypeSha256, readJson, json } from './lib.mjs';
import { design } from './design.mjs';
import { auditBlueprint } from './audit.mjs';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const out = option('--out') ? path.resolve(option('--out')) : published();
const p = await prototypes();
const { readme } = await import('./readme.mjs');
const options = { prototypeSha256: await prototypeSha256(), committedCode: await fs.readFile(path.join(out, 'blueprint.txt'), 'utf8').catch(() => undefined) };
const d = design(p, options);
const audit = auditBlueprint(d.blueprint, d.manifest, p);
// The native report is stated only when it is for exactly this string and passed.
const report = await readJson(path.join(out, 'native-report.json')).catch(() => null);
const exact = report && report.blueprintSha256 === d.hash ? report : null;
const proven = exact && exact.passed === true ? exact : null;
if (proven) { d.manifest.measured = proven.measured; d.manifest.outputsPerMinute = proven.measured.outputsPerMinute; d.manifest.inputsPerMinute = proven.measured.inputsPerMinute; }
await fs.mkdir(out, { recursive: true });
const write = (file, text) => fs.writeFile(path.join(out, file), text);
await write('blueprint.txt', d.code + '\n');
await write('manifest.json', json(d.manifest));
await write('ports.json', json({ ...d.ports, measuredInputsPerMinute: proven?.measured.inputsPerMinute, measuredOutputsPerMinute: proven?.measured.outputsPerMinute }));
await write('footprint.json', json(d.footprint));
await write('static-audit.json', json(audit));
await write('README.md', readme(d, audit, proven, p, exact));
console.log(JSON.stringify({ out: path.relative(process.cwd(), out), candidateSha256: d.hash, size: `${d.footprint.width} x ${d.footprint.height} = ${d.footprint.area}`, counts: d.footprint.counts, staticAudit: audit.passed ? `passed ${audit.checksTotal}` : audit.errors, native: proven ? 'passed' : exact ? 'report present, not passed' : 'no report for this string' }, null, 2));
if (!audit.passed) process.exitCode = 1;
