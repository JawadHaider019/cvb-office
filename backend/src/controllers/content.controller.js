import { fetchPublicSiteData, validateSitePatch, applySiteUpdate, fetchVersions, restoreSiteVersion, ValidationError, } from '../services/content.service.js';

export async function getContent(req, res) {
    const data = await fetchPublicSiteData({ includePrivate: Boolean(req.admin) });
    res.setHeader('Cache-Control', 'no-store');
    res.json(data);
}

export async function getSettings(req, res) {
    const data = await fetchPublicSiteData({ includePrivate: Boolean(req.admin) });
    res.json(data.generalSettings);
}

export async function getPrices(req, res) {
    const data = await fetchPublicSiteData();
    res.json(data.priceSettings);
}

export async function updateContent(req, res) {
    let patch;
    try {
        patch = validateSitePatch(req.body);
    }
    catch (e) {
        if (e instanceof ValidationError) return res.status(400).json({ success: false, error: e.message });
        throw e;
    }
    await applySiteUpdate(patch, req.admin.email);
    res.json({ success: true, message: 'Gespeichert' });
}

export async function getVersions(req, res) {
    const versions = await fetchVersions(req.params.key);
    res.json(versions);
}

export async function restoreVersion(req, res) {
    const { key } = req.params;
    const versionId = req.body?.versionId ?? req.body?.versionIndex;
    try {
        const ok = await restoreSiteVersion(key, versionId, req.admin.email);
        if (!ok) return res.status(404).json({ success: false, error: 'Version nicht gefunden' });
    }
    catch (e) {
        if (e instanceof ValidationError) return res.status(400).json({ success: false, error: e.message });
        throw e;
    }
    res.json({ success: true, message: 'Version wiederhergestellt' });
}
