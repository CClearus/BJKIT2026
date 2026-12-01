// One-time setup for hosting on Vercel: makes a Vercel Sandbox snapshot that already has gcc installed.
// The site starts its judge sandboxes from this snapshot (env var GCC_SNAPSHOT_ID), so each one is ready in about a second.
//
//   vercel link                 (once, links this folder to the Vercel project)
//   vercel env pull             (writes .env.local with a Vercel OIDC token; it lasts 12 hours)
//   npm install
//   npm run gcc-snapshot        (prints the snapshot id)
//
// Then add GCC_SNAPSHOT_ID=<that id> to the project's Environment Variables and redeploy.
// A snapshot is tied to one region (default iad1): keep the sandbox and the function in the same region.
const { Sandbox } = require('@vercel/sandbox');

(async () => {
  const sb = await Sandbox.create({ timeout: 10 * 60 * 1000, persistent: false });
  const sh = async (cmd, sudo) => {
    const r = await sb.runCommand({ cmd: 'sh', args: ['-c', cmd], sudo: !!sudo });
    const out = (await r.stdout()).trim(), err = (await r.stderr()).trim();
    console.log(`$ ${sudo ? 'sudo ' : ''}${cmd}  ->  exit ${r.exitCode}`);
    if (out) console.log(out.split('\n').slice(-6).join('\n'));
    if (r.exitCode !== 0 && err) console.log(err.split('\n').slice(-6).join('\n'));
    return r.exitCode;
  };

  if ((await sh('gcc --version | head -1')) !== 0) {
    const apt = (await sh('command -v apt-get')) === 0;
    const code = apt
      ? await sh('apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq gcc libc6-dev', true)
      : await sh('dnf install -y gcc glibc-devel', true);
    if (code !== 0) throw new Error('installing gcc failed (see above)');
  }

  // prove it works: compile and run a tiny program
  await sb.writeFiles([{ path: 'hello.c', content: Buffer.from('#include <stdio.h>\nint main(void){printf("gcc ok\\n");return 0;}\n') }]);
  if ((await sh('gcc -std=c11 -O2 hello.c -o hello -lm && ./hello')) !== 0) throw new Error('test compile failed');

  const snap = await sb.snapshot({ expiration: 0 });   // 0 = never expires
  console.log('\nSnapshot created. Add this to the Vercel project environment variables:\n');
  console.log('GCC_SNAPSHOT_ID=' + snap.snapshotId + '\n');
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
