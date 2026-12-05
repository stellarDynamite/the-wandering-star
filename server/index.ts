import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3001);
const app = createApp({ serveStatic: true });

app.listen(PORT, () => {
  process.stdout.write(
    `[SIGNAL 31] Server listening on http://localhost:${PORT}\n`
  );
});
