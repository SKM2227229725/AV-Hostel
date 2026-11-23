import http from 'http';
import { execSync } from 'child_process';

try {
  const excluded = execSync('netsh interface ipv4 show excludedportrange protocol=tcp').toString();
  console.log('Excluded port ranges:\n', excluded);
} catch (e: any) {
  console.log('Error checking netsh:', e.message);
}

// Test binding to 127.0.0.1 vs 0.0.0.0 vs 5001
for (const host of ['127.0.0.1', '0.0.0.0']) {
  const s = http.createServer((req, res) => res.end('ok'));
  s.listen(5000, host, () => {
    console.log(`Success on ${host}:5000`);
    s.close();
  });
  s.on('error', (err) => console.log(`Failed on ${host}:5000 ->`, err.message));
}
