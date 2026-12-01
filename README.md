# BJKIT2026 - test fork

A stripped-down copy of the ICTP coding-camp site for testing. It contains only:

- the website and server (`node server.js` or `start.bat`, port 3000; needs `gcc` on the PATH or `setup-gcc.bat`)
- the **login system** with 12 fake accounts (`t1` ... `t12`, password `test1234`, spread over the 6 clans)
- the **example problems** (level 0): `แนะนำตัว` and `พิกัดลับ`
- the admin page at `/admin.html`, password in `data/admin-password.txt` (`admin-test`)

Left out on purpose: the Unity board game (the map area shows only its grid background), every real problem, the real student list and all progress.
The clan **points and money are hidden** on the pages (CSS rule at the end of `public/index.html`'s style block).

The real student roster, passwords and problems live in the private main repo. Never copy `data/students.json` from there into this one.

## Hosting on Vercel

The same code runs as one Vercel function (`api/index.js`, routes in `vercel.json`); locally it still runs with `node server.js`.

1. Import the repo in Vercel (branch `test-fork`). No build command, no framework.
2. Project settings -> Environment Variables:
   - `SESSION_SECRET` - any long random text. It signs the login cookies (there is no server memory to keep sessions in).
   - `ADMIN_PASSWORD` - the admin page password (otherwise the one in `data/admin-password.txt` is used).
   - `COMPILE_API` - optional. Base URL of a Piston-compatible code runner, e.g. `https://emkc.org/api/v2/piston` (the default on Vercel) or your own Piston / compatible service. `COMPILE_API_KEY` is sent as the `Authorization` header if set.
3. Deploy.

What is different on Vercel, and why:

- **No gcc on Vercel**, so code is compiled and run by the online runner (`COMPILE_API`), one request per test case. If the public Piston is not available to you (it has needed a whitelist), run your own Piston and point `COMPILE_API` at it. Without a reachable runner the Submit button reports "The online code runner is not reachable".
- **Nothing is saved between requests.** The bundled `data/` is copied to `/tmp` when a function instance starts. Logins, example problems and tests always work, but clan progress, hints, saved code, admin edits and uploads live only as long as that instance (minutes to hours) and are not shared between instances. For a real camp use a normal server (`deploy/`) instead, or add a database.
- **Logins are signed cookies**, so "a new login ends the old one" no longer applies.
- Do not store the real student list in a repo that is deployed this way.
