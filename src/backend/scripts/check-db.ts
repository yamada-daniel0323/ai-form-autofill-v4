
import Database from 'better-sqlite3';
import { join } from 'path';

const dbPath = join(process.cwd(), 'data.db');
const db = new Database(dbPath);

try {
    const logs = db.prepare('SELECT id, status, screenshot_path, timestamp FROM submission_logs ORDER BY timestamp DESC LIMIT 5').all();
    console.log('--- Recent Logs ---');
    console.log(JSON.stringify(logs, null, 2));
} catch (error) {
    console.error('Error querying DB:', error);
}
