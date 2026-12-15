import { parse } from "csv-parse/sync";
import type { TargetSite } from "../../shared/types.js";

/**
 * CSVファイルを解析してターゲットサイトのリストを返す
 * @param csvContent CSVファイルの内容
 * @returns ターゲットサイトのリスト
 */
export async function parseTargetCSV(csvContent: string): Promise<TargetSite[]> {
    try {
        const records = parse(csvContent, {
            columns: true,
            skip_empty_lines: true,
            trim: true,
        }) as Record<string, string>[];

        const targets: TargetSite[] = [];

        for (const record of records) {
            // 必須カラム: "ターゲットURL" or "url" or "URL"
            const url = record["ターゲットURL"] || record["url"] || record["URL"] || record["target_url"];

            if (!url) {
                console.warn("Skipping row without URL:", record);
                continue;
            }

            // 任意カラム: "企業名" or "company" or "companyName"
            const companyName = record["企業名"] || record["company"] || record["companyName"] || record["company_name"];

            targets.push({
                url: url.trim(),
                companyName: companyName ? companyName.trim() : undefined,
            });
        }

        return targets;
    } catch (error) {
        console.error("CSV parsing error:", error);
        throw new Error(`Failed to parse CSV: ${error instanceof Error ? error.message : String(error)}`);
    }
}
