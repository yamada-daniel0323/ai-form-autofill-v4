import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import type { Profile, SubmissionLog } from "../../shared/types.js";
import type { ProfileRow, SubmissionLogRow } from "../../shared/db-types.js";
import { CacheService } from "./cache.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class DatabaseService {
    private db: Database.Database;
    public cache: CacheService;

    constructor(dbPath: string = "./data.db") {
        this.db = new Database(dbPath);
        this.initialize();
        this.cache = new CacheService(this.db);
        // デフォルトのフォームパターンを初期化
        this.cache.initializeDefaultPatterns();
    }

    /**
     * データベース初期化
     */
    private initialize(): void {
        const schemaPath = join(__dirname, "../db/schema.sql");
        const schema = readFileSync(schemaPath, "utf-8");
        this.db.exec(schema);

        // マイグレーション: job_id, job_name カラムの追加確認
        try {
            const columns = this.db.prepare("PRAGMA table_info(submission_logs)").all() as any[];
            const hasJobId = columns.some(col => col.name === 'job_id');
            const hasScreenshotPath = columns.some(col => col.name === 'screenshot_path');

            if (!hasJobId) {
                console.log("Migrating database: adding job_id and job_name columns...");
                this.db.prepare("ALTER TABLE submission_logs ADD COLUMN job_id TEXT").run();
                this.db.prepare("ALTER TABLE submission_logs ADD COLUMN job_name TEXT").run();
            }

            if (!hasScreenshotPath) {
                console.log("Migrating database: adding screenshot_path column...");
                this.db.prepare("ALTER TABLE submission_logs ADD COLUMN screenshot_path TEXT").run();
            }
        } catch (error) {
            console.error("Migration failed:", error);
        }
    }

    // ========== Profiles CRUD ==========

    /**
     * プロファイルを作成
     */
    createProfile(profile: Omit<Profile, "id" | "createdAt">): number {
        const stmt = this.db.prepare(`
      INSERT INTO profiles (company_name, contact_name, email, phone, message)
      VALUES (?, ?, ?, ?, ?)
    `);
        const result = stmt.run(
            profile.companyName,
            profile.contactName,
            profile.email,
            profile.phone,
            profile.message
        );
        return result.lastInsertRowid as number;
    }

    /**
     * 全プロファイルを取得
     */
    getAllProfiles(): Profile[] {
        const stmt = this.db.prepare("SELECT * FROM profiles ORDER BY created_at DESC");
        const rows = stmt.all() as ProfileRow[];
        return rows.map(row => ({
            id: row.id,
            companyName: row.company_name,
            contactName: row.contact_name,
            email: row.email,
            phone: row.phone,
            message: row.message,
            createdAt: row.created_at,
        }));
    }

    /**
     * IDでプロファイルを取得
     */
    getProfileById(id: number): Profile | undefined {
        const stmt = this.db.prepare("SELECT * FROM profiles WHERE id = ?");
        const row = stmt.get(id) as ProfileRow | undefined;
        if (!row) return undefined;

        return {
            id: row.id,
            companyName: row.company_name,
            contactName: row.contact_name,
            email: row.email,
            phone: row.phone,
            message: row.message,
            createdAt: row.created_at,
        };
    }

    /**
     * プロファイルを更新
     */
    updateProfile(id: number, profile: Omit<Profile, "id" | "createdAt">): void {
        const stmt = this.db.prepare(`
      UPDATE profiles
      SET company_name = ?, contact_name = ?, email = ?, phone = ?, message = ?
      WHERE id = ?
    `);
        stmt.run(
            profile.companyName,
            profile.contactName,
            profile.email,
            profile.phone,
            profile.message,
            id
        );
    }

    /**
     * プロファイルを削除
     */
    deleteProfile(id: number): void {
        const stmt = this.db.prepare("DELETE FROM profiles WHERE id = ?");
        stmt.run(id);
    }

    // ========== Submission Logs ==========

    /**
     * 送信ログを作成
     */
    createLog(log: Omit<SubmissionLog, "id" | "timestamp">): number {
        const stmt = this.db.prepare(`
      INSERT INTO submission_logs (url, company_name, status, message, job_id, job_name, screenshot_path)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
        const result = stmt.run(
            log.url,
            log.companyName || null,
            log.status,
            log.message || null,
            log.jobId || null,
            log.jobName || null,
            log.screenshotPath || null
        );
        return result.lastInsertRowid as number;
    }

    /**
     * 全送信ログを取得
     */
    getAllLogs(): SubmissionLog[] {
        const stmt = this.db.prepare("SELECT * FROM submission_logs ORDER BY timestamp DESC");
        const rows = stmt.all() as any[]; // Using any to catch new columns without updating DB types strictly yet
        return rows.map(row => ({
            id: row.id,
            url: row.url,
            companyName: row.company_name || undefined,
            status: row.status,
            message: row.message || undefined,
            jobId: row.job_id || undefined,
            jobName: row.job_name || undefined,
            screenshotPath: row.screenshot_path || undefined,
            timestamp: row.timestamp,
        }));
    }

    /**
     * URLの重複チェック
     * @param urls チェックするURLリスト
     * @returns 重複しているURLの情報
     */
    checkDuplicateUrls(urls: string[]): Array<{
        url: string;
        lastSubmitted: string;
        status: string;
        message?: string;
    }> {
        if (urls.length === 0) return [];

        // URLリストをプレースホルダーに変換
        const placeholders = urls.map(() => '?').join(',');

        const stmt = this.db.prepare(`
            SELECT url, timestamp as lastSubmitted, status, message
            FROM submission_logs
            WHERE url IN (${placeholders})
            ORDER BY timestamp DESC
        `);

        const rows = stmt.all(...urls) as any[];

        // 各URLの最新のレコードのみを返す（重複を除外）
        const seen = new Set<string>();
        const duplicates: Array<{
            url: string;
            lastSubmitted: string;
            status: string;
            message?: string;
        }> = [];

        for (const row of rows) {
            if (!seen.has(row.url)) {
                seen.add(row.url);
                duplicates.push({
                    url: row.url,
                    lastSubmitted: row.lastSubmitted,
                    status: row.status,
                    message: row.message || undefined
                });
            }
        }

        return duplicates;
    }

    /**
     * ログをクリア
     */
    clearLogs(): void {
        this.db.exec("DELETE FROM submission_logs");
    }

    /**
     * データベースを閉じる
     */
    close(): void {
        this.db.close();
    }
}
