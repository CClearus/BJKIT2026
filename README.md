# BJKIT2026 - test fork

A stripped-down copy of the ICTP coding-camp site for testing. It contains only:

- the website and server (`node server.js` or `start.bat`, port 3000; needs `gcc` on the PATH or `setup-gcc.bat`)
- the **login system** with 12 fake accounts (`t1` ... `t12`, password `test1234`, spread over the 6 clans)
- the **example problems** (level 0): `แนะนำตัว` and `พิกัดลับ`
- the admin page at `/admin.html`, password in `data/admin-password.txt` (`admin-test`)

Left out on purpose: the Unity board game (the map area shows only its grid background), every real problem, the real student list and all progress.
The clan **points and money are hidden** on the pages (CSS rule at the end of `public/index.html`'s style block).

The real student roster, passwords and problems live in the private main repo. Never copy `data/students.json` from there into this one.
