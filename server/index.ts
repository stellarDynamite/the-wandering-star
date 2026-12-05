import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3001);
const app = createApp({ serveStatic: true });

app.listen(PORT, () => {
  console.log(
    `[Binary Search Companion] Server listening on http://localhost:${PORT}`
  );
});
