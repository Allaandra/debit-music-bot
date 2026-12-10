import { Router } from 'express';
import multer from 'multer';
import { CookiePoolService, canManageCookies, isCookiesUiEnabled } from '../../services/CookiePoolService';

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 }
});

export default function cookiesRoutes() {
    const router = Router();

    // Admin + feature-flag guard for all cookie pool endpoints
    router.use((req, res, next) => {
        if (!isCookiesUiEnabled()) {
            return res.status(403).json({ error: 'Cookies UI management is disabled on this server' });
        }
        const userId = (req as any).user?.id;
        if (!canManageCookies(userId)) {
            return res.status(403).json({ error: 'Admin permissions required' });
        }
        next();
    });

    router.get('/', (_req, res) => {
        try {
            res.json(CookiePoolService.getPoolSummary());
        } catch (err: any) {
            res.status(500).json({ error: err?.message || 'Failed to read cookie pool' });
        }
    });

    router.post('/', upload.single('file'), (req, res) => {
        try {
            const fileContent = req.file ? req.file.buffer.toString('utf8') : '';
            const textContent = typeof req.body?.content === 'string' ? req.body.content : '';
            const content = fileContent || textContent;
            const rawLabel = typeof req.body?.label === 'string' ? req.body.label : '';
            const defaultLabel = req.file?.originalname ? req.file.originalname.replace(/\.txt$/i, '') : '';

            const slot = CookiePoolService.addSlot({
                label: rawLabel || defaultLabel,
                content
            });
            res.status(201).json({ slot, summary: CookiePoolService.getPoolSummary() });
        } catch (err: any) {
            res.status(400).json({ error: err?.message || 'Invalid cookies payload' });
        }
    });

    router.patch('/:id', (req, res) => {
        try {
            const { enabled, label, priority, clearCooldown } = req.body || {};
            const slot = CookiePoolService.updateSlot(req.params.id, { enabled, label, priority, clearCooldown });
            res.json({ slot, summary: CookiePoolService.getPoolSummary() });
        } catch (err: any) {
            res.status(404).json({ error: err?.message || 'Cookie slot not found' });
        }
    });

    router.post('/:id/test', async (req, res) => {
        try {
            const result = await CookiePoolService.testSlot(req.params.id);
            res.json({ ...result, summary: CookiePoolService.getPoolSummary() });
        } catch (err: any) {
            res.status(404).json({ error: err?.message || 'Cookie slot not found' });
        }
    });

    router.delete('/:id', (req, res) => {
        try {
            CookiePoolService.deleteSlot(req.params.id);
            res.json({ success: true, summary: CookiePoolService.getPoolSummary() });
        } catch (err: any) {
            res.status(404).json({ error: err?.message || 'Cookie slot not found' });
        }
    });

    return router;
}
