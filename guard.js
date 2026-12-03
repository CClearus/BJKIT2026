// Limits for students' code. Self-check: node guard.js
// This is a strong speed bump, not a sandbox: only a separate server or container really isolates programs.
// shortcut: Windows (the camp PC) has no ulimit or symbol check, only the time/output limits and badSource();
// run the camp on Linux when the limits matter.
const LINUX = process.platform !== 'win32';

const PROGRAM = { memoryMb: 256, cpuSeconds: 12 };   // 12 s: just over the longest time limit a problem can have
const COMPILER = { memoryMb: 2048, cpuSeconds: 30 };

// [command, args] that runs `exe` under the limits. A student's program also cannot write to files or start processes.
function command(exe, args, isCompiler = false) {
  if (!LINUX) return [exe, args];
  const l = isCompiler ? COMPILER : PROGRAM;
  const set = [`ulimit -v ${l.memoryMb * 1024}`, `ulimit -t ${l.cpuSeconds}`, 'ulimit -c 0'];
  if (!isCompiler) set.push('ulimit -f 0', '{ ulimit -u 1 2>/dev/null || ulimit -p 1; }');   // -u in bash, -p in dash
  return ['/bin/sh', ['-c', `${set.join('; ')}; exec "$0" "$@"`, exe, ...args]];
}

// Before compiling: no assembly (it gets around the function check) and only plain header names in #include
// (a path would show that file's contents in the compiler's messages). Returns '' or the reason.
function badSource(code) {
  const text = String(code).replace(/\?\?\//g, '\\').replace(/\\[ \t]*\r?\n/g, '')
    .replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m, str) => str || ' ');
  for (const m of text.matchAll(/^[ \t]*(?:#|%:|\?\?=)[ \t]*(?:include|include_next|import|embed)\b(.*)$/gm)) {
    if (!/^\s*(<(\w+\/)?\w+(\.h)?>|"\w+(\.h)?")\s*$/.test(m[1])) return 'Not allowed: #include may only name a standard header, such as <stdio.h>.';
  }
  const noStrings = text.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, '""');
  if (/\b(asm|__asm|__asm__)\b|##|%:%:|\?\?=\?\?=/.test(noStrings)) return 'Not allowed: assembly (asm) and the ## macro operator.';
  return '';
}

// After linking: which outside functions does the program use? (A function the student wrote with the same name is fine.)
const BANNED = new Set(('system popen fork vfork clone posix_spawn posix_spawnp execl execle execlp execv execve execvp execvpe fexecve '
  + 'kill killpg tgkill ptrace syscall setrlimit prlimit setsid daemon process_vm_readv process_vm_writev '
  + 'fopen freopen open openat creat remove unlink unlinkat rename renameat rmdir mkdir mkfifo mknod link symlink readlink '
  + 'chmod fchmod chown fchown lchown truncate ftruncate utime utimes opendir fdopendir scandir chdir fchdir shm_open '
  + 'socket connect bind listen accept accept4 sendto dlopen dlsym mmap mprotect ioctl getenv secure_getenv environ').split(' '));
// fopen64, __open_2, __getenv ... are the same functions
const plain = (s) => s.replace(/@.*/, '').replace(/^_+/, '').replace(/(_2|_chk)$/, '').replace(/64$/, '');

function bannedIn(nmOutput) {
  const found = nmOutput.split('\n').map((l) => /^\s*[Uw]\s+(\S+)/.exec(l)).filter(Boolean).map((m) => plain(m[1])).filter((n) => BANNED.has(n));
  return [...new Set(found)];
}

// Returns '' or the reason the compiled program may not run. Needs dynamic linking (no -static) so the names are visible.
async function badProgram(exe, runProcess) {
  if (!LINUX) return '';
  const r = await runProcess('nm', ['-u', exe], { timeoutMs: 10000, maxOutput: 1024 * 1024 });
  if (r.code !== 0) return 'The judge could not check the program (nm failed).';
  const found = bannedIn(r.stdout);
  return found.length ? `Not allowed here: ${found.map((n) => n + '()').join(', ')}. Programs may only read input and print output.` : '';
}

// A plain explanation for a program that was killed.
const why = (signal) => ({
  SIGSEGV: `crashed: bad memory access, endless recursion, or more than ${PROGRAM.memoryMb} MB of memory`,
  SIGXCPU: 'used too much CPU time', SIGXFSZ: 'writing files is not allowed', SIGFPE: 'division by zero',
  SIGABRT: 'stopped itself: often a memory error', SIGKILL: 'stopped by the judge',
}[signal] || '');

module.exports = { command, badSource, badProgram, bannedIn, why };

if (require.main === module) {
  const assert = require('assert');
  const ok = '#include <stdio.h>\n#include <sys/types.h>\n// asm in a comment\nint main(void){ printf("## asm"); return 0; }';
  assert.strictEqual(badSource(ok), '');
  for (const bad of ['#include "/etc/passwd"', '#include </etc/passwd>', '#define F "x"\n#include F', '??=include "../a.h"',
    'int main(){ __asm__("nop"); }', '#define J(a,b) a##b', '#inc\\\nlude "/etc/hosts"']) assert.notStrictEqual(badSource(bad), '', bad);
  assert.deepStrictEqual(bannedIn('  U printf@GLIBC_2.2.5\n  U fopen64@GLIBC_2.2.5\n  U __open_2\n  w __gmon_start__\n  U system'), ['fopen', 'open', 'system']);
  assert.deepStrictEqual(bannedIn('  U scanf\n  U malloc\n  U fdopen\n  U dup2\n  U __libc_start_main'), []);
  assert.ok(why('SIGSEGV') && why(null) === '');
  console.log('guard.js ok');
}
