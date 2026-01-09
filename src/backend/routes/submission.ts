import { Router } from 'express';
import multer from 'multer';
import { readFileSync } from 'fs';
import { DatabaseService } from '../services/database.js';
import { PlaywrightService } from '../services/playwright.js';
import { parseTargetCSV } from '../services/csv.js';
import { wss } from '../server.js';
import type { SubmissionResult } from '../../shared/types.js';

const router = Router();
const upload = multer({ dest: 'uploads/' });
const db = new DatabaseService();

let isRunning = false;
let shouldStop = false;

// Broadcast log to all WebSocket clients
function broadcastLog(message: string, url?: string, status?: string) {
    const logEntry = {
        type: 'log',
        timestamp: new Date().toLocaleString('ja-JP'),
        url: url || '',
        status: status || 'processing',
        message,
    };

    wss.clients.forEach((client) => {
        if (client.readyState === 1) { // OPEN
            client.send(JSON.stringify(logEntry));
        }
    });
}

// Start submission process
router.post('/start', upload.single('csv'), async (req, res) => {
    if (isRunning) {
        return res.status(400).json({ error: 'Submission already running' });
    }

    if (!req.file) {
        return res.status(400).json({ error: 'CSV file is required' });
    }

    const profileId = req.body.profileId ? parseInt(req.body.profileId) : undefined;

    try {
        isRunning = true;
        shouldStop = false;

        // Get profile
        let profile;
        if (profileId) {
            profile = db.getProfileById(profileId);
        } else {
            // Use first profile or error
            const profiles = db.getAllProfiles();
            if (profiles.length === 0) {
                throw new Error('No profile found. Please create a profile first.');
            }
            profile = profiles[0];
        }

        if (!profile) {
            throw new Error('Profile not found');
        }

        // Parse CSV
        const csvContent = readFileSync(req.file.path, 'utf-8');
        const targets = await parseTargetCSV(csvContent);

        broadcastLog(`CSV parsed: ${targets.length} targets found`);

        // Start processing in background
        res.json({
            status: 'started',
            totalTargets: targets.length,
            message: 'Submission process started'
        });

        // Process targets
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            broadcastLog('Error: GEMINI_API_KEY not set in environment variables', '', 'failed');
            isRunning = false;
            return;
        }

        const playwright = new PlaywrightService(apiKey, db.cache);
        await playwright.launchBrowser(true);

        for (let i = 0; i < targets.length; i++) {
            if (shouldStop) {
                broadcastLog('Submission stopped by user');
                break;
            }

            const target = targets[i];
            broadcastLog(`Processing ${i + 1}/${targets.length}: ${target.url}`, target.url, 'processing');

            try {
                const result = await playwright.submitForm(target.url, profile);

                // Save to database
                db.createLog({
                    url: result.url,
                    companyName: result.companyName,
                    status: result.status,
                    message: result.message,
                });

                broadcastLog(
                    result.status === 'success' ? 'Success!' : `Failed: ${result.message}`,
                    result.url,
                    result.status
                );
            } catch (error) {
                const errorMsg = error instanceof Error ? error.message : String(error);
                db.createLog({
                    url: target.url,
                    companyName: target.companyName,
                    status: 'failed',
                    message: errorMsg,
                });
                broadcastLog(`Error: ${errorMsg}`, target.url, 'failed');
            }
        }

        await playwright.closeBrowser();
        broadcastLog('Submission process completed');
        isRunning = false;

    } catch (error) {
        isRunning = false;
        const errorMsg = error instanceof Error ? error.message : String(error);
        broadcastLog(`Fatal error: ${errorMsg}`, '', 'failed');
        return res.status(500).json({ error: errorMsg });
    }
});

// Stop submission
router.post('/stop', (req, res) => {
    if (!isRunning) {
        return res.status(400).json({ error: 'No submission running' });
    }

    shouldStop = true;
    res.json({ status: 'stopping', message: 'Submission will stop after current task' });
});

// Manual fallback
router.post('/manual', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        // Get first profile
        const profiles = db.getAllProfiles();
        if (profiles.length === 0) {
            return res.status(400).json({ error: 'No profile found' });
        }
        const profile = profiles[0];

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ error: 'GEMINI_API_KEY not set' });
        }

        const playwright = new PlaywrightService(apiKey);

        // This will open browser in non-headless mode and wait for user
        await playwright.manualFallback(url, profile);

        res.json({ status: 'completed', message: 'Manual intervention completed' });
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Batch manual fallback - 失敗したURLを一括で手動対応
router.post('/manual-batch', async (req, res) => {
    const { urls } = req.body;

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
        return res.status(400).json({ error: 'URLs array is required' });
    }

    try {
        // Get first profile
        const profiles = db.getAllProfiles();
        if (profiles.length === 0) {
            return res.status(400).json({ error: 'No profile found' });
        }
        const profile = profiles[0];

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ error: 'GEMINI_API_KEY not set' });
        }

        // レスポンスを即座に返す
        res.json({
            status: 'started',
            message: `Batch manual processing started for ${urls.length} URL(s)`
        });

        // バックグラウンドで処理
        const playwright = new PlaywrightService(apiKey, db.cache);

        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            console.log(`\n=== Manual processing ${i + 1}/${urls.length}: ${url} ===`);

            try {
                const result = await playwright.manualFallback(url, profile);

                // manualFallbackの戻り値に基づいてステータスを決定
                const status = result === 'success' ? 'manual-success' : 'manual-failed';
                const message = result === 'success'
                    ? 'Manual submission successful'
                    : 'Manual submission failed';

                // ログを更新
                db.createLog({
                    url,
                    companyName: profile.companyName,
                    status,
                    message,
                });

                console.log(`✅ Manual processing completed for ${url} - Status: ${status}`);
            } catch (error) {
                console.error(`❌ Manual processing failed for ${url}:`, error);
                db.createLog({
                    url,
                    companyName: profile.companyName,
                    status: 'failed',
                    message: `Manual processing failed: ${error instanceof Error ? error.message : String(error)}`,
                });
            }

            // 次のURLへ進む前に少し待機
            if (i < urls.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }

        console.log(`\n=== Batch manual processing completed for ${urls.length} URL(s) ===`);
    } catch (error) {
        console.error('Batch manual processing error:', error);
    }
});

// Get submission status
router.get('/status', (req, res) => {
    res.json({ isRunning, shouldStop });
});

export default router;
