import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import type { Profile, SubmissionLog } from "../../shared/types.js";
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
        const rows = stmt.all() as any[];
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
        const row = stmt.get(id) as any;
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
      INSERT INTO submission_logs (url, company_name, status, message)
      VALUES (?, ?, ?, ?)
    `);
        const result = stmt.run(log.url, log.companyName || null, log.status, log.message || null);
        return result.lastInsertRowid as number;
    }

    /**
     * 全送信ログを取得
     */
    getAllLogs(): SubmissionLog[] {
        const stmt = this.db.prepare("SELECT * FROM submission_logs ORDER BY timestamp DESC");
        const rows = stmt.all() as any[];
        return rows.map(row => ({
            id: row.id,
            url: row.url,
            companyName: row.company_name,
            status: row.status,
            message: row.message,
            timestamp: row.timestamp,
        }));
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
