// Development build in watch mode: Angular app + background worker.
// Load dist/applymeter/browser as an unpacked extension.
import { spawn } from 'node:child_process';

const run = (command, args) =>
  spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });

const angular = run('npx', ['ng', 'build', '--watch', '--configuration', 'development']);
const background = run('node', ['scripts/build-background.mjs', '--watch']);

for (const child of [angular, background]) {
  child.on('exit', (code) => {
    angular.kill();
    background.kill();
    process.exit(code ?? 0);
  });
}
