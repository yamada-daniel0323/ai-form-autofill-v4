import { useState, useEffect } from 'react';
import { CheckCircle, XCircle, AlertCircle, ExternalLink } from 'lucide-react';
import { resultsApi, submissionApi } from '../services/api';
import type { SubmissionLog } from '../../shared/types';

export default function Results() {
    const [results, setResults] = useState<SubmissionLog[]>([]);
    const [filter, setFilter] = useState<'all' | 'success' | 'failed'>('all');
    const [loading, setLoading] = useState(true);

    const loadResults = async () => {
        try {
            const data = await resultsApi.getAll();
            setResults(data);
        } catch (error) {
            console.error('Failed to load results:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadResults();

        // Auto-refresh every 3 seconds
        const interval = setInterval(loadResults, 3000);
        return () => clearInterval(interval);
    }, []);

    const filteredResults = results.filter(r =>
        filter === 'all' || r.status === filter
    );

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'success':
                return <CheckCircle className="text-green-500" size={20} />;
            case 'failed':
                return <XCircle className="text-red-500" size={20} />;
            case 'manual':
                return <AlertCircle className="text-orange-500" size={20} />;
            default:
                return null;
        }
    };

    const getStatusText = (status: string) => {
        switch (status) {
            case 'success':
                return <span className="text-green-600 font-semibold">成功</span>;
            case 'failed':
                return <span className="text-red-600 font-semibold">失敗</span>;
            case 'manual':
                return <span className="text-orange-600 font-semibold">手動対応必要</span>;
            default:
                return status;
        }
    };

    const handleManualRetry = async (url: string) => {
        try {
            await submissionApi.manual(url);
            alert('手動対応モードで開きました');
        } catch (error) {
            alert('手動対応モードの起動に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
        }
    };

    const handleExport = () => {
        // Export as CSV
        const csv = ['URL,企業名,ステータス,メッセージ,日時']
            .concat(
                results.map(r =>
                    `"${r.url}","${r.companyName || ''}","${r.status}","${r.message}","${r.timestamp}"`
                )
            )
            .join('\n');

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `results_${Date.now()}.csv`;
        link.click();
    };

    const handleClear = async () => {
        if (!confirm('すべての結果を削除しますか?')) return;

        try {
            await resultsApi.clear();
            setResults([]);
            alert('結果を削除しました');
        } catch (error) {
            alert('削除に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
        }
    };

    if (loading) {
        return (
            <div className="max-w-6xl mx-auto">
                <p className="text-center text-gray-500">読み込み中...</p>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-3xl font-bold text-gray-800">送信結果</h2>
                <div className="flex gap-2">
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 text-white rounded-md hover:bg-blue-700 transition"
                        style={{ backgroundColor: 'var(--color-primary)' }}
                    >
                        CSVエクスポート
                    </button>
                    <button
                        onClick={handleClear}
                        className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition"
                    >
                        結果をクリア
                    </button>
                </div>
            </div>

            {/* Filter */}
            <div className="bg-white rounded-lg shadow-md p-4 mb-6">
                <div className="flex gap-2">
                    <button
                        onClick={() => setFilter('all')}
                        className={`px-4 py-2 rounded-md transition ${filter === 'all' ? 'text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        style={filter === 'all' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                    >
                        すべて ({results.length})
                    </button>
                    <button
                        onClick={() => setFilter('success')}
                        className={`px-4 py-2 rounded-md transition ${filter === 'success' ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                    >
                        成功 ({results.filter(r => r.status === 'success').length})
                    </button>
                    <button
                        onClick={() => setFilter('failed')}
                        className={`px-4 py-2 rounded-md transition ${filter === 'failed' ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                    >
                        失敗 ({results.filter(r => r.status === 'failed').length})
                    </button>
                </div>
            </div>

            {/* Results Table */}
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
                <table className="w-full">
                    <thead className="bg-gray-50 border-b">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ステータス</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">URL</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">企業名</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">メッセージ</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">日時</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">アクション</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {filteredResults.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                                    結果がありません
                                </td>
                            </tr>
                        ) : (
                            filteredResults.map((result) => (
                                <tr key={result.id} className="hover:bg-gray-50 transition">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            {getStatusIcon(result.status)}
                                            {getStatusText(result.status)}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <a
                                            href={result.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="hover:underline flex items-center gap-1"
                                            style={{ color: 'var(--color-primary)' }}
                                        >
                                            {result.url.length > 40 ? result.url.substring(0, 40) + '...' : result.url}
                                            <ExternalLink size={14} />
                                        </a>
                                    </td>
                                    <td className="px-4 py-3 text-gray-700">{result.companyName || '-'}</td>
                                    <td className="px-4 py-3 text-sm text-gray-600">{result.message}</td>
                                    <td className="px-4 py-3 text-sm text-gray-500">{result.timestamp}</td>
                                    <td className="px-4 py-3">
                                        {result.status === 'failed' && (
                                            <button
                                                onClick={() => handleManualRetry(result.url)}
                                                className="text-sm px-3 py-1 bg-orange-100 text-orange-700 rounded hover:bg-orange-200 transition"
                                            >
                                                手動対応
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
