import youtubedl from 'youtube-dl-exec';
import { isPreviewEntry } from './ResolverUtils';
import { CookiePoolService, isCookieAuthError } from './CookiePoolService';

export type SearchPlatform = 'auto' | 'soundcloud' | 'youtube';

export interface SearchCandidate {
    id: string;
    title: string;
    artist: string;
    duration: number;
    thumbnail: string | null;
    url: string;
    platform: 'SoundCloud' | 'YouTube';
}

export interface SearchResponse {
    results: SearchCandidate[];
    platform: SearchPlatform;
    cached: boolean;
}

const MAX_CACHE_SIZE = 100;
const CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_TIMEOUT_MS = 15_000;

const searchCache = new Map<string, { results: SearchCandidate[]; expiresAt: number }>();

function createAbortError(): Error {
    const err = new Error('Search request aborted');
    err.name = 'AbortError';
    return err;
}

export function isAbortError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const e = err as { name?: string; code?: string; message?: string };
    return e.name === 'AbortError' || e.code === 'ABORT_ERR' || e.message === 'The operation was aborted';
}

function getSearchCacheKey(platform: SearchPlatform, query: string, limit: number): string {
    return `${platform}:${query.trim().toLowerCase()}:${limit}`;
}

function storeSearchCache(key: string, results: SearchCandidate[]): void {
    if (results.length === 0) return;
    if (searchCache.has(key)) searchCache.delete(key);
    while (searchCache.size >= MAX_CACHE_SIZE) {
        const oldest = searchCache.keys().next().value;
        if (!oldest) break;
        searchCache.delete(oldest);
    }
    searchCache.set(key, { results, expiresAt: Date.now() + CACHE_TTL_MS });
}

function getCachedSearch(key: string): SearchCandidate[] | null {
    const entry = searchCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        searchCache.delete(key);
        return null;
    }
    return entry.results;
}

async function runSubprocessWithAbort(target: string, opts: Record<string, any>, signal?: AbortSignal): Promise<any> {
    if (signal?.aborted) throw createAbortError();

    const localController = new AbortController();
    const subprocess = youtubedl.exec(target, opts as any, { signal: localController.signal });

    const abortHandler = () => {
        localController.abort();
        try {
            subprocess.kill();
        } catch {}
    };

    const timeoutId = setTimeout(abortHandler, SEARCH_TIMEOUT_MS);
    signal?.addEventListener('abort', abortHandler, { once: true });

    try {
        const res = await subprocess;
        if (signal?.aborted) throw createAbortError();
        const raw = typeof res.stdout === 'string' ? res.stdout.trim() : '';
        if (!raw.startsWith('{')) return null;
        return JSON.parse(raw);
    } catch (err) {
        if (signal?.aborted || isAbortError(err)) {
            throw createAbortError();
        }
        throw err;
    } finally {
        clearTimeout(timeoutId);
        signal?.removeEventListener('abort', abortHandler);
    }
}

/**
 * Executes a flat yt-dlp search subprocess that aborts and kills the child process
 * immediately on signal cancellation or timeout, with multi-cookie failover for YouTube.
 */
async function execYtDlpSearch(target: string, isYoutube: boolean, signal?: AbortSignal): Promise<any> {
    if (signal?.aborted) {
        throw createAbortError();
    }

    const baseOpts: Record<string, any> = {
        dumpSingleJson: true,
        flatPlaylist: true,
        noWarnings: true,
        skipDownload: true,
        noCheckCertificates: true,
        jsRuntimes: 'node'
    };

    if (!isYoutube) {
        return runSubprocessWithAbort(target, baseOpts, signal);
    }

    baseOpts.extractorArgs = 'youtube:player_client=web_embedded,web';
    const slots = CookiePoolService.getOrderedActiveSlots();

    if (slots.length > 0) {
        let lastErr: any;
        for (const slot of slots) {
            if (signal?.aborted) throw createAbortError();
            try {
                const parsed = await runSubprocessWithAbort(target, { ...baseOpts, cookies: slot.filePath }, signal);
                CookiePoolService.markSlotSuccess(slot.id);
                return parsed;
            } catch (err: any) {
                if (isAbortError(err) || signal?.aborted) throw err;
                lastErr = err;
                const msg = err?.stderr || err?.message || '';
                if (isCookieAuthError(msg)) {
                    CookiePoolService.markSlotFailure(slot.id, msg);
                    continue;
                }
                throw err;
            }
        }
        throw lastErr;
    }

    if (process.env.YOUTUBE_BROWSER_COOKIES) {
        baseOpts.cookiesFromBrowser = process.env.YOUTUBE_BROWSER_COOKIES;
    }
    return runSubprocessWithAbort(target, baseOpts, signal);
}

function pickThumbnail(entry: any, preferLast: boolean): string | null {
    if (typeof entry?.thumbnail === 'string' && entry.thumbnail.startsWith('http')) {
        return entry.thumbnail;
    }
    if (Array.isArray(entry?.thumbnails) && entry.thumbnails.length > 0) {
        const idx = preferLast ? entry.thumbnails.length - 1 : 0;
        const candidate = entry.thumbnails[idx]?.url || entry.thumbnails[0]?.url;
        if (typeof candidate === 'string' && candidate.startsWith('http')) {
            return candidate;
        }
    }
    return null;
}

function normalizeEntries(info: any, platform: 'SoundCloud' | 'YouTube'): SearchCandidate[] {
    const entries = Array.isArray(info?.entries) ? info.entries.filter(Boolean) : [];
    const results: SearchCandidate[] = [];

    for (const e of entries) {
        if (platform === 'SoundCloud') {
            if (isPreviewEntry(e) || e.policy === 'SNIP' || String(e.url || '').includes('/preview/')) {
                continue;
            }
        }

        const rawUrl =
            e.webpage_url ||
            (typeof e.url === 'string' && e.url.startsWith('http') ? e.url : '') ||
            (platform === 'YouTube' && e.id ? `https://www.youtube.com/watch?v=${e.id}` : '');

        if (!rawUrl || !rawUrl.startsWith('http')) continue;

        results.push({
            id: String(e.id || rawUrl),
            title: String(e.title || 'Untitled').trim(),
            artist: String(e.uploader || e.channel || e.artist || 'Unknown').trim(),
            duration: typeof e.duration === 'number' && Number.isFinite(e.duration) ? Math.round(e.duration) : 0,
            thumbnail: pickThumbnail(e, platform === 'YouTube'),
            url: rawUrl,
            platform
        });
    }

    return results;
}

function deduplicateAndCap(items: SearchCandidate[], limit: number): SearchCandidate[] {
    const seen = new Set<string>();
    const output: SearchCandidate[] = [];
    for (const item of items) {
        if (seen.has(item.url)) continue;
        seen.add(item.url);
        output.push(item);
        if (output.length >= limit) break;
    }
    return output;
}

/**
 * Interactive music search service supporting SoundCloud, YouTube, and Auto fallback
 * with in-memory LRU caching and abortable yt-dlp execution.
 */
export class TrackSearchService {
    static async searchTracks(
        rawQuery: string,
        platform: SearchPlatform = 'auto',
        limit: number = 6,
        signal?: AbortSignal
    ): Promise<SearchResponse> {
        const query = rawQuery.trim();
        const cappedLimit = Math.min(8, Math.max(1, limit));
        if (query.length < 2) {
            return { results: [], platform, cached: false };
        }

        const cacheKey = getSearchCacheKey(platform, query, cappedLimit);
        const cached = getCachedSearch(cacheKey);
        if (cached) {
            return { results: cached, platform, cached: true };
        }

        let candidates: SearchCandidate[] = [];

        if (platform === 'soundcloud' || platform === 'auto') {
            try {
                const scInfo = await execYtDlpSearch(`scsearch8:${query}`, false, signal);
                candidates = normalizeEntries(scInfo, 'SoundCloud');
            } catch (err: any) {
                if (isAbortError(err)) throw err;
                console.warn(`[TrackSearch] SoundCloud search error for "${query}":`, err?.message?.split('\n')[0] || err);
            }
        }

        if (platform === 'youtube' || (platform === 'auto' && candidates.length < 3)) {
            if (signal?.aborted) throw createAbortError();
            try {
                const ytInfo = await execYtDlpSearch(`ytsearch6:${query}`, true, signal);
                const ytCandidates = normalizeEntries(ytInfo, 'YouTube');
                candidates = [...candidates, ...ytCandidates];
            } catch (err: any) {
                if (isAbortError(err)) throw err;
                console.warn(`[TrackSearch] YouTube search error for "${query}":`, err?.message?.split('\n')[0] || err);
            }
        }

        const finalResults = deduplicateAndCap(candidates, cappedLimit);
        storeSearchCache(cacheKey, finalResults);
        return { results: finalResults, platform, cached: false };
    }
}
