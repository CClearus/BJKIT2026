// node deploy/hostinger-stage.js   makes ..BJKIT2026-backupscamp-deploy.zip for https://cboyfrontier.site:
// code + public + data WITHOUT the camp's students, logins, progress or passwords (test accounts instead).
// Then deploy that zip with the Hostinger MCP (type nodejs, appType other, entryFile server.js, Node 22) and delete it.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const out = path.join(root, '..', 'BJKIT2026-backups');
const app = path.join(out, 'camp-app');
const logins = path.join(root, 'PASSWORDS.txt');   // git-ignored: the repo is public
fs.rmSync(app, { recursive: true, force: true });
const copy = (rel, filter) => fs.cpSync(path.join(root, rel), path.join(app, rel), { recursive: true, filter });
fs.mkdirSync(path.join(app, 'data'), { recursive: true });
for (const f of ['server.js', 'clans.js', 'students.js', 'proctor.js', 'maze.js', 'quest.js', 'board-teams.js', 'guard.js', 'public']) copy(f);
for (const d of ['data/board.json', 'data/problems', 'data/tests', 'data/uploads', 'data/image']) copy(d, (s) => !/\.(bak|tmp)$/.test(s));
copy('data/gif', (s) => fs.statSync(s).isDirectory() || fs.statSync(s).size < 3e6);   // the big loading GIFs stay at home
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'bjkit-camp', private: true, main: 'server.js', scripts: { start: 'node server.js' }, engines: { node: '>=22' } }, null, 2));
// test accounts only, random passwords; the admin password is random too. Reused if the logins file is already there.
const word = () => crypto.randomBytes(9).toString('base64url');
let saved = {};
if (fs.existsSync(logins)) for (const m of fs.readFileSync(logins, 'utf8').matchAll(/^(\w+)\t(\S+)/gm)) saved[m[1]] = m[2];
const pw = (u) => (saved[u] = saved[u] || word());
const list = [1, 2, 3, 4, 5, 6].map((i) => ({ username: 'test' + i, name: 'Test ' + i, grade: '-', clan: i <= 3 ? 'khrutha' : 'erawan', team: 'a', password: pw('test' + i) }));
fs.writeFileSync(path.join(app, 'data/students.json'), JSON.stringify(list, null, 2));
fs.writeFileSync(path.join(app, 'data/admin-password.txt'), pw('admin') + '\n');
require(path.join(app, 'students.js')).load(path.join(app, 'data'));   // hashes the passwords before anything leaves this PC
fs.mkdirSync(path.dirname(logins), { recursive: true });
fs.writeFileSync(logins, 'https://cboyfrontier.site  (test accounts; keep this file private)\r\n\r\n'
  + ['admin', ...list.map((s) => s.username)].map((u) => `${u}\t${saved[u]}`).join('\r\n')
  + '\r\n\r\ntest1-3 = Khrutha team A, test4-6 = Erawan team A\r\n'
  + '\r\nLocal camp server (start.bat), admin page:\r\nlocal-admin\t' + fs.readFileSync(path.join(root, 'data/admin-password.txt'), 'utf8').trim() + '\r\n');
const hashed = fs.readFileSync(path.join(app, 'data/students.json'), 'utf8');
if (hashed.includes('"password"')) throw new Error('plain password left in students.json');
const zip = path.join(out, 'camp-deploy.zip');
fs.rmSync(zip, { force: true });
// Windows' own tar writes real zips
require('child_process').execFileSync('C:/Windows/System32/tar.exe', ['-a', '-cf', zip, '-C', app, ...fs.readdirSync(app)]);
console.log(zip);
console.log(app);   // push-hostinger.bat uploads this folder
