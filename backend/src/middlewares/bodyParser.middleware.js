import express from 'express';

/**
 * JSON body limits.
 * - Default: 100 KB. The public sign-up form and all other calls are tiny.
 * - Image upload and content save: up to 15 MB (10 MB image + base64 overhead),
 *   but only parsed AFTER the admin check, so anonymous visitors can never make
 *   the server read a large body.
 */
const LARGE_BODY_ROUTES = [
    { method: 'POST', path: '/api/admin/media' },
    { method: 'PUT', path: '/api/content' },
];

const smallJson = express.json({ limit: '100kb' });

export const largeJson = express.json({ limit: '15mb' });

export function defaultJson(req, res, next) {
    const large = LARGE_BODY_ROUTES.some((r) => r.method === req.method && r.path === req.path);
    return large ? next() : smallJson(req, res, next);
}
