// node tools/bump.mjs — GitHub Pages는 파일을 10분 캐시한다. src 모듈 import에 ?v=<시각>을 붙여 새 배포가 바로 보이게 한다.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const v = Date.now().toString(36);
const files = ['index.html', ...readdirSync('src').filter((f) => f.endsWith('.js')).map((f) => 'src/' + f),
  'beat/index.html', ...readdirSync('beat/src').filter((f) => f.endsWith('.js')).map((f) => 'beat/src/' + f),
  'horde/index.html', ...readdirSync('horde/src').filter((f) => f.endsWith('.js')).map((f) => 'horde/src/' + f),
  'murim/index.html', ...readdirSync('murim/src').filter((f) => f.endsWith('.js')).map((f) => 'murim/src/' + f)];
for (const f of files) {
  const s = readFileSync(f, 'utf8');
  const t = s.replace(/((?:from |import\(|src=)["'](?:\.\/|src\/)[\w-]+\.js)(\?v=\w+)?(["'])/g, `$1?v=${v}$3`);
  if (t !== s) { writeFileSync(f, t); console.log('bumped', f); }
}
console.log('version', v);
