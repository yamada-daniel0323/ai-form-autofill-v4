interface PlaywrightConfig {
    headless: boolean;
    navigationTimeout: number;
    submitTimeout: number;
    waitAfterSubmit: number;
    manualMode: {
        fullscreen: boolean;
        timeout: number;
        showOverlay: boolean;
    };
}

interface GeminiConfig {
    model: string;
    maxHtmlLength: number;
    rateLimitDelay: number;
}

interface ServerConfig {
    port: number;
    corsOrigin: string;
}

interface Config {
    playwright: PlaywrightConfig;
    gemini: GeminiConfig;
    server: ServerConfig;
}

function parseBoolean(value: string | undefined, defaultValue: boolean): boolean {
    if (!value) return defaultValue;
    return value.toLowerCase() === 'true';
}

function parseInt(value: string | undefined, defaultValue: number): number {
    if (!value) return defaultValue;
    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? defaultValue : parsed;
}

export const config: Config = {
    playwright: {
        headless: parseBoolean(process.env.PLAYWRIGHT_HEADLESS, true),
        navigationTimeout: parseInt(process.env.NAV_TIMEOUT, 30000),
        submitTimeout: parseInt(process.env.SUBMIT_TIMEOUT, 10000),
        waitAfterSubmit: parseInt(process.env.WAIT_AFTER_SUBMIT, 5000),
        manualMode: {
            fullscreen: parseBoolean(process.env.MANUAL_FULLSCREEN, false),
            timeout: parseInt(process.env.MANUAL_TIMEOUT, 0),
            showOverlay: parseBoolean(process.env.MANUAL_SHOW_OVERLAY, true),
        },
    },
    gemini: {
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        maxHtmlLength: parseInt(process.env.MAX_HTML_LENGTH, 100000),
        rateLimitDelay: parseInt(process.env.RATE_LIMIT_DELAY, 4000),
    },
    server: {
        port: parseInt(process.env.PORT, 3001),
        corsOrigin: process.env.CORS_ORIGIN || '*',
    },
};
