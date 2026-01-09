import { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, AlertCircle, ExternalLink, Download, Trash2, Search, Filter } from 'lucide-react';
import { resultsApi, submissionApi } from '../services/api';
import type { SubmissionLog } from '../../shared/types';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../components/ui/Table";
import { format } from 'date-fns';

export default function Results() {
    const [results, setResults] = useState<SubmissionLog[]>([]);
    const [filter, setFilter] = useState<'all' | 'success' | 'failed'>('all');
    const [searchTerm, setSearchTerm] = useState('');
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
        // Auto-refresh every 5 seconds
        const interval = setInterval(loadResults, 5000);
        return () => clearInterval(interval);
    }, []);

    const filteredResults = results.filter(r => {
        const matchesFilter = filter === 'all' || r.status === filter || (filter === 'failed' && r.status === 'manual-failed') || (filter === 'success' && r.status === 'manual-success');
        const matchesSearch =
            r.url.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (r.companyName && r.companyName.toLowerCase().includes(searchTerm.toLowerCase())) ||
            r.message.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'success':
                return <Badge variant="success" className="gap-1"><CheckCircle2 size={12} /> 成功 (自動)</Badge>;
            case 'manual-success':
                return <Badge variant="success" className="gap-1"><CheckCircle2 size={12} /> 成功 (手動)</Badge>;
            case 'failed':
                return <Badge variant="destructive" className="gap-1"><XCircle size={12} /> 失敗</Badge>;
            case 'manual-failed':
                return <Badge variant="destructive" className="gap-1"><XCircle size={12} /> 失敗 (手動)</Badge>;
            case 'manual':
                return <Badge variant="warning" className="gap-1"><AlertCircle size={12} /> 手動対応待ち</Badge>;
            default:
                return <Badge variant="secondary">{status}</Badge>;
        }
    };

    const handleManualRetry = async (url: string) => {
        try {
            await submissionApi.manual(url);
        } catch (error) {
            // ブラウザは開くため、エラーログのみ記録
            console.error('Manual mode API error:', error);
        }
    };

    const handleExport = () => {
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
        link.download = `results_${format(new Date(), 'yyyyMMdd_HHmmss')}.csv`;
        link.click();
    };

    const handleClear = async () => {
        if (!confirm('すべての結果を削除しますか?')) return;

        try {
            await resultsApi.clear();
            setResults([]);
        } catch (error) {
            alert('削除に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 px-4 sm:px-6 lg:px-8">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-2">
                <div className="space-y-1.5">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">送信結果一覧</h2>
                    <p className="text-sm text-slate-600">
                        自動送信の履歴と結果を確認・エクスポートできます。
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline" onClick={handleExport} className="gap-2 shadow-sm">
                        <Download size={16} />
                        <span className="hidden sm:inline">CSVエクスポート</span>
                        <span className="sm:hidden">CSV</span>
                    </Button>
                    <Button variant="danger" onClick={handleClear} className="gap-2 shadow-sm">
                        <Trash2 size={16} />
                        <span className="hidden sm:inline">履歴削除</span>
                        <span className="sm:hidden">削除</span>
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">総件数</p>
                            <p className="text-2xl font-bold text-slate-900 mt-1">{results.length}</p>
                        </div>
                        <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                            <Filter size={20} className="text-slate-600" />
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-emerald-600 uppercase tracking-wide">成功</p>
                            <p className="text-2xl font-bold text-emerald-700 mt-1">
                                {results.filter(r => r.status === 'success' || r.status === 'manual-success').length}
                            </p>
                        </div>
                        <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                            <CheckCircle2 size={20} className="text-emerald-600" />
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-xl p-4 border border-red-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-red-600 uppercase tracking-wide">失敗</p>
                            <p className="text-2xl font-bold text-red-700 mt-1">
                                {results.filter(r => r.status === 'failed' || r.status === 'manual-failed').length}
                            </p>
                        </div>
                        <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                            <XCircle size={20} className="text-red-600" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Table Card */}
            <Card className="shadow-md">
                <CardHeader className="bg-gradient-to-r from-slate-50 to-white border-b border-slate-200 py-5">
                    <div className="flex flex-col md:flex-row justify-between gap-4">
                        <div className="flex items-center gap-3 overflow-x-auto pb-2 md:pb-0">
                            <span className="text-sm font-semibold text-slate-700 flex items-center gap-2 whitespace-nowrap">
                                <Filter size={16} className="text-slate-500" /> フィルター
                            </span>
                            <div className="flex gap-2">
                                <Button
                                    variant={filter === 'all' ? 'primary' : 'ghost'}
                                    size="sm"
                                    onClick={() => setFilter('all')}
                                    className="rounded-full h-8 px-4 text-xs font-medium"
                                >
                                    すべて
                                </Button>
                                <Button
                                    variant={filter === 'success' ? 'primary' : 'ghost'}
                                    size="sm"
                                    onClick={() => setFilter('success')}
                                    className={filter === 'success' ? "bg-emerald-500 hover:bg-emerald-600 rounded-full h-8 px-4 text-xs font-medium" : "text-slate-600 hover:bg-slate-100 rounded-full h-8 px-4 text-xs font-medium"}
                                >
                                    成功のみ
                                </Button>
                                <Button
                                    variant={filter === 'failed' ? 'primary' : 'ghost'}
                                    size="sm"
                                    onClick={() => setFilter('failed')}
                                    className={filter === 'failed' ? "bg-red-500 hover:bg-red-600 rounded-full h-8 px-4 text-xs font-medium" : "text-slate-600 hover:bg-slate-100 rounded-full h-8 px-4 text-xs font-medium"}
                                >
                                    失敗のみ
                                </Button>
                            </div>
                        </div>
                        <div className="relative w-full md:w-72">
                            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                placeholder="URL, 企業名で検索..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10 h-9 bg-white border-slate-300 focus:border-[var(--color-primary)] focus:ring-[var(--color-primary)]"
                            />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50">
                                <TableHead className="w-[160px] font-semibold text-slate-700">ステータス</TableHead>
                                <TableHead className="max-w-[280px] font-semibold text-slate-700">URL</TableHead>
                                <TableHead className="font-semibold text-slate-700">企業名</TableHead>
                                <TableHead className="max-w-[200px] font-semibold text-slate-700">メッセージ</TableHead>
                                <TableHead className="w-[140px] font-semibold text-slate-700">日時</TableHead>
                                <TableHead className="text-right font-semibold text-slate-700">アクション</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                                        <div className="flex items-center justify-center gap-2">
                                            <div className="w-5 h-5 border-2 border-slate-300 border-t-[var(--color-primary)] rounded-full animate-spin"></div>
                                            読み込み中...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : filteredResults.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-64 text-center">
                                        <div className="flex flex-col items-center justify-center space-y-3 text-slate-400">
                                            <Search size={40} className="opacity-30" />
                                            <p className="text-base font-medium">結果が見つかりませんでした</p>
                                            <p className="text-sm text-slate-500">検索条件を変更してお試しください</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredResults.map((result) => (
                                    <TableRow key={result.id} className="hover:bg-slate-50/50 transition-colors">
                                        <TableCell className="py-4">
                                            {getStatusBadge(result.status)}
                                        </TableCell>
                                        <TableCell className="py-4">
                                            <a
                                                href={result.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="group flex items-center gap-2 text-slate-700 hover:text-[var(--color-primary)] transition-colors max-w-[280px]"
                                            >
                                                <span className="truncate font-medium text-sm">{result.url}</span>
                                                <ExternalLink size={14} className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 text-[var(--color-primary)]" />
                                            </a>
                                        </TableCell>
                                        <TableCell className="text-slate-700 font-medium py-4">
                                            {result.companyName || <span className="text-slate-400">-</span>}
                                        </TableCell>
                                        <TableCell className="py-4">
                                            <div className="truncate max-w-[200px] text-slate-600 text-sm" title={result.message}>
                                                {result.message}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-slate-600 text-xs font-mono py-4">
                                            {format(new Date(result.timestamp), 'yyyy/MM/dd HH:mm')}
                                        </TableCell>
                                        <TableCell className="text-right py-4">
                                            {(result.status === 'failed' || result.status === 'manual-failed') && (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => handleManualRetry(result.url)}
                                                    className="h-8 text-xs hover:bg-orange-50 hover:text-orange-700 hover:border-orange-300 transition-colors"
                                                >
                                                    手動対応
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
