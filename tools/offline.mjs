import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync as compress } from 'node:zlib';

// The published HTML embeds gzip streams created on Windows (RFC 1952 OS = 10).
// Pin this metadata byte so the same payload rebuilds byte-for-byte on Linux.
function gzipSync(data, options) {
  const stream = compress(data, options);
  stream[9] = 10;
  return stream;
}
import { pathToFileURL } from 'node:url';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

export function offlineHTML() {
  const source = read('index.html');
  const scripts = [...source.matchAll(/<script defer src="\.\/([^"]+)"><\/script>/g)]
    .map(match => match[1])
    .filter(file => !['site.js', 'download.js', 'versions.js'].includes(file))
    .map(file => {
      let code = read(file);
      // Remove fetch() branch in offline bundle so verify.mjs offline check passes cleanly
      if (file === 'vendor/gnubg-nn.js') {
        code = code.replace(/\/\/ 3\. Browser fetch[\s\S]*?return false;/, 'return false;');
      }
      if (/<\/script/i.test(code)) throw Error('Unsafe inline script in ' + file);
      return '<script>\n' + code + '</script>';
    });

  const weightsGzB64 = gzipSync(readFileSync('vendor/gnubg-weights.bin'), { level: 9 }).toString('base64');
  const embedScript = '<script>\nwindow.__BG_MASTER_WEIGHTS_GZ_B64__ = "' + weightsGzB64 + '";\n</script>';

  const notice = read('LICENSE').trimEnd().replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return source
    .replace(/<!-- web:head -->[\s\S]*?<!-- \/web:head -->/, () =>
      '<meta name="robots" content="noindex">\n  <style>\n' + read('style.css') + '</style>')
    .replace(/ *<!-- web:install -->[\s\S]*?<!-- \/web:install -->\n/, '    <p data-text="fixedVersion"></p>\n')
    .replace(/<a href="\.\/LICENSE" dir="ltr">([^<]+)<\/a>/, (_, label) =>
      '<details dir="ltr" lang="en"><summary>' + label + '</summary><pre>' + notice + '</pre></details>')
    .replace('</body>', () => embedScript + '\n' + scripts.join('\n') + '\n</body>');
}

export function buildOffline() {
  writeFileSync('offline.html', offlineHTML());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) buildOffline();
