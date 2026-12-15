import { chromium, type Browser, type Page } from "playwright";
import type { FormSelector, Profile, SubmissionResult } from "../../shared/types.js";
import { GeminiService } from "./gemini.js";
import type { CacheService } from "./cache.js";
import { mkdirSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class PlaywrightService {
    private browser: Browser | null = null;
    private geminiService: GeminiService;
    private cache?: CacheService;
    private screenshotsDir: string;

    constructor(geminiApiKey: string, cache?: CacheService) {
        this.geminiService = new GeminiService(geminiApiKey);
        this.cache = cache;
        // スクリーンショット保存ディレクトリ（プロジェクトルート/screenshots）
        this.screenshotsDir = join(__dirname, "../../../screenshots");
        try {
            mkdirSync(this.screenshotsDir, { recursive: true });
        } catch (e) {
            console.warn("Could not create screenshots directory:", e);
        }
    }

    /**
     * エラー時のスクリーンショットを撮影して保存
     */
    private async captureErrorScreenshot(page: Page, url: string): Promise<string | undefined> {
        try {
            const timestamp = new Date().getTime();
            const urlHash = Buffer.from(url).toString('base64').substring(0, 10).replace(/[/+=]/g, '');
            const filename = `error-${urlHash}-${timestamp}.png`;
            const filepath = join(this.screenshotsDir, filename);

            await page.screenshot({ path: filepath, fullPage: true });
            console.log(`Screenshot saved: ${filename}`);
            return `/screenshots/${filename}`; // Web accessible path
        } catch (error) {
            console.error("Failed to capture screenshot:", error);
            return undefined;
        }
    }

    /**
     * ブラウザを起動
     */
    async launchBrowser(headless = true): Promise<void> {
        this.browser = await chromium.launch({ headless });
    }

    /**
     * ブラウザを閉じる
     */
    async closeBrowser(): Promise<void> {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
        }
    }

    /**
     * 指定URLにアクセスしてフォームを自動送信
     * @param url 対象URL
     * @param profile 送信するプロファイル情報
     * @returns 送信結果
     */
    async submitForm(url: string, profile: Profile): Promise<SubmissionResult> {
        if (!this.browser) {
            throw new Error("Browser not launched. Call launchBrowser() first.");
        }

        const page = await this.browser.newPage();

        try {
            console.log(`Navigating to: ${url}`);
            await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });

            // ページのHTMLを取得
            const html = await page.content();

            // Geminiでフォーム解析
            console.log("Analyzing form with Gemini...");
            const selectors = await this.geminiService.analyzeForm(html);

            // レート制限対策
            await this.geminiService.waitForRateLimit();

            // フォームに入力
            console.log("Filling form...");
            const failedFields = await this.fillForm(page, selectors, profile);
            if (failedFields.length > 0) {
                console.warn(`[WARN] Failed to fill fields: ${failedFields.join(', ')}`);
            }

            // 送信ボタンをクリック
            console.log("Submitting form...");
            const currentUrl = page.url();

            await page.click(selectors.submitButton);

            // 送信後の処理を待機（ページ遷移またはメッセージ表示）
            try {
                // URLの変化を待つ（最大10秒）または特定の要素の出現を待つ
                await Promise.race([
                    page.waitForURL((newUrl) => newUrl.toString() !== currentUrl, { timeout: 10000 }),
                    page.waitForSelector('text=/送信.*完了|thank you|success|ありがとう|受け付けました/i', { timeout: 10000 }),
                    page.waitForTimeout(5000) // 最低5秒待機
                ]);

                // --- 確認画面の対応 ---
                console.log("Checking for confirmation page...");
                const contentAfterSubmit = await page.content();
                const confirmationAnalysis = await this.geminiService.analyzeConfirmationPage(contentAfterSubmit);

                if (confirmationAnalysis.isConfirmationPage && confirmationAnalysis.submitButtonSelector) {
                    console.log("Confirmation page detected. Clicking confirm button...", confirmationAnalysis.submitButtonSelector);
                    await this.geminiService.waitForRateLimit();

                    try {
                        const confirmBtn = page.locator(confirmationAnalysis.submitButtonSelector).first();
                        if (await confirmBtn.isVisible()) {
                            await confirmBtn.click();
                            // 本当の完了を待つ
                            await Promise.race([
                                page.waitForURL((newUrl) => newUrl.toString() !== page.url(), { timeout: 10000 }),
                                page.waitForSelector('text=/送信.*完了|thank you|success|ありがとう|受け付けました/i', { timeout: 10000 }),
                                page.waitForTimeout(5000)
                            ]);
                        }
                    } catch (e) {
                        console.warn("Failed to click confirmation button:", e);
                    }
                }
                // ---------------------

                // --- 1. 成功判定を優先 (Success checks first) ---

                // 成功メッセージの検出（キーワード強化）
                const successSelectors = [
                    'text=/送信.*完了|送信.*ました|thank you|success|ありがとう|受け付けました|お問い合わせ.*完了/i',
                    '.success, .alert-success',
                    'div:has-text("送信完了")',
                    'h1:has-text("送信完了")',
                    'h2:has-text("送信完了")'
                ];

                let hasSuccess = false;
                for (const selector of successSelectors) {
                    const successElement = await page.locator(selector).first();
                    if (await successElement.isVisible().catch(() => false)) {
                        console.log(`[INFO] Success element found: ${selector}`);
                        hasSuccess = true;
                        break;
                    }
                }

                const finalUrl = page.url();
                const urlChanged = finalUrl !== currentUrl;
                const isStillConfirmation = confirmationAnalysis.isConfirmationPage && !urlChanged;

                // 成功判定: 成功メッセージがある、またはURLが変わった(かつ確認画面維持ではない)
                if ((urlChanged || hasSuccess) && !isStillConfirmation) {
                    return {
                        url,
                        companyName: profile.companyName,
                        status: "success",
                        message: "Form submitted successfully",
                        timestamp: new Date().toISOString(),
                    };
                }

                // --- 2. エラー判定 (Error checks second) ---
                const errorSelectors = [
                    'text=/エラー|error|失敗|failed|invalid|必須|入力内容に不備/i',
                    '.error, .alert-error, .alert-danger',
                    '[role="alert"]'
                ];

                let hasError = false;
                let errorMessage = '';

                for (const selector of errorSelectors) {
                    const errorElement = await page.locator(selector).first();
                    if (await errorElement.isVisible().catch(() => false)) {
                        // "送信完了"のような成功メッセージがエラーとして誤検知されないようにチェック
                        const text = (await errorElement.textContent().catch(() => '') || '').trim();
                        // 空文字や成功メッセージを除外
                        if (text.length > 0 && !text.match(/送信.*完了|ありがとう|success|お問い合わせ.*完了/i)) {
                            console.log(`[INFO] Error element found: ${selector}, text: "${text}"`);
                            hasError = true;
                            errorMessage = text;
                            break;
                        }
                    }
                }

                if (hasError) {
                    const msg = errorMessage.substring(0, 100) || "Unknown validation error";
                    const screenshotPath = await this.captureErrorScreenshot(page, url);
                    return {
                        url,
                        companyName: profile.companyName,
                        status: "failed",
                        message: `Form submission failed: Site validation error (${msg})`,
                        screenshotPath,
                        timestamp: new Date().toISOString(),
                    };
                }

                // --- 3. 判定不能 (Indeterminate) ---
                // 完了判定
                let failReason = "Could not verify form submission success";

                if (isStillConfirmation) {
                    failReason = "Stuck on confirmation page (Auto-click failed)";
                } else if (failedFields.length > 0) {
                    failReason = `Potential cause: Missing fields (${failedFields.join(', ')})`;
                }

                const screenshotPath = await this.captureErrorScreenshot(page, url);
                return {
                    url,
                    companyName: profile.companyName,
                    status: "failed",
                    message: failReason,
                    screenshotPath,
                    timestamp: new Date().toISOString(),
                };
            } catch (timeoutError) {
                // タイムアウト
                let failReason = "Form submission timeout - could not verify success";
                if (failedFields.length > 0) {
                    failReason += ` (Potential missing fields: ${failedFields.join(', ')})`;
                }

                const screenshotPath = await this.captureErrorScreenshot(page, url);
                return {
                    url,
                    companyName: profile.companyName,
                    status: "failed",
                    message: failReason,
                    screenshotPath,
                    timestamp: new Date().toISOString(),
                };
            }
        } catch (error) {
            console.error(`Error submitting form for ${url}:`, error);

            return {
                url,
                companyName: profile.companyName,
                status: "failed",
                message: error instanceof Error ? error.message : String(error),
                timestamp: new Date().toISOString(),
            };
        } finally {
            await page.close();
        }
    }

    /**
     * 指定されたフィールドに値を入力（フォールバック付き）
     */
    private async fillField(page: Page, primarySelector: string | undefined, value: string, fieldType: 'name' | 'company' | 'email' | 'phone' | 'message'): Promise<boolean> {
        // 1. Primary Selector
        if (primarySelector) {
            try {
                const locator = page.locator(primarySelector).first();
                if (await locator.isVisible({ timeout: 2000 })) {
                    await locator.fill(value);
                    console.log(`[INFO] Filled ${fieldType} using primary selector: ${primarySelector}`);
                    return true;
                }
            } catch {
                // Ignore and proceed to fallbacks
            }
        }

        // 2. Fallbacks
        const fallbacks: Record<string, string[]> = {
            name: ['[name="name"]', '[name*="name"]', 'input[placeholder*="名前"]', 'input[placeholder*="氏名"]'],
            company: ['[name="company"]', '[name*="company"]', 'input[placeholder*="会社"]', 'input[placeholder*="法人"]'],
            email: ['[name="email"]', 'input[type="email"]', 'input[placeholder*="メール"]'],
            phone: ['[name="tel"]', '[name="phone"]', 'input[type="tel"]', 'input[placeholder*="電話"]'],
            message: ['[name="message"]', '[name="body"]', '[name="content"]', 'textarea', 'input[placeholder*="内容"]'],
        };

        const candidates = fallbacks[fieldType] || [];
        for (const selector of candidates) {
            try {
                const locator = page.locator(selector).first();
                if (await locator.isVisible({ timeout: 1000 })) {
                    await locator.fill(value);
                    console.log(`[INFO] Filled ${fieldType} using fallback: ${selector}`);
                    return true;
                }
            } catch {
                continue;
            }
        }

        console.warn(`[WARN] Failed to fill ${fieldType}. Tried primary check and fallbacks.`);
        return false;
    }

    /**
     * フォームに値を入力
     */
    /**
     * フォームに値を入力
     * @returns 失敗したフィールドのリスト
     */
    private async fillForm(
        page: Page,
        selectors: FormSelector,
        profile: Profile
    ): Promise<string[]> {
        const failedFields: string[] = [];

        // Name
        if (!await this.fillField(page, selectors.name, profile.contactName, 'name')) {
            failedFields.push('name');
        }

        // Company
        if (!await this.fillField(page, selectors.company, profile.companyName, 'company')) {
            failedFields.push('company');
        }

        // Email
        if (!await this.fillField(page, selectors.email, profile.email, 'email')) {
            failedFields.push('email');
        }

        // Phone
        if (!await this.fillField(page, selectors.phone, profile.phone, 'phone')) {
            failedFields.push('phone');
        }

        // Message
        if (!await this.fillField(page, selectors.message, profile.message, 'message')) {
            failedFields.push('message');
        }

        // Consent (Checkbox needs special handling)
        if (selectors.consent) {
            try {
                const locator = page.locator(selectors.consent).first();
                if (await locator.isVisible({ timeout: 2000 })) {
                    await locator.check();
                } else {
                    // Fallback for consent
                    const fallbackConsent = page.locator('input[type="checkbox"][name*="agree"], input[type="checkbox"][name*="consent"]').first();
                    if (await fallbackConsent.isVisible({ timeout: 1000 })) {
                        await fallbackConsent.check();
                    } else {
                        // checkbox is often not critical or hard to detect correctly, strictly speaking
                        // but let's log it.
                        console.warn('[WARN] Could not find consent checkbox to check');
                    }
                }
            } catch (e) {
                console.log(`[WARN] Failed to check consent: ${e}`);
            }
        }

        return failedFields;
    }

    /**
     * 手動対応(フォールバック)モード
     * フォームを入力済みの状態でブラウザを開いたまま待機
     */
    async manualFallback(url: string, profile: Profile): Promise<'success' | 'failed'> {
        const { config } = await import('../config/index.js');
        const { Logger } = await import('../utils/logger.js');

        Logger.info('Starting manual intervention mode', url);

        // ヘッドレスモードを無効にして起動
        const browser = await chromium.launch({
            headless: false,
            args: config.playwright.manualMode.fullscreen ? ['--start-fullscreen'] : []
        });
        const context = await browser.newContext({ viewport: null });
        const page = await context.newPage();

        let manualResult: 'success' | 'failed' | null = null;
        await page.exposeFunction('submitManualResult', async (status: string) => {
            manualResult = status as 'success' | 'failed';
            try {
                await page.close();
            } catch (e) {
                // Ignore if already closed
            }
        });

        try {
            Logger.processing('Loading page for manual intervention', url);
            await page.goto(url, {
                waitUntil: "networkidle",
                timeout: config.playwright.navigationTimeout
            });

            const html = await page.content();

            Logger.info('Analyzing form structure', url);
            const selectors = await this.geminiService.analyzeForm(html);

            Logger.info('Filling form with profile data', url);
            await this.fillForm(page, selectors, profile);

            // オーバーレイを表示
            if (config.playwright.manualMode.showOverlay) {
                await page.evaluate(() => {
                    const overlay = document.createElement('div');
                    overlay.id = 'manual-mode-overlay';
                    overlay.innerHTML = `
                        <div style="position: fixed; top: 20px; right: 20px; 
                                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                                    color: white; padding: 24px; border-radius: 12px; 
                                    z-index: 999999; box-shadow: 0 10px 25px rgba(0,0,0,0.3);
                                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                                    max-width: 350px;">
                            <h3 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 600;">
                                ✅ 手動対応モード
                            </h3>
                            <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 1.5;">
                                フォームに自動入力しました。
                            </p>
                            <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 1.5;">
                                内容を確認して送信してください。
                            </p>
                            <p style="margin: 0; font-size: 14px; font-weight: 600;">
                                送信後、下のボタンをクリックしてください。
                            </p>
                            <div style="margin-top: 16px; display: flex; gap: 8px;">
                                <button onclick="window.submitManualResult('success')" 
                                        style="flex: 1; padding: 10px; background: #10b981; color: white; 
                                               border: none; border-radius: 6px; cursor: pointer; 
                                               font-weight: 600; font-size: 14px;">
                                    ✅ 送信成功
                                </button>
                                <button onclick="window.submitManualResult('failed')" 
                                        style="flex: 1; padding: 10px; background: #ef4444; color: white; 
                                               border: none; border-radius: 6px; cursor: pointer; 
                                               font-weight: 600; font-size: 14px;">
                                    ❌ 送信失敗
                                </button>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(overlay);
                });
            }

            Logger.info('Manual intervention ready. Waiting for user action...', url);

            // ユーザーの操作を待つ(ブラウザを閉じるまで待機)
            const timeout = config.playwright.manualMode.timeout;
            try {
                await page.waitForEvent("close", {
                    timeout: timeout > 0 ? timeout : undefined
                });
            } catch (timeoutError) {
                Logger.warn('Manual intervention timeout', url);
                await browser.close();
                return 'failed';
            }

            // 結果判定
            if (manualResult === 'success') {
                Logger.success('Manual intervention completed successfully', url);
                return 'success';
            } else if (manualResult === 'failed') {
                Logger.warn('User reported manual intervention as failed', url);
                return 'failed';
            }

            // ボタンを押さずにブラウザを閉じた場合は成功と見なす
            Logger.success('Manual intervention completed (browser closed)', url);
            return 'success';
        } catch (error) {
            Logger.error('Manual intervention failed', error, url);

            if (error instanceof Error && error.message.includes('Target closed')) {
                // ブラウザが予期せず閉じられた
                return 'failed';
            }

            return 'failed';
        } finally {
            await browser.close().catch(() => { });
        }
    }
}
