import type { Profile, SubmissionLog } from '../../shared/types';

const API_BASE = 'http://localhost:3001/api';

// Profile API
export const profileApi = {
    getAll: async (): Promise<Profile[]> => {
        const res = await fetch(`${API_BASE}/profiles`);
        if (!res.ok) throw new Error('Failed to fetch profiles');
        return res.json();
    },

    getById: async (id: number): Promise<Profile> => {
        const res = await fetch(`${API_BASE}/profiles/${id}`);
        if (!res.ok) throw new Error('Failed to fetch profile');
        return res.json();
    },

    create: async (profile: Omit<Profile, 'id' | 'createdAt'>): Promise<Profile> => {
        const res = await fetch(`${API_BASE}/profiles`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profile),
        });
        if (!res.ok) throw new Error('Failed to create profile');
        return res.json();
    },

    update: async (id: number, profile: Omit<Profile, 'id' | 'createdAt'>): Promise<Profile> => {
        const res = await fetch(`${API_BASE}/profiles/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profile),
        });
        if (!res.ok) throw new Error('Failed to update profile');
        return res.json();
    },

    delete: async (id: number): Promise<void> => {
        const res = await fetch(`${API_BASE}/profiles/${id}`, {
            method: 'DELETE',
        });
        if (!res.ok) throw new Error('Failed to delete profile');
    },
};

// Submission API
export const submissionApi = {
    start: async (csvFile: File, filterMode: 'none' | 'success-only' | 'all' = 'none', profileId?: number): Promise<{ status: string; totalTargets: number; duplicates?: any }> => {
        const formData = new FormData();
        formData.append('csv', csvFile);
        formData.append('filterMode', filterMode);
        if (profileId) {
            formData.append('profileId', profileId.toString());
        }

        const res = await fetch(`${API_BASE}/submit/start`, {
            method: 'POST',
            body: formData,
        });
        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.error || 'Failed to start submission');
        }
        return res.json();
    },

    stop: async (): Promise<void> => {
        const res = await fetch(`${API_BASE}/submit/stop`, {
            method: 'POST',
        });
        if (!res.ok) throw new Error('Failed to stop submission');
    },

    manual: async (url: string): Promise<void> => {
        const res = await fetch(`${API_BASE}/submit/manual`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
        });
        if (!res.ok) throw new Error('Failed to start manual mode');
    },

    manualBatch: async (urls: string[]): Promise<{ status: string; message: string }> => {
        const res = await fetch(`${API_BASE}/submit/manual-batch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ urls }),
        });
        if (!res.ok) throw new Error('Failed to start batch manual processing');
        return res.json();
    },

    getStatus: async (): Promise<{ isRunning: boolean; shouldStop: boolean }> => {
        const res = await fetch(`${API_BASE}/submit/status`);
        if (!res.ok) throw new Error('Failed to get status');
        return res.json();
    },
};

// Results API
export const resultsApi = {
    getAll: async (): Promise<SubmissionLog[]> => {
        const res = await fetch(`${API_BASE}/results`);
        if (!res.ok) throw new Error('Failed to fetch results');
        return res.json();
    },

    clear: async (): Promise<void> => {
        const res = await fetch(`${API_BASE}/results`, {
            method: 'DELETE',
        });
        if (!res.ok) throw new Error('Failed to clear results');
    },
};

// WebSocket for real-time logs
export class LogsWebSocket {
    private ws: WebSocket | null = null;
    private onMessageCallback: ((data: any) => void) | null = null;

    connect(onMessage: (data: any) => void) {
        this.onMessageCallback = onMessage;
        this.ws = new WebSocket('ws://localhost:3001/api/logs/stream');

        this.ws.onopen = () => {
            console.log('WebSocket connected');
        };

        this.ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (this.onMessageCallback) {
                    this.onMessageCallback(data);
                }
            } catch (error) {
                console.error('Failed to parse WebSocket message:', error);
            }
        };

        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };

        this.ws.onclose = () => {
            console.log('WebSocket disconnected');
        };
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }
}
