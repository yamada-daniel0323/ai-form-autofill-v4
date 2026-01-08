import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import profileRoutes from './routes/profiles.js';
import submissionRoutes from './routes/submission.js';
import resultsRoutes from './routes/results.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/profiles', profileRoutes);
app.use('/api/submit', submissionRoutes);
app.use('/api/results', resultsRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Create HTTP server
const server = createServer(app);

// WebSocket for real-time logs
const wss = new WebSocketServer({ server, path: '/api/logs/stream' });

wss.on('connection', (ws) => {
    console.log('Client connected to WebSocket');
    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket connection established' }));

    ws.on('close', () => {
        console.log('Client disconnected from WebSocket');
    });
});

// Export WebSocket server for use in routes
export { wss };

// Start server
server.listen(PORT, () => {
    console.log(`API Server running on http://localhost:${PORT}`);
    console.log(`WebSocket available at ws://localhost:${PORT}/api/logs/stream`);
});
