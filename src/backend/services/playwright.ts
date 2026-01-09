import { chromium, type Browser, type Page } from "playwright";
import type { FormSelector, Profile, SubmissionResult } from "../../shared/types.js";
import { GeminiService } from "./gemini.js";

export class PlaywrightService {
    private browser: Browser | null = null;
    private geminiService: GeminiService;

    constructor(geminiApiKey: string) {
        this.geminiService = new GeminiService(geminiApiKey);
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
            await this.fillForm(page, selectors, profile);

            // 送信ボタンをクリック
            console.log("Submitting form...");
            await page.click(selectors.submitButton);

            // 送信後の画面遷移を待つ
            await page.waitForTimeout(3000);

            return {
                url,
                companyName: profile.companyName,
                status: "success",
                message: "Form submitted successfully",
                timestamp: new Date().toISOString(),
            };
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
     * フォームに値を入力
     */
    private async fillForm(
        page: Page,
        selectors: FormSelector,
        profile: Profile
    ): Promise<void> {
        // 名前
        if (selectors.name) {
            await page.fill(selectors.name, profile.contactName);
        }

        // 会社名
        if (selectors.company) {
            await page.fill(selectors.company, profile.companyName);
        }

        // メールアドレス
        if (selectors.email) {
            await page.fill(selectors.email, profile.email);
        }

        // 電話番号
        if (selectors.phone) {
            await page.fill(selectors.phone, profile.phone);
        }

        // お問い合わせ内容
        if (selectors.message) {
            await page.fill(selectors.message, profile.message);
        }

        // 同意チェックボックス
        if (selectors.consent) {
            await page.check(selectors.consent);
        }
    }

    /**
     * 手動対応（プレイフォール）モード
     * フォームを入力済みの状態でブラウザを開いたまま待機
     */
    async manualFallback(url: string, profile: Profile): Promise<void> {
        // ヘッドレスモードを無効にして全画面で起動
        const browser = await chromium.launch({
            headless: false,
            args: ['--start-fullscreen']
        });
        const page = await browser.newPage();

        try {
            await page.goto(url, { waitUntil: "networkidle" });
            const html = await page.content();

            const selectors = await this.geminiService.analyzeForm(html);
            await this.fillForm(page, selectors, profile);

            console.log("Manual intervention required. Browser left open for user.");
            console.log("Please complete the submission manually.");

            // ユーザーの操作を待つ（ブラウザを閉じるまで待機）
            await page.waitForEvent("close", { timeout: 0 });
        } catch (error) {
            console.error("Manual fallback error:", error);
        } finally {
            await browser.close();
        }
    }
}
