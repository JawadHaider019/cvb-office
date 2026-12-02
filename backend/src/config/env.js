/**
 * Loads .env before anything else.
 *
 * ES module imports are evaluated before the importing module's own body runs,
 * so calling dotenv.config() inside server.js happened AFTER every imported
 * module had already read process.env. auth.service.js therefore never saw
 * SESSION_SECRET and fell back to a random key on every start, which ended all
 * admin sessions at each restart. Importing this module first, before any other
 * import of the entry point, makes the variables available to all of them.
 */
import dotenv from 'dotenv';

dotenv.config();
