import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');
const indexFile = path.join(distDir, 'index.html');

const app = express();
app.disable('x-powered-by');

app.use(
  express.static(distDir, {
    index: false,
    setHeaders(res, filePath) {
      const baseName = path.basename(filePath);
      if (
        baseName === 'index.html' ||
        baseName === 'sw.js' ||
        baseName === 'registerSW.js' ||
        baseName === 'manifest.webmanifest'
      ) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      } else if (
        baseName === 'apple-touch-icon.png' ||
        baseName === 'favicon.ico' ||
        baseName.startsWith('mark-')
      ) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
    },
  })
);

app.get('*', (req, res) => {
  if (
    req.path.startsWith('/assets/') ||
    /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|webmanifest|json)$/i.test(req.path)
  ) {
    res.status(404).type('text/plain').send('Arquivo estático não encontrado.');
    return;
  }
  if (!fs.existsSync(indexFile)) {
    res.status(503).send('Aplicação ainda não compilada. Execute "npm run build".');
    return;
  }
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(indexFile);
});

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TechField server listening on port ${PORT}`);
});
