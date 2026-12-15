import { Router } from 'express';
import { DatabaseService } from '../services/database.js';

const router = Router();
const db = new DatabaseService();

// Get all profiles
router.get('/', (req, res) => {
    try {
        const profiles = db.getAllProfiles();
        res.json(profiles);
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Get profile by ID
router.get('/:id', (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const profile = db.getProfileById(id);

        if (!profile) {
            return res.status(404).json({ error: 'Profile not found' });
        }

        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Create profile
router.post('/', (req, res) => {
    try {
        const { companyName, contactName, email, phone, message } = req.body;

        if (!companyName || !contactName || !email || !phone || !message) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        const id = db.createProfile({ companyName, contactName, email, phone, message });
        const profile = db.getProfileById(id);

        res.status(201).json(profile);
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Update profile
router.put('/:id', (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { companyName, contactName, email, phone, message } = req.body;

        if (!companyName || !contactName || !email || !phone || !message) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        db.updateProfile(id, { companyName, contactName, email, phone, message });
        const profile = db.getProfileById(id);

        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Delete profile
router.delete('/:id', (req, res) => {
    try {
        const id = parseInt(req.params.id);
        db.deleteProfile(id);
        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

export default router;
