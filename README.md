# BJKIT2026 - test fork

A stripped-down copy of the ICTP coding-camp site for testing. It contains only:

- the website and server (`node server.js` or `start.bat`, port 3000; needs `gcc` on the PATH or `setup-gcc.bat`)
- the **login system** with 12 fake accounts (`t1` ... `t12`, password `test1234`, spread over the 6 clans)
- the **example problems** (level 0): `แนะนำตัว` and `พิกัดลับ`, plus a 1-person test problem (level 1): `บวกเลขสองจำนวน (Simple Plus)` (read A and B, print A+B; 10 hidden tests)
- the admin page at `/diddy.html`, password in `data/admin-password.txt` (`admin-test`)

Left out on purpose: the Unity board game (the map area shows only its grid background), every real problem, the real student list and all progress.
The clan **points and money are hidden** on the pages (CSS rule at the end of `public/index.html`'s style block).

The real student roster, passwords and problems live in the private main repo. Never copy `data/students.json` from there into this one.

## Hosting on Vercel (Pro, with our own gcc)

The same code runs as one Vercel function (`api/index.js`, routes in `vercel.json`); locally it still runs with `node server.js`.

A Vercel function has no gcc, so the judge runs **inside a Vercel Sandbox** (an isolated microVM with its own gcc, `@vercel/sandbox`). One sandbox is kept per function instance; each Submit writes the code there, compiles it once with gcc, runs every test case and sends the results back. This is close to the speed of a local gcc.

One-time setup:

1. `npm install`, then `vercel link` and `vercel env pull` (writes `.env.local` with a short-lived token).
2. `npm run gcc-snapshot` creates a sandbox snapshot that already has gcc installed and prints `GCC_SNAPSHOT_ID=snap_...`.
3. In the Vercel project (Settings -> Environment Variables) add:
   - `GCC_SNAPSHOT_ID` - the id from step 2.
   - `SESSION_SECRET` - any long random text (signs the login cookies; there is no server memory to keep sessions in).
   - `ADMIN_PASSWORD` - optional, otherwise the one in `data/admin-password.txt`.
4. Import the repo in Vercel (branch `test-fork`), no build command, and deploy.

Notes:

- Without `GCC_SNAPSHOT_ID` the first Submit on each function instance installs gcc into a fresh sandbox (about half a minute). Make the snapshot.
- The snapshot belongs to one region (default `iad1`); keep the functions in the same region.
- `SANDBOX_VCPUS` (default 2) sets the sandbox size. Sandboxes are billed by active CPU time and creations; see the Vercel pricing page.
- Optional: `COMPILE_API` (a Piston-compatible service) switches the judge to that instead of a sandbox.
- **Nothing is saved between requests.** The bundled `data/` is copied to `/tmp` when a function instance starts. Logins, the example problems and tests always work, but clan progress, hints, saved code, admin edits and uploads live only as long as that instance and are not shared between instances. For a real camp use a normal server (`deploy/`) or add a database.
- Logins are signed cookies, so "a new login ends the old one" no longer applies.
- Do not store the real student list in a repo that is deployed this way.

## Hosting on Hostinger Cloud (Node.js app)

Tested on the Cloud Startup plan. Deploy the folder as a Node.js app (entry file `server.js`, Node 22) from hPanel, the Hostinger CLI, or the Hostinger MCP. The server has GCC 11 as `g++` but no `gcc` command, so the site compiles C with `g++ -x c` automatically (no `-static`, which needs a static libc). A compile plus run takes about 0.1 s.

Environment variables to set on the Node.js app:

- `ADMIN_PASSWORD` - the admin page password.
- `DATA_DIR` - a folder **outside** the app, e.g. `/home/<user>/bjkit-test-data`. Hostinger replaces the app folder on every deploy, so anything written there would be lost. The folder is filled from the bundled `data/` on the first start; later deploys keep the data in it (so changes to the bundled `data/` do not reach it: edit through the admin page, or delete the folder to start again).
- `JUDGE_TMP` - a folder where compiled programs may run, e.g. `/home/<user>/bjkit-judge-work`. `/tmp` on this host does not allow running programs.
