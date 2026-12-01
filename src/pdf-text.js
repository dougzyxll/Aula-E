import { spawn } from 'node:child_process';
export async function pdfText(bytes) {
  return new Promise((resolve, reject) => {
    const child = spawn('pdftotext', ['-f', '1', '-l', '25', '-enc', 'UTF-8', '-', '-'], {
      stdio: ['pipe', 'pipe', 'ignore']
    });
    let output = '',
      length = 0;
    const timer = setTimeout(() => child.kill(), 5500);
    child.on('error', () => {
      clearTimeout(timer);
      reject(Object.assign(Error('Instale o Poppler no servidor para resumir PDFs.'), {
        status: 503
      }));
    });
    child.stdin.on('error', () => {});
    child.stdout.on('data', chunk => {
      length += chunk.length;
      if (length < 1024 * 1024) output += chunk.toString();
    });
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0 || !output.trim()) reject(Object.assign(Error('O PDF não contém texto legível. Disponibilize uma versão TXT.'), {
        status: 422
      }));else resolve(output.slice(0, 12000));
    });
    child.stdin.end(bytes);
  });
}
