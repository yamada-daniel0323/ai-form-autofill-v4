export enum ErrorCode {
    // Profile errors
    PROFILE_NOT_FOUND = 'PROFILE_NOT_FOUND',
    PROFILE_CREATION_FAILED = 'PROFILE_CREATION_FAILED',

    // Form analysis errors
    FORM_ANALYSIS_FAILED = 'FORM_ANALYSIS_FAILED',
    SELECTOR_NOT_FOUND = 'SELECTOR_NOT_FOUND',

    // Submission errors
    SUBMISSION_TIMEOUT = 'SUBMISSION_TIMEOUT',
    SUBMISSION_FAILED = 'SUBMISSION_FAILED',
    FORM_VALIDATION_ERROR = 'FORM_VALIDATION_ERROR',

    // Browser errors
    BROWSER_LAUNCH_FAILED = 'BROWSER_LAUNCH_FAILED',
    PAGE_LOAD_FAILED = 'PAGE_LOAD_FAILED',

    // API errors
    GEMINI_API_ERROR = 'GEMINI_API_ERROR',
    RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',

    // File errors
    CSV_PARSE_ERROR = 'CSV_PARSE_ERROR',
    FILE_NOT_FOUND = 'FILE_NOT_FOUND',

    // Configuration errors
    MISSING_API_KEY = 'MISSING_API_KEY',
    INVALID_CONFIGURATION = 'INVALID_CONFIGURATION',
}

export class AppError extends Error {
    constructor(
        public code: ErrorCode,
        message: string,
        public details?: any
    ) {
        super(message);
        this.name = 'AppError';

        // Maintains proper stack trace for where our error was thrown (only available on V8)
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, AppError);
        }
    }

    toJSON() {
        return {
            name: this.name,
            code: this.code,
            message: this.message,
            details: this.details,
        };
    }
}
