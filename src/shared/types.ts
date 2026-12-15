// Shared type definitions

export interface Profile {
    id?: number;
    companyName: string;
    contactName: string;
    email: string;
    phone: string;
    message: string;
    createdAt?: string;
}

export interface TargetSite {
    url: string;
    companyName?: string;
}

export interface FormSelector {
    name?: string;
    company?: string;
    email?: string;
    phone?: string;
    message?: string;
    consent?: string;
    submitButton: string;
}

export interface SubmissionResult {
    url: string;
    companyName?: string;
    status: 'success' | 'failed' | 'manual';
    message: string;
    timestamp: string;
    screenshotPath?: string;
}

export interface SubmissionLog {
    id?: number;
    url: string;
    companyName?: string;
    status: string;
    message?: string;
    jobId?: string;
    jobName?: string;
    timestamp: string;
    screenshotPath?: string;
}

export interface CachedSelector {
    id?: number;
    domain: string;
    selectors: FormSelector;
    successCount: number;
    lastSuccess: string;
    createdAt?: string;
}

export interface FormPattern {
    id?: number;
    name: string;
    pattern: string; // 正規表現パターン
    selectors: FormSelector;
    priority: number;
    createdAt?: string;
}
