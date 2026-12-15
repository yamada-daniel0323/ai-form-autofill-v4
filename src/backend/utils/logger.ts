import { WebSocketServer } from 'ws';

type LogLevel = 'info' | 'warn' | 'error' | 'success';

interface LogEntry {
    type: 'log';
    level: LogLevel;
    timestamp: string;
    url?: string;
    status?: string;
    message: string;
}

export class Logger {
    private static wss?: WebSocketServer;

    static setWebSocketServer(wss: WebSocketServer) {
        Logger.wss = wss;
    }

    private static broadcast(entry: LogEntry) {
        if (!Logger.wss) return;

        Logger.wss.clients.forEach((client) => {
            if (client.readyState === 1) { // WebSocket.OPEN
                try {
                    client.send(JSON.stringify(entry));
                } catch (error) {
                    console.error('[Logger] Failed to send WebSocket message:', error);
                }
            }
        });
    }

    static info(message: string, url?: string, status?: string) {
        console.log(`[INFO] ${message}`);
        Logger.broadcast({
            type: 'log',
            level: 'info',
            timestamp: new Date().toLocaleString('ja-JP'),
            url,
            status: status || 'info',
            message,
        });
    }

    static warn(message: string, url?: string) {
        console.warn(`[WARN] ${message}`);
        Logger.broadcast({
            type: 'log',
            level: 'warn',
            timestamp: new Date().toLocaleString('ja-JP'),
            url,
            status: 'warning',
            message,
        });
    }

    static error(message: string, error?: Error | unknown, url?: string) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error(`[ERROR] ${message}`, errorMsg);
        Logger.broadcast({
            type: 'log',
            level: 'error',
            timestamp: new Date().toLocaleString('ja-JP'),
            url,
            status: 'error',
            message: `${message}: ${errorMsg}`,
        });
    }

    static success(message: string, url?: string) {
        console.log(`[SUCCESS] ${message}`);
        Logger.broadcast({
            type: 'log',
            level: 'success',
            timestamp: new Date().toLocaleString('ja-JP'),
            url,
            status: 'success',
            message,
        });
    }

    static processing(message: string, url: string) {
        console.log(`[PROCESSING] ${message}`);
        Logger.broadcast({
            type: 'log',
            level: 'info',
            timestamp: new Date().toLocaleString('ja-JP'),
            url,
            status: 'processing',
            message,
        });
    }
}
