import Database from "better-sqlite3";
import type { FormSelector, CachedSelector, FormPattern } from "../../shared/types.js";
import type { CachedSelectorRow, FormPatternRow } from "../../shared/db-types.js";

export class CacheService {
    private db: Database.Database;

    constructor(db: Database.Database) {
        this.db = db;
    }

    // ========== Selector Cache ==========

    /**
     * ドメインからキャッシュされたセレクタを取得
     * @param domain ドメイン名（例: "example.com"）
     * @returns キャッシュされたセレクタ、存在しない場合はnull
     */
    getCachedSelectors(domain: string): FormSelector | null {
        const stmt = this.db.prepare("SELECT * FROM selector_cache WHERE domain = ?");
        const row = stmt.get(domain) as CachedSelectorRow | undefined;

        if (!row) {
            console.log(`📦 Cache miss for domain: ${domain}`);
            return null;
        }

        console.log(`✅ Cache hit for domain: ${domain} (success count: ${row.success_count})`);

        try {
            const selectors: FormSelector = JSON.parse(row.selectors);
            return selectors;
        } catch (error) {
            console.error(`Failed to parse cached selectors for ${domain}:`, error);
            return null;
        }
    }

    /**
     * 成功したセレクタをキャッシュに保存
     * @param domain ドメイン名
     * @param selectors フォームセレクタ
     */
    saveCachedSelectors(domain: string, selectors: FormSelector): void {
        const selectorsJson = JSON.stringify(selectors);

        const stmt = this.db.prepare(`
            INSERT INTO selector_cache (domain, selectors, success_count, last_success)
            VALUES (?, ?, 1, datetime('now', 'localtime'))
            ON CONFLICT(domain) DO UPDATE SET
                selectors = excluded.selectors,
                success_count = success_count + 1,
                last_success = datetime('now', 'localtime')
        `);

        stmt.run(domain, selectorsJson);
        console.log(`💾 Saved selectors to cache for domain: ${domain}`);
    }

    /**
     * キャッシュの成功カウントを更新
     * @param domain ドメイン名
     */
    updateSuccessCount(domain: string): void {
        const stmt = this.db.prepare(`
            UPDATE selector_cache
            SET success_count = success_count + 1,
                last_success = datetime('now', 'localtime')
            WHERE domain = ?
        `);

        stmt.run(domain);
        console.log(`📈 Updated success count for domain: ${domain}`);
    }

    /**
     * キャッシュをクリア
     * @param domain 指定した場合は特定ドメインのみクリア、未指定の場合は全てクリア
     */
    clearCache(domain?: string): void {
        if (domain) {
            const stmt = this.db.prepare("DELETE FROM selector_cache WHERE domain = ?");
            stmt.run(domain);
            console.log(`🗑️  Cleared cache for domain: ${domain}`);
        } else {
            this.db.exec("DELETE FROM selector_cache");
            console.log(`🗑️  Cleared all selector cache`);
        }
    }

    /**
     * 全てのキャッシュエントリを取得
     * @returns キャッシュエントリの配列
     */
    getAllCachedSelectors(): CachedSelector[] {
        const stmt = this.db.prepare("SELECT * FROM selector_cache ORDER BY success_count DESC");
        const rows = stmt.all() as CachedSelectorRow[];

        return rows.map(row => ({
            id: row.id,
            domain: row.domain,
            selectors: JSON.parse(row.selectors),
            successCount: row.success_count,
            lastSuccess: row.last_success,
            createdAt: row.created_at,
        }));
    }

    // ========== Form Patterns ==========

    /**
     * URLに一致するフォームパターンを取得
     * @param url 対象URL
     * @returns マッチしたフォームパターンのセレクタ、存在しない場合はnull
     */
    getFormPattern(url: string): { name: string; selectors: FormSelector } | null {
        const stmt = this.db.prepare("SELECT * FROM form_patterns ORDER BY priority DESC");
        const patterns = stmt.all() as FormPatternRow[];

        for (const pattern of patterns) {
            try {
                const regex = new RegExp(pattern.pattern, 'i');
                if (regex.test(url)) {
                    console.log(`🎯 Pattern match found: ${pattern.name} for URL: ${url}`);
                    return {
                        name: pattern.name,
                        selectors: JSON.parse(pattern.selectors),
                    };
                }
            } catch (error) {
                console.error(`Invalid regex pattern for ${pattern.name}:`, error);
            }
        }

        console.log(`📋 No pattern match for URL: ${url}`);
        return null;
    }

    /**
     * フォームパターンを追加
     * @param pattern フォームパターン
     */
    addFormPattern(pattern: Omit<FormPattern, "id" | "createdAt">): number {
        const selectorsJson = JSON.stringify(pattern.selectors);

        const stmt = this.db.prepare(`
            INSERT INTO form_patterns (name, pattern, selectors, priority)
            VALUES (?, ?, ?, ?)
        `);

        const result = stmt.run(pattern.name, pattern.pattern, selectorsJson, pattern.priority);
        console.log(`➕ Added form pattern: ${pattern.name}`);

        return result.lastInsertRowid as number;
    }

    /**
     * 全てのフォームパターンを取得
     * @returns フォームパターンの配列
     */
    getAllFormPatterns(): FormPattern[] {
        const stmt = this.db.prepare("SELECT * FROM form_patterns ORDER BY priority DESC");
        const rows = stmt.all() as FormPatternRow[];

        return rows.map(row => ({
            id: row.id,
            name: row.name,
            pattern: row.pattern,
            selectors: JSON.parse(row.selectors),
            priority: row.priority,
            createdAt: row.created_at,
        }));
    }

    /**
     * フォームパターンを削除
     * @param id パターンID
     */
    deleteFormPattern(id: number): void {
        const stmt = this.db.prepare("DELETE FROM form_patterns WHERE id = ?");
        stmt.run(id);
        console.log(`🗑️  Deleted form pattern ID: ${id}`);
    }

    /**
     * デフォルトのフォームパターンを初期化
     * 一般的なフォームサービスのプリセットを追加
     */
    initializeDefaultPatterns(): void {
        const defaultPatterns: Omit<FormPattern, "id" | "createdAt">[] = [
            {
                name: "contact-form-7",
                pattern: ".*wp-content.*contact-form-7.*",
                selectors: {
                    name: 'input[name*="your-name"]',
                    company: 'input[name*="your-company"]',
                    email: 'input[name*="your-email"]',
                    phone: 'input[name*="your-tel"]',
                    message: 'textarea[name*="your-message"]',
                    consent: 'input[type="checkbox"][name*="acceptance"]',
                    submitButton: 'input[type="submit"], button[type="submit"]',
                },
                priority: 10,
            },
            {
                name: "google-forms",
                pattern: ".*docs\\.google\\.com/forms.*",
                selectors: {
                    name: 'input[type="text"][aria-label*="名前"], input[type="text"][aria-label*="Name"]',
                    company: 'input[type="text"][aria-label*="会社"], input[type="text"][aria-label*="Company"]',
                    email: 'input[type="email"], input[type="text"][aria-label*="メール"], input[type="text"][aria-label*="Email"]',
                    phone: 'input[type="tel"], input[type="text"][aria-label*="電話"], input[type="text"][aria-label*="Phone"]',
                    message: 'textarea[aria-label*="メッセージ"], textarea[aria-label*="Message"], textarea[aria-label*="お問い合わせ"]',
                    submitButton: 'div[role="button"]:has-text("送信"), div[role="button"]:has-text("Submit")',
                },
                priority: 9,
            },
            {
                name: "formrun",
                pattern: ".*form\\.run.*",
                selectors: {
                    name: 'input[name="name"], input[data-formrun-name="name"]',
                    company: 'input[name="company"], input[data-formrun-name="company"]',
                    email: 'input[name="email"], input[data-formrun-name="email"]',
                    phone: 'input[name="tel"], input[data-formrun-name="tel"]',
                    message: 'textarea[name="message"], textarea[data-formrun-name="message"]',
                    consent: 'input[type="checkbox"][name*="agree"]',
                    submitButton: 'button[type="submit"], input[type="submit"]',
                },
                priority: 8,
            },
        ];

        for (const pattern of defaultPatterns) {
            try {
                // 既に存在する場合はスキップ
                const existing = this.db.prepare("SELECT id FROM form_patterns WHERE name = ?").get(pattern.name);
                if (!existing) {
                    this.addFormPattern(pattern);
                }
            } catch (error) {
                console.error(`Failed to add default pattern ${pattern.name}:`, error);
            }
        }

        console.log(`✅ Default form patterns initialized`);
    }
}
