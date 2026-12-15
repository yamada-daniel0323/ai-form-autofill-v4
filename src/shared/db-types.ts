// Database row type definitions
export interface ProfileRow {
    id: number;
    company_name: string;
    contact_name: string;
    email: string;
    phone: string;
    message: string;
    created_at: string;
}

export interface SubmissionLogRow {
    id: number;
    url: string;
    company_name: string | null;
    status: string;
    message: string | null;
    timestamp: string;
}

export interface CachedSelectorRow {
    id: number;
    domain: string;
    selectors: string; // JSON string
    success_count: number;
    last_success: string;
    created_at: string;
}

export interface FormPatternRow {
    id: number;
    name: string;
    pattern: string;
    selectors: string; // JSON string
    priority: number;
    created_at: string;
}
