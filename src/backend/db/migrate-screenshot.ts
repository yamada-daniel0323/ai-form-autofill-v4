import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, '../../data.db');
const db = new Database(dbPath);

try {
    // Check if column exists
    const tableInfo = db.prepare("PRAGMA table_info(submission_logs)").all();
    const hasScreenshotPath = tableInfo.some((col: any) => col.name === 'screenshot_path');

    if (!hasScreenshotPath) {
        console.log('Adding screenshot_path column...');
        db.prepare('ALTER TABLE submission_logs ADD COLUMN screenshot_path TEXT').run();
        console.log('✅ screenshot_path column added successfully');
    } else {
        console.log('screenshot_path column already exists');
    }
} catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
} finally {
    db.close();
}
