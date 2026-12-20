import { createApp } from './app';

process.loadEnvFile();

const port = Number(process.env.PORT ?? 3001);
const app = createApp();

app.listen(port, () => {
  console.log(`Roast & Ritual API listening on http://localhost:${port}`);
});
