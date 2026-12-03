// node deploy/stage-camp.js   makes ../../BJKIT2026-backups/fork-deploy.zip for https://cboyfrontier.site
// (Node 22, entry server.js; env DATA_DIR = a folder outside the app, JUDGE_TMP). The online data folder is only
// filled from this zip on its first start; a later redeploy keeps whatever is there.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, '..', '..', 'BJKIT2026-backups');
const app = path.join(out, 'fork-app');
fs.rmSync(app, { recursive: true, force: true });
const copy = (rel) => fs.cpSync(path.join(root, rel), path.join(app, rel), { recursive: true, filter: (s) => !/\.(bak|tmp)$/.test(s) });
fs.mkdirSync(path.join(app, 'data'), { recursive: true });
for (const f of ['server.js', 'clans.js', 'students.js', 'proctor.js', 'guard.js', 'public']) copy(f);
for (const f of ['problems', 'tests', 'uploads', 'students.json', 'clans.json', 'clan-code.json', 'sessions.json', 'proctor.json', 'timer.json']) copy('data/' + f);
const pw = /^admin password\t(\S+)/m.exec(fs.readFileSync(path.join(root, 'TEST-ACCOUNTS.txt'), 'utf8'));
if (!pw) throw new Error('no admin password in TEST-ACCOUNTS.txt');
fs.writeFileSync(path.join(app, 'data/admin-password.txt'), pw[1] + '\n');   // never the local one
if (fs.readFileSync(path.join(app, 'data/students.json'), 'utf8').includes('"password"')) throw new Error('plain password in students.json');
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'bjkit-camp', private: true, main: 'server.js', scripts: { start: 'node server.js' }, engines: { node: '>=22' } }, null, 2));
const zip = path.join(out, 'fork-deploy.zip');
fs.rmSync(zip, { force: true });
require('child_process').execFileSync('C:/Windows/System32/tar.exe', ['-a', '-cf', zip, '-C', app, ...fs.readdirSync(app)]);
console.log(zip, (fs.statSync(zip).size / 1e6).toFixed(1) + ' MB');
