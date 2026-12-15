import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import profileRoutes from './routes/profiles.js';
import submissionRoutes from './routes/submission.js';
import resultsRoutes from './routes/results.js';
import { Logger } from './utils/logger.js';
import { config } from './config/index.js';

const app = express();
const PORT = config.server.port;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve screenshot files
app.use('/screenshots', express.static('screenshots'));

// Routes
app.use('/api/profiles', profileRoutes);
app.use('/api/submit', submissionRoutes);
app.use('/api/results', resultsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Create HTTP server
const server = createServer(app);

// WebSocket for real-time logs
const wss = new WebSocketServer({ server, path: '/api/logs/stream' });

// Set WebSocket server for Logger
Logger.setWebSocketServer(wss);

wss.on('connection', (ws) => {
    Logger.info('Client connected to WebSocket');
    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket connection established' }));

    ws.on('error', (error) => {
        Logger.error('WebSocket error', error);
    });

    ws.on('close', (code, reason) => {
        Logger.info(`Client disconnected from WebSocket (code: ${code}, reason: ${reason.toString()})`);
    });
});

// Export WebSocket server for use in routes
export { wss };

// Start server
server.listen(PORT, () => {
    Logger.info(`API Server running on http://localhost:${PORT}`);
    Logger.info(`WebSocket available at ws://localhost:${PORT}/api/logs/stream`);
});
