'use client';
import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { defaultSiteContent, defaultPriceSettings, defaultGeneralSettings, defaultFeatures, defaultSteps, defaultFaqs, } from '../data/defaultContent';
import { scrollBehavior } from '../lib/motion';
import { showAlertPopup } from '../components/ConfirmDialog';

/**
 * Global page state.
 *
 * The server is the only source of truth for content, prices and settings: the page is
 * rendered with the server data (see app/page.jsx) and every admin change is saved through
 * the API. Nothing about content, requests or login is kept in the browser's storage.
 */

/** Resolve backend API base URL; empty string = same origin via the Next.js rewrite. */
const getApiBaseUrl = () => {
    const envUrl = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) || '';
    const configured = envUrl.trim();
    return configured ? configured.replace(/\/+$/, '') : '';
};
const API_BASE_URL = getApiBaseUrl();

/** Fetch helper: never throws, returns null when the server cannot be reached. */
const safeApiFetch = async (url, options = {}, timeoutMs = 8000) => {
    if (typeof window === 'undefined') return null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        return await fetch(url, {
            credentials: API_BASE_URL ? 'include' : 'same-origin',
            ...options,
            signal: controller ? controller.signal : undefined,
        });
    }
    catch {
        return null;
    }
    finally {
        if (timer) clearTimeout(timer);
    }
};

const readJson = async (res) => (res ? res.json().catch(() => null) : null);

// Old browser storage keys from earlier versions (content, requests and a plain-text password).
const LEGACY_STORAGE_KEYS = [
    'cvb_office_content_v1',
    'cvb_office_prices_v1',
    'cvb_office_settings_v1',
    'cvb_office_features_v1',
    'cvb_office_steps_v1',
    'cvb_office_faqs_v1',
    'cvb_office_requests_v1',
    'cvb_office_auth_v1',
    'cvb_office_admin_pw_v1',
];

/** Unsaved admin drafts for the preview tab (this browser only). */
export const PREVIEW_STORAGE_KEY = 'cvb_office_preview_v1';

const AppContext = createContext(undefined);

/** Extract contact name, phone, and internal notes from both dedicated fields and legacy notes text. */
export const parseRequestContact = (req) => {
    const rawNotes = (req?.notes || '').trim();
    let contactName = (req?.contact_name || '').trim();
    let phone = (req?.phone || '').trim();
    let cleanNotes = rawNotes;

    if (rawNotes && (!contactName || !phone)) {
        const parts = rawNotes.split('|').map((p) => p.trim());
        const remaining = [];
        parts.forEach((part) => {
            if (/^Ansprechpartner\s*:/i.test(part) && !contactName) {
                contactName = part.replace(/^Ansprechpartner\s*:/i, '').trim();
            } else if (/^Telefon\s*:/i.test(part) && !phone) {
                phone = part.replace(/^Telefon\s*:/i, '').trim();
            } else if (part) {
                remaining.push(part);
            }
        });
        cleanNotes = remaining.join(' | ');
    }

    return { contactName, phone, cleanNotes };
};

const nonEmptyList = (list, fallback) => (Array.isArray(list) && list.length > 0 ? list : fallback);

export const AppProvider = ({ children, initialData = null }) => {
    const [content, setContent] = useState(() => ({ ...defaultSiteContent, ...(initialData?.content || {}) }));
    const [priceSettings, setPriceSettings] = useState(() => ({ ...defaultPriceSettings, ...(initialData?.priceSettings || {}) }));
    const [generalSettings, setGeneralSettings] = useState(() => ({ ...defaultGeneralSettings, ...(initialData?.generalSettings || {}) }));
    const [features, setFeatures] = useState(() => nonEmptyList(initialData?.features, defaultFeatures));
    const [steps, setSteps] = useState(() => nonEmptyList(initialData?.steps, defaultSteps));
    const [faqs, setFaqs] = useState(() => nonEmptyList(initialData?.faqs, defaultFaqs));
    const [requests, setRequests] = useState([]);
    const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
    const [adminUser, setAdminUser] = useState(null);
    const [authChecked, setAuthChecked] = useState(false);
    // Kept for compatibility with existing components; the server enforces the lockout.
    const [adminLoginAttempts] = useState(0);
    const [adminLockUntil] = useState(null);
    const [currentView, setCurrentView] = useState('public');
    const [isPreview, setIsPreview] = useState(false);

    const loggedInRef = useRef(false);
    useEffect(() => {
        loggedInRef.current = isAdminLoggedIn;
    }, [isAdminLoggedIn]);

    const handleSetCurrentView = (view) => {
        setCurrentView(view);
        if (typeof window !== 'undefined' && window.history?.pushState) {
            if (view === 'admin' && window.location.pathname !== '/admin') {
                window.history.pushState({}, '', '/admin');
            } else if (view === 'public' && window.location.pathname === '/admin') {
                window.history.pushState({}, '', '/');
            }
        }
    };

    // Interactive conversion sync
    const [selectedVehicleCount, setSelectedVehicleCount] = useState(1);
    const selectVehicleAndScrollToForm = (count) => {
        setSelectedVehicleCount(count);
        const formElement = document.getElementById('buchen');
        if (formElement) {
            formElement.scrollIntoView({ behavior: scrollBehavior() });
        }
    };

    // ------------------------------------------------------------------
    // Loading from the server
    // ------------------------------------------------------------------
    const applySiteData = useCallback((data) => {
        if (!data) return;
        if (data.content) setContent({ ...defaultSiteContent, ...data.content });
        if (data.priceSettings) setPriceSettings({ ...defaultPriceSettings, ...data.priceSettings });
        if (data.generalSettings) setGeneralSettings({ ...defaultGeneralSettings, ...data.generalSettings });
        if (Array.isArray(data.features) && data.features.length > 0) setFeatures(data.features);
        if (Array.isArray(data.steps) && data.steps.length > 0) setSteps(data.steps);
        if (Array.isArray(data.faqs) && data.faqs.length > 0) setFaqs(data.faqs);
    }, []);

    const reloadSiteData = useCallback(async () => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/content`, { cache: 'no-store' });
        if (res && res.ok) applySiteData(await readJson(res));
    }, [applySiteData]);

    const reloadRequests = useCallback(async () => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/requests`, { cache: 'no-store' });
        if (res && res.ok) {
            const list = await readJson(res);
            if (Array.isArray(list)) setRequests(list);
        }
    }, []);

    const handleSessionLost = useCallback(() => {
        if (!loggedInRef.current) return;
        loggedInRef.current = false;
        setIsAdminLoggedIn(false);
        setAdminUser(null);
        setRequests([]);
        if (typeof window !== 'undefined') {
            showAlertPopup({
                title: 'Sitzung abgelaufen',
                message: 'Deine Sitzung ist abgelaufen. Bitte melde Dich erneut an. Die letzte Änderung wurde nicht gespeichert.',
                tone: 'error',
            });
        }
    }, []);

    /** Admin API call: sends the session cookie and the anti-CSRF header. */
    const adminFetch = useCallback(async (path, { method = 'GET', body } = {}) => {
        const res = await safeApiFetch(`${API_BASE_URL}${path}`, {
            method,
            headers: {
                'X-CVB-Admin': '1',
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        }, 30000);
        if (!res) return { success: false, error: 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.' };
        const data = await readJson(res);
        if (res.status === 401) {
            handleSessionLost();
            return { success: false, status: 401, error: data?.error || 'Bitte melde Dich erneut an.' };
        }
        if (!res.ok) return { success: false, status: res.status, error: data?.error || 'Das hat leider nicht geklappt.' };
        return { success: true, data };
    }, [handleSessionLost]);

    // On start: remove old browser data, set the view from the URL, check the admin session
    useEffect(() => {
        try {
            LEGACY_STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
        }
        catch { }
        const path = window.location.pathname;
        if (path === '/admin') {
            setCurrentView('admin');
        } else if (path !== '/' && path !== '' && !path.startsWith('/#')) {
            setCurrentView('404');
        }
        // Preview of unsaved changes (opened from the admin panel): only in this browser tab, nothing is saved
        let previewing = false;
        if (path === '/' && new URLSearchParams(window.location.search).get('vorschau') === '1') {
            try {
                const draft = JSON.parse(localStorage.getItem(PREVIEW_STORAGE_KEY) || 'null');
                if (draft && Date.now() - (draft.at || 0) < 60 * 60 * 1000) {
                    applySiteData(draft);
                    setIsPreview(true);
                    previewing = true;
                }
            }
            catch { }
        }
        (async () => {
            const res = await safeApiFetch(`${API_BASE_URL}/api/auth/me`, { cache: 'no-store' });
            const data = await readJson(res);
            if (res && res.ok && data?.user) {
                loggedInRef.current = true;
                setAdminUser(data.user);
                setIsAdminLoggedIn(true);
                reloadRequests();
                if (!previewing) reloadSiteData(); // includes private settings for the admin
            } else if (!initialData && !previewing) {
                reloadSiteData();
            }
            // Only the admin area waits for this answer. For visitors of the public page nothing
            // changes, so no state update (it would re-render the whole page once more).
            if (path === '/admin' || loggedInRef.current) setAuthChecked(true);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ------------------------------------------------------------------
    // Saving content (admin)
    // ------------------------------------------------------------------
    /** Save a change. On failure: tell the admin and reload the real server state. */
    const syncContentPatch = useCallback(async (payload) => {
        const res = await adminFetch('/api/content', { method: 'PUT', body: payload });
        if (!res.success) {
            if (res.status !== 401 && typeof window !== 'undefined') {
                showAlertPopup({ title: 'Speichern fehlgeschlagen', message: `Nicht gespeichert: ${res.error}`, tone: 'error' });
            }
            reloadSiteData();
        }
        return res;
    }, [adminFetch, reloadSiteData]);

    // Object sections: the server merges, so only the changed fields are sent
    const updateContent = (newContent) => {
        setContent((prev) => ({ ...prev, ...newContent }));
        return syncContentPatch({ content: newContent });
    };
    const updatePriceSettings = (newPrices) => {
        setPriceSettings((prev) => ({ ...prev, ...newPrices }));
        return syncContentPatch({ priceSettings: newPrices });
    };
    const updateGeneralSettings = (newSettings) => {
        setGeneralSettings((prev) => ({ ...prev, ...newSettings }));
        return syncContentPatch({ generalSettings: newSettings });
    };

    // List sections: the full list is sent
    const saveList = (key, setter, next) => {
        setter(next);
        return syncContentPatch({ [key]: next });
    };
    const setAllFeatures = (newFeatures) => saveList('features', setFeatures, newFeatures);
    const updateFeature = (id, updated) => saveList('features', setFeatures, features.map((item) => (item.id === id ? { ...item, ...updated } : item)));
    const addFeature = (feature) => saveList('features', setFeatures, [
        ...features,
        { ...feature, id: `f-${Date.now()}`, sort_order: features.length + 1 },
    ]);
    const deleteFeature = (id) => saveList('features', setFeatures, features.filter((item) => item.id !== id));
    const toggleFeatureVisibility = (id) => saveList('features', setFeatures, features.map((item) => (item.id === id ? { ...item, visible: item.visible === false } : item)));

    const setAllSteps = (newSteps) => saveList('steps', setSteps, newSteps);
    const updateStep = (id, updated) => saveList('steps', setSteps, steps.map((item) => (item.id === id ? { ...item, ...updated } : item)));

    const setAllFaqs = (newFaqs) => saveList('faqs', setFaqs, newFaqs);
    const updateFaq = (id, updated) => saveList('faqs', setFaqs, faqs.map((item) => (item.id === id ? { ...item, ...updated } : item)));
    const addFaq = (faq) => saveList('faqs', setFaqs, [
        ...faqs,
        { ...faq, id: `faq-${Date.now()}`, sort_order: faqs.length + 1 },
    ]);
    const deleteFaq = (id) => saveList('faqs', setFaqs, faqs.filter((item) => item.id !== id));
    const toggleFaqVisibility = (id) => saveList('faqs', setFaqs, faqs.map((item) => (item.id === id ? { ...item, visible: item.visible === false } : item)));

    /** Upload an image (data URL from the image field). Returns { success, url } or { success:false, error }. */
    const uploadImage = async (dataUrl, fileName, alt) => {
        const res = await adminFetch('/api/admin/media', { method: 'POST', body: { dataUrl, fileName, alt } });
        return res.success ? { success: true, url: res.data.url } : res;
    };

    // ------------------------------------------------------------------
    // Sign-up form (public)
    // ------------------------------------------------------------------
    const serverErrorText = () => `Das hat leider nicht geklappt. Bitte versuche es später noch einmal oder schreib uns an ${generalSettings.contactEmail || content.contactEmail || 'info@caravan-vermieter-bund.de'}.`;

    const submitSignUpRequest = async (email, vehicleCount, priceConsent, privacyConsent, honeypotValue, formOpenedAt) => {
        // Quick checks in the browser; the server checks everything again
        const trimmedEmail = (email || '').trim().toLowerCase();
        if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            return { success: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' };
        }
        if (!Number.isInteger(vehicleCount) || vehicleCount < 1 || vehicleCount > 999) {
            return { success: false, error: 'Bitte gib die Anzahl Deiner Fahrzeuge an (Zahl ab 1).' };
        }
        if (!priceConsent) {
            return { success: false, error: 'Bitte bestätige den Preis, damit wir Deine Anfrage bearbeiten können.' };
        }
        if (!privacyConsent) {
            return { success: false, error: 'Bitte stimme der Datenschutzerklärung zu.' };
        }
        const response = await safeApiFetch(`${API_BASE_URL}/api/requests`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: trimmedEmail,
                vehicleCount,
                priceConsent: Boolean(priceConsent),
                privacyConsent: Boolean(privacyConsent),
                honeypot: honeypotValue || '',
                formOpenedAt,
            }),
        }, 15000);
        // Never pretend success when the request was not saved
        if (!response) return { success: false, error: serverErrorText() };
        const data = await readJson(response);
        if (!response.ok || !data?.success) {
            return { success: false, field: response.status < 500 ? data?.field : undefined, error: (response.status < 500 && data?.error) || serverErrorText() };
        }
        if (loggedInRef.current) reloadRequests();
        return { success: true, message: data.message };
    };

    // ------------------------------------------------------------------
    // Requests (admin)
    // ------------------------------------------------------------------
    const patchRequest = async (id, patch) => {
        setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
        const res = await adminFetch(`/api/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch });
        if (!res.success) {
            if (res.status !== 401) showAlertPopup({ title: 'Speichern fehlgeschlagen', message: `Nicht gespeichert: ${res.error}`, tone: 'error' });
            reloadRequests();
        }
        return res;
    };
    const updateRequestStatus = (id, status) => patchRequest(id, { status });
    const updateRequestNote = (id, notes) => patchRequest(id, { notes });
    const deleteRequest = async (id) => {
        setRequests((prev) => prev.filter((r) => r.id !== id));
        const res = await adminFetch(`/api/requests/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.success) {
            if (res.status !== 401) showAlertPopup({ title: 'Löschen fehlgeschlagen', message: `Nicht gelöscht: ${res.error}`, tone: 'error' });
            reloadRequests();
        }
        return res;
    };

    // CSV export from the server (semicolon separated with BOM for German Excel)
    const exportRequestsCsv = async () => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/requests/export`, { cache: 'no-store' }, 30000);
        if (!res || !res.ok) {
            if (res && res.status === 401) handleSessionLost();
            else showAlertPopup({ title: 'Export fehlgeschlagen', message: 'Der Export hat leider nicht geklappt. Bitte versuche es noch einmal.', tone: 'error' });
            return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `CVB-Office-Anfragen_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // ------------------------------------------------------------------
    // Admin login and account
    // ------------------------------------------------------------------
    const finishLogin = (user) => {
        loggedInRef.current = true;
        setAdminUser(user || null);
        setIsAdminLoggedIn(true);
        reloadRequests();
        reloadSiteData();
    };

    const loginAdmin = async (email, password) => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
        if (!res) return { success: false, error: 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.' };
        const data = await readJson(res);
        if (!res.ok || !data?.success) {
            return { success: false, error: data?.error || 'Anmeldung fehlgeschlagen.' };
        }
        // Two-step login: the code from the authenticator app is needed next
        if (data.twoStepRequired) {
            return { success: false, twoStepRequired: true, pendingToken: data.pendingToken };
        }
        finishLogin(data.user);
        handleSetCurrentView('admin');
        return { success: true };
    };

    const verifyLoginCode = async (pendingToken, code, email) => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/auth/login/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pendingToken, code, email }),
        });
        if (!res) return { success: false, error: 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.' };
        const data = await readJson(res);
        if (!res.ok || !data?.success) return { success: false, expired: Boolean(data?.expired), error: data?.error || 'Anmeldung fehlgeschlagen.' };
        finishLogin(data.user);
        handleSetCurrentView('admin');
        return { success: true };
    };

    // Two-step login settings
    const startTwoStepSetup = async () => {
        const res = await adminFetch('/api/auth/2fa/setup', { method: 'POST', body: {} });
        return res.success ? { success: true, ...res.data } : res;
    };
    const enableTwoStep = async (code) => {
        const res = await adminFetch('/api/auth/2fa/enable', { method: 'POST', body: { code } });
        if (res.success) setAdminUser((u) => (u ? { ...u, twoStep: true } : u));
        return res;
    };
    const disableTwoStep = async (currentPassword, code) => {
        const res = await adminFetch('/api/auth/2fa/disable', { method: 'POST', body: { currentPassword, code } });
        if (res.success) setAdminUser((u) => (u ? { ...u, twoStep: false } : u));
        return res;
    };

    // Admin users
    const listAdminUsers = async () => {
        const res = await adminFetch('/api/admin/users');
        return res.success ? res.data : [];
    };
    const addAdminUser = (email, password) => adminFetch('/api/admin/users', { method: 'POST', body: { email, password } });
    const removeAdminUser = (id) => adminFetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });

    // Version history (last 20 per part)
    const fetchVersions = async (key) => {
        const res = await adminFetch(`/api/versions/${encodeURIComponent(key)}`);
        return res.success && Array.isArray(res.data) ? res.data : [];
    };
    const restoreVersion = async (key, versionId) => {
        const res = await adminFetch(`/api/versions/restore/${encodeURIComponent(key)}`, { method: 'POST', body: { versionId } });
        if (res.success) await reloadSiteData();
        return res;
    };

    const verifyAdminPassword = async (currentPassword) => {
        const res = await adminFetch('/api/auth/verify-password', { method: 'POST', body: { currentPassword } });
        return res.success ? { success: true } : { success: false, error: res.error };
    };

    const changeAdminPassword = async (currentPassword, newPassword) => {
        const res = await adminFetch('/api/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
        return res.success ? { success: true } : { success: false, error: res.error };
    };

    const changeAdminEmail = async (email, currentPassword) => {
        const res = await adminFetch('/api/auth/change-email', { method: 'POST', body: { email, currentPassword } });
        if (res.success && res.data?.user) setAdminUser(res.data.user);
        return res.success ? { success: true } : { success: false, error: res.error };
    };

    const requestPasswordReset = async (email) => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
        });
        const data = await readJson(res);
        if (!res || !res.ok) return { success: false, error: data?.error || 'Das hat leider nicht geklappt. Bitte versuche es später noch einmal.' };
        return { success: true, message: data?.message };
    };

    const resetAdminPassword = async (token, password) => {
        const res = await safeApiFetch(`${API_BASE_URL}/api/auth/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, password }),
        });
        const data = await readJson(res);
        if (!res || !res.ok || !data?.success) return { success: false, error: data?.error || 'Das hat leider nicht geklappt.' };
        finishLogin(data.user);
        return { success: true };
    };

    const logoutAdmin = async () => {
        loggedInRef.current = false;
        setIsAdminLoggedIn(false);
        setAdminUser(null);
        setRequests([]);
        handleSetCurrentView('public');
        await safeApiFetch(`${API_BASE_URL}/api/auth/logout`, { method: 'POST', headers: { 'X-CVB-Admin': '1' } });
        reloadSiteData();
    };

    const resetAllToDefaults = () => {
        setContent(defaultSiteContent);
        setPriceSettings(defaultPriceSettings);
        setGeneralSettings((prev) => ({ ...defaultGeneralSettings, alertEmail: prev.alertEmail || defaultGeneralSettings.alertEmail }));
        setFeatures(defaultFeatures);
        setSteps(defaultSteps);
        setFaqs(defaultFaqs);
        return syncContentPatch({
            content: defaultSiteContent,
            priceSettings: defaultPriceSettings,
            generalSettings: { ...defaultGeneralSettings, alertEmail: generalSettings.alertEmail || defaultGeneralSettings.alertEmail },
            features: defaultFeatures,
            steps: defaultSteps,
            faqs: defaultFaqs,
        });
    };

    return (<AppContext.Provider value={{
            content,
            updateContent,
            priceSettings,
            updatePriceSettings,
            generalSettings,
            updateGeneralSettings,
            features,
            setAllFeatures,
            updateFeature,
            addFeature,
            deleteFeature,
            toggleFeatureVisibility,
            steps,
            setAllSteps,
            updateStep,
            faqs,
            setAllFaqs,
            updateFaq,
            addFaq,
            deleteFaq,
            toggleFaqVisibility,
            uploadImage,
            requests,
            reloadRequests,
            submitSignUpRequest,
            updateRequestStatus,
            updateRequestNote,
            deleteRequest,
            exportRequestsCsv,
            isAdminLoggedIn,
            adminUser,
            authChecked,
            adminLoginAttempts,
            adminLockUntil,
            loginAdmin,
            verifyLoginCode,
            startTwoStepSetup,
            enableTwoStep,
            disableTwoStep,
            listAdminUsers,
            addAdminUser,
            removeAdminUser,
            fetchVersions,
            restoreVersion,
            isPreview,
            verifyAdminPassword,
            changeAdminPassword,
            changeAdminEmail,
            requestPasswordReset,
            resetAdminPassword,
            logoutAdmin,
            currentView,
            setCurrentView: handleSetCurrentView,
            selectedVehicleCount,
            setSelectedVehicleCount,
            selectVehicleAndScrollToForm,
            resetAllToDefaults,
        }}>
      {children}
    </AppContext.Provider>);
};
export const useApp = () => {
    const context = useContext(AppContext);
    if (!context) {
        throw new Error('useApp must be used within an AppProvider');
    }
    return context;
};
