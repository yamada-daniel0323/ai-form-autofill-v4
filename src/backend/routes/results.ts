import { Router } from 'express';
import { DatabaseService } from '../services/database.js';

const router = Router();
const db = new DatabaseService();

// Get all results
router.get('/', (req, res) => {
    try {
        const results = db.getAllLogs();
        res.json(results);
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Clear all results
router.delete('/', (req, res) => {
    try {
        db.clearLogs();
        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

export default router;
