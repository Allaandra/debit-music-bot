import fs from 'fs';
import path from 'path';

export const YOUTUBE_AUTH_COOKIE_NAMES = [
    'SID',
    'HSID',
    'SSID',
    'APISID',
    'SAPISID',
    '__Secure-1PSID',
    '__Secure-3PSID',
    'LOGIN_INFO'
];

export const ALLOWED_DOMAIN_SUFFIXES = ['youtube.com', 'youtu.be', 'google.com', 'googlevideo.com', 'ytimg.com'];
export const COOLDOWN_MS = 30 * 60 * 1000;
const EXPIRING_SOON_MS = 7 * 24 * 60 * 60 * 1000;

export const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
export const COOKIES_DIR = path.join(PROJECT_ROOT, 'cookies');
export const REGISTRY_PATH = path.join(COOKIES_DIR, 'registry.json');

export type CookieSlotStatus = 'active' | 'expiring' | 'cooldown' | 'expired' | 'disabled';

export interface CookieSlotInfo {
    id: string;
    label: string;
    enabled: boolean;
    priority: number;
    isLegacy: boolean;
    status: CookieSlotStatus;
    cookieCount: number;
    authKeysActive: number;
    authKeysExpired: number;
    authKeysTotal: number;
    earliestExpiry: string | null;
    addedAt: string;
    lastUsedAt: string | null;
    lastTestedAt: string | null;
    lastTestOk: boolean | null;
    cooldownUntil: string | null;
    lastError: string | null;
}

export interface CookiePoolSummary {
    totalSlots: number;
    activeSlots: number;
    cooldownSlots: number;
    expiredSlots: number;
    disabledSlots: number;
    adminConfigured: boolean;
    uiEnabled: boolean;
    slots: CookieSlotInfo[];
}

export interface StoredCookieSlot {
    id: string;
    label: string;
    filename: string;
    enabled: boolean;
    priority: number;
    addedAt: string;
    lastUsedAt: string | null;
    lastTestedAt: string | null;
    lastTestOk: boolean | null;
    cooldownUntil: number | null;
    lastError: string | null;
}

export interface LegacyState {
    enabled: boolean;
    hidden?: boolean;
    priority: number;
    lastUsedAt: string | null;
    lastTestedAt: string | null;
    lastTestOk: boolean | null;
    cooldownUntil: number | null;
    lastError: string | null;
}

export interface CookieRegistry {
    slots: StoredCookieSlot[];
    legacyState?: LegacyState;
}

export interface ActiveCookieHandle {
    id: string;
    label: string;
    filePath: string;
    isLegacy: boolean;
}

export interface AnalyzedCookies {
    sanitizedContent: string;
    cookieCount: number;
    authKeysActive: number;
    authKeysExpired: number;
    earliestExpiry: string | null;
}

export function isCookiesUiEnabled(): boolean {
    const raw = process.env.ENABLE_COOKIES_UI?.trim().toLowerCase();
    return raw !== 'false' && raw !== '0';
}

export function isCookieAdmin(userId?: string): boolean {
    if (!userId) return false;
    const raw = process.env.ADMIN_DISCORD_IDS || '';
    const admins = raw.split(',').map((s) => s.trim()).filter(Boolean);
    return admins.includes(userId);
}

export function canManageCookies(userId?: string): boolean {
    return isCookiesUiEnabled() && isCookieAdmin(userId);
}

export function resolveLegacyCookieFilePath(): string | null {
    const envPath = process.env.YOUTUBE_COOKIES_FILE;
    if (envPath) {
        const resolved = path.resolve(envPath);
        if (fs.existsSync(resolved)) return resolved;
    }
    const candidates = [
        path.resolve('cookies.txt'),
        path.join(process.cwd(), 'cookies.txt'),
        path.join(PROJECT_ROOT, 'cookies.txt'),
        'D:\\Bot\\cookies.txt'
    ];
    for (const cand of candidates) {
        if (fs.existsSync(cand)) return cand;
    }
    return null;
}

export function isCookieAuthError(message: string): boolean {
    const lower = (message || '').toLowerCase();
    return (
        lower.includes('sign in to confirm') ||
        lower.includes('not a bot') ||
        lower.includes('http error 403') ||
        lower.includes('403 forbidden') ||
        lower.includes('http error 429') ||
        lower.includes('too many requests') ||
        lower.includes('login_required') ||
        lower.includes('cookies') ||
        lower.includes('page needs to be reloaded')
    );
}

export function ensureCookiesDir(): void {
    if (!fs.existsSync(COOKIES_DIR)) {
        fs.mkdirSync(COOKIES_DIR, { recursive: true });
    }
}

export function loadRegistry(): CookieRegistry {
    try {
        if (fs.existsSync(REGISTRY_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
            return {
                slots: Array.isArray(parsed?.slots) ? parsed.slots : [],
                legacyState: parsed?.legacyState
            };
        }
    } catch {}
    return { slots: [] };
}

export function saveRegistry(registry: CookieRegistry): void {
    ensureCookiesDir();
    fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2), 'utf8');
}

function isAllowedCookieDomain(rawDomain: string): boolean {
    const clean = rawDomain.replace(/^#HttpOnly_/i, '').trim().toLowerCase().replace(/^\./, '');
    if (!clean) return false;
    return ALLOWED_DOMAIN_SUFFIXES.some((suffix) => clean === suffix || clean.endsWith(`.${suffix}`));
}

/**
 * Validates Netscape cookie content, strips unrelated third-party domains,
 * and computes auth-key health and expiry metadata.
 */
export function sanitizeAndAnalyzeCookies(rawText: string): AnalyzedCookies {
    if (!rawText || typeof rawText !== 'string') {
        throw new Error('Содержимое файла cookies пустое.');
    }

    const lines = rawText.split(/\r?\n/);
    const keptLines: string[] = [];
    const authSet = new Set(YOUTUBE_AUTH_COOKIE_NAMES);
    const activeAuth = new Set<string>();
    const expiredAuth = new Set<string>();
    const nowSec = Math.floor(Date.now() / 1000);
    let minAuthExpirySec: number | null = null;
    let minAnyExpirySec: number | null = null;

    for (const rawLine of lines) {
        const line = rawLine.trimEnd();
        if (!line.trim()) continue;
        if (line.startsWith('#') && !line.startsWith('#HttpOnly_')) continue;

        const parts = line.split('\t');
        if (parts.length < 7) continue;

        if (!isAllowedCookieDomain(parts[0])) continue;
        keptLines.push(line);

        const expirySec = Number(parts[4]);
        const name = parts[5]?.trim();
        if (Number.isFinite(expirySec) && expirySec > 0) {
            minAnyExpirySec = minAnyExpirySec === null ? expirySec : Math.min(minAnyExpirySec, expirySec);
        }

        if (name && authSet.has(name)) {
            if (Number.isFinite(expirySec) && expirySec > 0 && expirySec < nowSec) {
                expiredAuth.add(name);
            } else {
                activeAuth.add(name);
                if (Number.isFinite(expirySec) && expirySec > 0) {
                    minAuthExpirySec = minAuthExpirySec === null ? expirySec : Math.min(minAuthExpirySec, expirySec);
                }
            }
        }
    }

    if (keptLines.length === 0) {
        throw new Error('В файле не найдено валидных cookies для YouTube или Google (ожидается формат Netscape).');
    }

    const chosenExpirySec = minAuthExpirySec ?? minAnyExpirySec;
    return {
        sanitizedContent: `# Netscape HTTP Cookie File\n${keptLines.join('\n')}\n`,
        cookieCount: keptLines.length,
        authKeysActive: activeAuth.size,
        authKeysExpired: expiredAuth.size,
        earliestExpiry: chosenExpirySec ? new Date(chosenExpirySec * 1000).toISOString() : null
    };
}

export function analyzeFileIfPresent(filePath: string): Omit<AnalyzedCookies, 'sanitizedContent'> | null {
    try {
        if (!fs.existsSync(filePath)) return null;
        const raw = fs.readFileSync(filePath, 'utf8');
        const analyzed = sanitizeAndAnalyzeCookies(raw);
        return {
            cookieCount: analyzed.cookieCount,
            authKeysActive: analyzed.authKeysActive,
            authKeysExpired: analyzed.authKeysExpired,
            earliestExpiry: analyzed.earliestExpiry
        };
    } catch {
        return { cookieCount: 0, authKeysActive: 0, authKeysExpired: 0, earliestExpiry: null };
    }
}

function deriveSlotStatus(
    enabled: boolean,
    authKeysActive: number,
    authKeysExpired: number,
    cooldownUntil: number | null,
    earliestExpiry: string | null
): CookieSlotStatus {
    const now = Date.now();
    if (!enabled) return 'disabled';
    if (authKeysActive === 0 && authKeysExpired > 0) return 'expired';
    if (cooldownUntil && cooldownUntil > now) return 'cooldown';
    if (earliestExpiry) {
        const diff = new Date(earliestExpiry).getTime() - now;
        if (diff <= 0 && authKeysActive === 0) return 'expired';
        if (diff > 0 && diff <= EXPIRING_SOON_MS) return 'expiring';
    }
    return 'active';
}

export function buildSlotInfo(
    id: string,
    label: string,
    filePath: string,
    isLegacy: boolean,
    meta: {
        enabled: boolean;
        priority: number;
        addedAt: string;
        lastUsedAt: string | null;
        lastTestedAt: string | null;
        lastTestOk: boolean | null;
        cooldownUntil: number | null;
        lastError: string | null;
    }
): CookieSlotInfo {
    const analysis = analyzeFileIfPresent(filePath) ?? {
        cookieCount: 0,
        authKeysActive: 0,
        authKeysExpired: 0,
        earliestExpiry: null
    };
    const activeCooldown = meta.cooldownUntil && meta.cooldownUntil > Date.now() ? meta.cooldownUntil : null;
    const status = deriveSlotStatus(
        meta.enabled,
        analysis.authKeysActive,
        analysis.authKeysExpired,
        activeCooldown,
        analysis.earliestExpiry
    );

    return {
        id,
        label,
        enabled: meta.enabled,
        priority: meta.priority,
        isLegacy,
        status,
        cookieCount: analysis.cookieCount,
        authKeysActive: analysis.authKeysActive,
        authKeysExpired: analysis.authKeysExpired,
        authKeysTotal: YOUTUBE_AUTH_COOKIE_NAMES.length,
        earliestExpiry: analysis.earliestExpiry,
        addedAt: meta.addedAt,
        lastUsedAt: meta.lastUsedAt,
        lastTestedAt: meta.lastTestedAt,
        lastTestOk: meta.lastTestOk,
        cooldownUntil: activeCooldown ? new Date(activeCooldown).toISOString() : null,
        lastError: meta.lastError
    };
}

export function defaultLegacyState(): LegacyState {
    return {
        enabled: true,
        hidden: false,
        priority: 9999,
        lastUsedAt: null,
        lastTestedAt: null,
        lastTestOk: null,
        cooldownUntil: null,
        lastError: null
    };
}

export function resolveSlotFilePath(id: string, registry: CookieRegistry): { filePath: string; isLegacy: boolean } | null {
    if (id === 'legacy') {
        const legacyPath = resolveLegacyCookieFilePath();
        return legacyPath ? { filePath: legacyPath, isLegacy: true } : null;
    }
    const stored = registry.slots.find((s) => s.id === id);
    if (!stored) return null;
    const filePath = path.join(COOKIES_DIR, stored.filename);
    return fs.existsSync(filePath) ? { filePath, isLegacy: false } : null;
}
