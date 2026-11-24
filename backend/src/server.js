import dotenv from 'dotenv';
import { app } from './app.js';
import { initDb, isConnectedToPostgres } from './config/db.js';
import { ensureInitialAdmin } from './services/auth.service.js';
dotenv.config();
const PORT = process.env.PORT || 5000;
// Listen on localhost only by default: visitors reach the API through the Next.js proxy
const HOST = process.env.HOST || '127.0.0.1';
async function startServer() {
    await initDb();
    await ensureInitialAdmin();
    app.listen(PORT, HOST, () => {
        console.log(`[CVB-Office Backend] Server running on http://${HOST}:${PORT}`);
        console.log(`[Database Status] Mode: ${isConnectedToPostgres ? 'PostgreSQL (Prisma)' : 'JSON fallback'}`);
    });
}
startServer().catch((err) => {
    console.error('Fatal error starting CVB-Office backend:', err);
    process.exit(1);
});
