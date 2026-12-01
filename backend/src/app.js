import express from 'express';
import dotenv from 'dotenv';
import apiRouter from './routes/index.js';
import { defaultJson } from './middlewares/bodyParser.middleware.js';
import { securityHeaders, corsPolicy, trustProxySetting, notFoundHandler, errorHandler } from './middlewares/security.middleware.js';
dotenv.config();
export function createApp() {
    const app = express();
    app.disable('x-powered-by');
    // Real visitor IP only from trusted proxies (default: the local Next.js proxy)
    app.set('trust proxy', trustProxySetting());
    app.use(securityHeaders);
    app.use(corsPolicy);
    // 100 KB by default; image upload and content save get 15 MB after the admin check
    app.use(defaultJson);
    app.use('/api', apiRouter);
    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
}
export const app = createApp();
export default app;
