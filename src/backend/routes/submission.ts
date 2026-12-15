import { Router } from 'express';
import multer from 'multer';
import { readFileSync, unlinkSync } from 'fs';
import { DatabaseService } from '../services/database.js';
import { PlaywrightService } from '../services/playwright.js';
import { parseTargetCSV } from '../services/csv.js';
import { Logger } from '../utils/logger.js';

const router = Router();
const upload = multer({ dest: 'uploads/' });
const db = new DatabaseService();

let isRunning = false;
let shouldStop = false;

// Start submission process
router.post('/start', upload.single('csv'), async (req, res) => {
    if (isRunning) {
        return res.status(400).json({ error: 'Submission already running' });
    }

    if (!req.file) {
        return res.status(400).json({ error: 'CSV file is required' });
    }

    const profileId = req.body.profileId ? parseInt(req.body.profileId) : undefined;
    const csvFilePath = req.file.path;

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
        const csvContent = readFileSync(csvFilePath, 'utf-8');
        const targets = await parseTargetCSV(csvContent);

        Logger.info(`CSV parsed: ${targets.length} targets found`);

        // Check for duplicates
        const allUrls = targets.map(t => t.url);
        const duplicateInfo = db.checkDuplicateUrls(allUrls);

        // Categorize duplicates by success/failure
        const successStatuses = ['success', 'manual-success'];
        const duplicatesSuccess = duplicateInfo.filter(d => successStatuses.includes(d.status));
        const duplicatesFailed = duplicateInfo.filter(d => !successStatuses.includes(d.status));

        // Filter targets based on filterMode
        const filterMode = req.body.filterMode || 'none'; // 'none', 'success-only', 'all'
        let filteredTargets = targets;

        if (filterMode === 'success-only') {
            const successUrls = new Set(duplicatesSuccess.map(d => d.url));
            filteredTargets = targets.filter(t => !successUrls.has(t.url));
        } else if (filterMode === 'all') {
            const duplicateUrls = new Set(duplicateInfo.map(d => d.url));
            filteredTargets = targets.filter(t => !duplicateUrls.has(t.url));
        }

        Logger.info(`Filtered: ${filteredTargets.length}/${targets.length} targets (mode: ${filterMode})`);

        // Generate Job ID
        const timestamp = new Date();
        const jobId = timestamp.getTime().toString();
        // Multer upgrade or client setting might cause filename purely distinct, but often comes as latin1 for unicode.
        // Attempt to fix mojibake by treating as binary string (latin1) and decoding as utf-8
        const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
        const jobName = originalName + ' - ' + timestamp.toLocaleString('ja-JP');

        // Start processing in background
        res.json({
            status: 'started',
            totalTargets: filteredTargets.length,
            originalTargets: targets.length,
            duplicates: {
                success: duplicatesSuccess,
                failed: duplicatesFailed
            },
            totalDuplicates: duplicateInfo.length,
            message: 'Submission process started',
            jobId: jobId
        });

        // Process targets
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            Logger.error('GEMINI_API_KEY not set in environment variables');
            isRunning = false;
            // CSVファイルを削除
            try { unlinkSync(csvFilePath); } catch (e) { Logger.error('Failed to delete CSV file', e); }
            return;
        }

        const playwright = new PlaywrightService(apiKey, db.cache);

        try {
            await playwright.launchBrowser(true);

            for (let i = 0; i < filteredTargets.length; i++) {
                if (shouldStop) {
                    Logger.warn('Submission stopped by user');
                    break;
                }

                const target = filteredTargets[i];
                Logger.processing(`Processing ${i + 1}/${filteredTargets.length}: ${target.url}`, target.url);

                try {
                    const result = await playwright.submitForm(target.url, profile);

                    // Save to database
                    db.createLog({
                        url: result.url,
                        companyName: result.companyName,
                        status: result.status,
                        message: result.message,
                        jobId,
                        jobName,
                        screenshotPath: result.screenshotPath
                    });

                    if (result.status === 'success') {
                        Logger.success('Form submitted successfully', result.url);
                    } else {
                        Logger.error(`Form submission failed: ${result.message}`, undefined, result.url);
                    }
                } catch (error) {
                    const errorMsg = error instanceof Error ? error.message : String(error);
                    db.createLog({
                        url: target.url,
                        companyName: target.companyName,
                        status: 'failed',
                        message: errorMsg,
                        jobId,
                        jobName
                    });
                    Logger.error(`Form submission error: ${errorMsg}`, undefined, target.url);
                }
            }
        } finally {
            // ブラウザを確実にクローズ
            await playwright.closeBrowser();
            Logger.info('Submission process completed');
            isRunning = false;

            // CSVファイルを削除
            try {
                unlinkSync(csvFilePath);
                console.log(`Deleted CSV file: ${csvFilePath}`);
            } catch (e) {
                console.error('Failed to delete CSV file:', e);
            }
        }

    } catch (error) {
        isRunning = false;
        const errorMsg = error instanceof Error ? error.message : String(error);
        Logger.error('Fatal error in submission process', error);

        // エラー時もCSVファイルを削除
        try {
            unlinkSync(csvFilePath);
        } catch (e) {
            console.error('Failed to delete CSV file:', e);
        }

        return res.status(500).json({ error: errorMsg });
    }
});

// Stop submission
router.post('/stop', (_req, res) => {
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
            Logger.warn('No profile found for manual intervention');
            return res.status(400).json({ error: 'No profile found' });
        }
        const profile = profiles[0];

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            Logger.error('GEMINI_API_KEY not set for manual intervention');
            return res.status(500).json({ error: 'GEMINI_API_KEY not set' });
        }

        Logger.info(`Starting manual intervention for ${url}`);
        const playwright = new PlaywrightService(apiKey);

        // This will open browser in non-headless mode and wait for user
        const result = await playwright.manualFallback(url, profile);

        // Save result to database
        db.createLog({
            url,
            companyName: profile.companyName,
            status: result === 'success' ? 'manual-success' : 'manual-failed',
            message: result === 'success'
                ? 'Manual intervention completed successfully'
                : 'Manual intervention failed',
        });

        if (result === 'success') {
            Logger.success(`Manual intervention completed for ${url}`, url);
        } else {
            Logger.warn(`Manual intervention failed for ${url}`, url);
        }

        res.json({
            status: result,
            message: 'Manual intervention completed'
        });
    } catch (error) {
        Logger.error('Manual intervention error', error);
        res.status(500).json({
            error: error instanceof Error ? error.message : 'Unknown error'
        });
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

        Logger.info(`Starting batch manual processing for ${urls.length} URLs`);

        // レスポンスを即座に返す
        res.json({
            status: 'started',
            message: `Batch manual processing started for ${urls.length} URL(s)`
        });

        // バックグラウンドで処理
        const playwright = new PlaywrightService(apiKey);

        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            Logger.processing(`Manual processing ${i + 1}/${urls.length}: ${url}`, url);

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

                if (result === 'success') {
                    Logger.success(`Manual processing completed for ${url}`, url);
                } else {
                    Logger.warn(`Manual processing failed for ${url}`, url);
                }
            } catch (error) {
                Logger.error(`Manual processing error for ${url}`, error, url);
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

        Logger.success(`Batch manual processing completed for ${urls.length} URLs`);
    } catch (error) {
        Logger.error('Batch manual processing error', error);
    }
});

// Get submission status
router.get('/status', (req, res) => {
    res.json({ isRunning, shouldStop });
});

export default router;
