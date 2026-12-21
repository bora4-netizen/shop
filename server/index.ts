import fs from 'node:fs';
import { createApp } from './app';

if (fs.existsSync('.env')) process.loadEnvFile();

const port = Number(process.env.PORT ?? 3001);
const app = createApp();

app.listen(port, () => {
  console.log(`Roast & Ritual API listening on http://localhost:${port}`);
});
