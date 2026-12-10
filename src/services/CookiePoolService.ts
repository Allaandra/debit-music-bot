import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import youtubedl from 'youtube-dl-exec';
import {
    COOKIES_DIR,
    COOLDOWN_MS,
    analyzeFileIfPresent,
    buildSlotInfo,
    defaultLegacyState,
    ensureCookiesDir,
    isCookieAuthError,
    isCookiesUiEnabled,
    loadRegistry,
    resolveLegacyCookieFilePath,
    resolveSlotFilePath,
    sanitizeAndAnalyzeCookies,
    saveRegistry,
    type ActiveCookieHandle,
    type CookiePoolSummary,
    type CookieSlotInfo,
    type StoredCookieSlot
} from './CookiePoolUtils';

export * from './CookiePoolUtils';

const TEST_VIDEO_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const TEST_TIMEOUT_MS = 15_000;

/**
 * Multi-cookie pool manager supporting domain sanitization, failover with cooldown,
 * live yt-dlp verification, and backwards-compatible legacy cookies.txt handling.
 */
export class CookiePoolService {
    static getPoolSummary(): CookiePoolSummary {
        const registry = loadRegistry();
        const slots: CookieSlotInfo[] = [];

        for (const stored of registry.slots) {
            const filePath = path.join(COOKIES_DIR, stored.filename);
            if (!fs.existsSync(filePath)) continue;
            slots.push(buildSlotInfo(stored.id, stored.label, filePath, false, stored));
        }

        const legacyPath = resolveLegacyCookieFilePath();
        const legacyState = { ...defaultLegacyState(), ...registry.legacyState };
        if (legacyPath && !legacyState.hidden) {
            const stat = fs.statSync(legacyPath);
            slots.push(
                buildSlotInfo('legacy', 'Legacy (cookies.txt)', legacyPath, true, {
                    ...legacyState,
                    addedAt: stat.mtime.toISOString()
                })
            );
        }

        slots.sort((a, b) => a.priority - b.priority || a.addedAt.localeCompare(b.addedAt));

        return {
            totalSlots: slots.length,
            activeSlots: slots.filter((s) => s.status === 'active' || s.status === 'expiring').length,
            cooldownSlots: slots.filter((s) => s.status === 'cooldown').length,
            expiredSlots: slots.filter((s) => s.status === 'expired').length,
            disabledSlots: slots.filter((s) => s.status === 'disabled').length,
            adminConfigured: Boolean((process.env.ADMIN_DISCORD_IDS || '').trim()),
            uiEnabled: isCookiesUiEnabled(),
            slots
        };
    }

    static getOrderedActiveSlots(): ActiveCookieHandle[] {
        const registry = loadRegistry();
        const now = Date.now();
        const candidates: Array<ActiveCookieHandle & { priority: number; addedAt: string }> = [];

        for (const stored of registry.slots) {
            if (!stored.enabled) continue;
            if (stored.cooldownUntil && stored.cooldownUntil > now) continue;
            const filePath = path.join(COOKIES_DIR, stored.filename);
            const info = analyzeFileIfPresent(filePath);
            if (!info || (info.authKeysActive === 0 && info.authKeysExpired > 0)) continue;
            candidates.push({
                id: stored.id,
                label: stored.label,
                filePath,
                isLegacy: false,
                priority: stored.priority,
                addedAt: stored.addedAt
            });
        }

        const legacyPath = resolveLegacyCookieFilePath();
        const legacyState = { ...defaultLegacyState(), ...registry.legacyState };
        if (legacyPath && legacyState.enabled && !legacyState.hidden) {
            if (!legacyState.cooldownUntil || legacyState.cooldownUntil <= now) {
                const info = analyzeFileIfPresent(legacyPath);
                if (info && !(info.authKeysActive === 0 && info.authKeysExpired > 0)) {
                    candidates.push({
                        id: 'legacy',
                        label: 'Legacy (cookies.txt)',
                        filePath: legacyPath,
                        isLegacy: true,
                        priority: legacyState.priority,
                        addedAt: new Date(0).toISOString()
                    });
                }
            }
        }

        candidates.sort((a, b) => a.priority - b.priority || a.addedAt.localeCompare(b.addedAt));
        return candidates.map(({ id, label, filePath, isLegacy }) => ({ id, label, filePath, isLegacy }));
    }

    static addSlot(input: { label?: string; content: string }): CookieSlotInfo {
        const analyzed = sanitizeAndAnalyzeCookies(input.content);
        const registry = loadRegistry();
        ensureCookiesDir();

        const id = crypto.randomBytes(6).toString('hex');
        const filename = `${id}.txt`;
        const filePath = path.join(COOKIES_DIR, filename);
        fs.writeFileSync(filePath, analyzed.sanitizedContent, 'utf8');

        const maxPriority = registry.slots.reduce((max, s) => Math.max(max, s.priority), 0);
        const label = (input.label || '').trim() || `YouTube Account #${registry.slots.length + 1}`;
        const stored: StoredCookieSlot = {
            id,
            label: label.slice(0, 48),
            filename,
            enabled: true,
            priority: maxPriority + 1,
            addedAt: new Date().toISOString(),
            lastUsedAt: null,
            lastTestedAt: null,
            lastTestOk: null,
            cooldownUntil: null,
            lastError: null
        };

        registry.slots.push(stored);
        saveRegistry(registry);
        return buildSlotInfo(stored.id, stored.label, filePath, false, stored);
    }

    static updateSlot(
        id: string,
        patch: { enabled?: boolean; label?: string; priority?: number; clearCooldown?: boolean }
    ): CookieSlotInfo {
        const registry = loadRegistry();

        if (id === 'legacy') {
            const legacyPath = resolveLegacyCookieFilePath();
            if (!legacyPath) throw new Error('Legacy cookies.txt не найден');
            const current = { ...defaultLegacyState(), ...registry.legacyState };
            if (typeof patch.enabled === 'boolean') {
                current.enabled = patch.enabled;
                if (patch.enabled) current.hidden = false;
            }
            if (typeof patch.priority === 'number' && Number.isFinite(patch.priority)) current.priority = patch.priority;
            if (patch.clearCooldown) {
                current.cooldownUntil = null;
                current.lastError = null;
            }
            registry.legacyState = current;
            saveRegistry(registry);
            const stat = fs.statSync(legacyPath);
            return buildSlotInfo('legacy', 'Legacy (cookies.txt)', legacyPath, true, {
                ...current,
                addedAt: stat.mtime.toISOString()
            });
        }

        const stored = registry.slots.find((s) => s.id === id);
        if (!stored) throw new Error('Слот cookies не найден');

        if (typeof patch.enabled === 'boolean') stored.enabled = patch.enabled;
        if (typeof patch.label === 'string' && patch.label.trim()) stored.label = patch.label.trim().slice(0, 48);
        if (typeof patch.priority === 'number' && Number.isFinite(patch.priority)) stored.priority = patch.priority;
        if (patch.clearCooldown) {
            stored.cooldownUntil = null;
            stored.lastError = null;
        }

        saveRegistry(registry);
        const filePath = path.join(COOKIES_DIR, stored.filename);
        return buildSlotInfo(stored.id, stored.label, filePath, false, stored);
    }

    static deleteSlot(id: string): void {
        const registry = loadRegistry();
        if (id === 'legacy') {
            const current = { ...defaultLegacyState(), ...registry.legacyState };
            current.enabled = false;
            current.hidden = true;
            registry.legacyState = current;
            saveRegistry(registry);
            return;
        }

        const idx = registry.slots.findIndex((s) => s.id === id);
        if (idx === -1) throw new Error('Слот cookies не найден');
        const [removed] = registry.slots.splice(idx, 1);
        saveRegistry(registry);

        const filePath = path.join(COOKIES_DIR, removed.filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }

    static markSlotSuccess(id: string): void {
        const registry = loadRegistry();
        const nowIso = new Date().toISOString();
        if (id === 'legacy') {
            const current = { ...defaultLegacyState(), ...registry.legacyState };
            current.lastUsedAt = nowIso;
            current.cooldownUntil = null;
            current.lastError = null;
            registry.legacyState = current;
            saveRegistry(registry);
            return;
        }
        const stored = registry.slots.find((s) => s.id === id);
        if (!stored) return;
        stored.lastUsedAt = nowIso;
        stored.cooldownUntil = null;
        stored.lastError = null;
        saveRegistry(registry);
    }

    static markSlotFailure(id: string, errMsg: string): void {
        const registry = loadRegistry();
        const cleanErr = String(errMsg || 'YouTube auth error').split('\n')[0].slice(0, 180);
        const cooldownUntil = Date.now() + COOLDOWN_MS;
        if (id === 'legacy') {
            const current = { ...defaultLegacyState(), ...registry.legacyState };
            current.cooldownUntil = cooldownUntil;
            current.lastError = cleanErr;
            registry.legacyState = current;
            saveRegistry(registry);
            return;
        }
        const stored = registry.slots.find((s) => s.id === id);
        if (!stored) return;
        stored.cooldownUntil = cooldownUntil;
        stored.lastError = cleanErr;
        saveRegistry(registry);
    }

    static async testSlot(id: string): Promise<{ ok: boolean; message: string; slot: CookieSlotInfo }> {
        const registry = loadRegistry();
        const resolved = resolveSlotFilePath(id, registry);
        if (!resolved) throw new Error('Файл cookies не найден');

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
        const subprocess = youtubedl.exec(
            TEST_VIDEO_URL,
            {
                dumpSingleJson: true,
                f: 'bestaudio/best',
                skipDownload: true,
                noPlaylist: true,
                noWarnings: true,
                noCheckCertificates: true,
                cookies: resolved.filePath,
                extractorArgs: 'youtube:player_client=web_embedded,web',
                jsRuntimes: 'node'
            } as any,
            { signal: controller.signal }
        );

        const onAbort = () => {
            try { subprocess.kill(); } catch {}
        };
        controller.signal.addEventListener('abort', onAbort, { once: true });

        const nowIso = new Date().toISOString();
        try {
            await subprocess;
            clearTimeout(timer);

            if (resolved.isLegacy) {
                const current = { ...defaultLegacyState(), ...registry.legacyState };
                current.lastTestedAt = nowIso;
                current.lastTestOk = true;
                current.cooldownUntil = null;
                current.lastError = null;
                registry.legacyState = current;
            } else {
                const stored = registry.slots.find((s) => s.id === id);
                if (stored) {
                    stored.lastTestedAt = nowIso;
                    stored.lastTestOk = true;
                    stored.cooldownUntil = null;
                    stored.lastError = null;
                }
            }
            saveRegistry(registry);
            const updated = this.getPoolSummary().slots.find((s) => s.id === id)!;
            return { ok: true, message: 'Cookies validated successfully against YouTube.', slot: updated };
        } catch (err: any) {
            clearTimeout(timer);
            const rawMsg = String(err?.stderr || err?.message || 'yt-dlp verification failed');
            const isJscError =
                rawMsg.includes('Signature solving failed') ||
                rawMsg.includes('n challenge solving failed') ||
                rawMsg.includes('older than 90 days');

            const cleanErr = isJscError
                ? 'YouTube JS challenge failed — update yt-dlp (yt-dlp -U)'
                : rawMsg.split('\n').find((l: string) => l.includes('ERROR')) || rawMsg.split('\n')[0];
            const truncated = cleanErr.slice(0, 180);
            const cooldownUntil = !isJscError && isCookieAuthError(rawMsg) ? Date.now() + COOLDOWN_MS : null;

            if (resolved.isLegacy) {
                const current = { ...defaultLegacyState(), ...registry.legacyState };
                current.lastTestedAt = nowIso;
                current.lastTestOk = false;
                current.lastError = truncated;
                if (cooldownUntil) current.cooldownUntil = cooldownUntil;
                registry.legacyState = current;
            } else {
                const stored = registry.slots.find((s) => s.id === id);
                if (stored) {
                    stored.lastTestedAt = nowIso;
                    stored.lastTestOk = false;
                    stored.lastError = truncated;
                    if (cooldownUntil) stored.cooldownUntil = cooldownUntil;
                }
            }
            saveRegistry(registry);
            const updated = this.getPoolSummary().slots.find((s) => s.id === id)!;
            return { ok: false, message: truncated, slot: updated };
        } finally {
            clearTimeout(timer);
            controller.signal.removeEventListener('abort', onAbort);
        }
    }
}
