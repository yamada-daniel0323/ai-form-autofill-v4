import { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, XCircle, AlertCircle, ExternalLink, Download, Trash2, Search, Filter, ArrowLeft, Clock, FileText, ChevronRight, Image as ImageIcon, X } from 'lucide-react';
import { resultsApi, submissionApi } from '../services/api';
import type { SubmissionLog } from '../../shared/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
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
import { cn } from '../utils/cn';

export default function Results() {
    const [results, setResults] = useState<SubmissionLog[]>([]);
    const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

    // Detail View Filters
    const [filter, setFilter] = useState<'all' | 'success' | 'failed'>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);

    // Screenshot modal
    const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);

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

    // Group results by Job
    const jobs = useMemo(() => {
        const groups: Record<string, SubmissionLog[]> = {};
        results.forEach(r => {
            const id = r.jobId || 'unknown';
            if (!groups[id]) groups[id] = [];
            groups[id].push(r);
        });

        return Object.entries(groups).map(([id, items]) => {
            const success = items.filter(r => r.status.includes('success')).length;
            const failed = items.filter(r => r.status.includes('failed')).length;
            // distinct by timestamp desc
            const sortedItems = [...items].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

            let jobName = items[0].jobName;
            if (!jobName) {
                if (id === 'unknown') jobName = '過去の実行データ (ジョブ情報なし)';
                else jobName = '名称未設定ジョブ';
            }

            return {
                id,
                name: jobName,
                count: items.length,
                success,
                failed,
                timestamp: sortedItems[0]?.timestamp || new Date().toISOString(),
                items: sortedItems
            };
        }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [results]);

    const handleManualRetry = async (url: string) => {
        try {
            await submissionApi.manual(url);
        } catch (error) {
            console.error('Manual mode API error:', error);
        }
    };

    const handleExport = (items: SubmissionLog[] = results) => {
        const csv = ['URL,企業名,ステータス,メッセージ,日時,ジョブ名']
            .concat(
                items.map(r =>
                    `"${r.url}","${r.companyName || ''}","${r.status}","${r.message || ''}","${r.timestamp}","${r.jobName || ''}"`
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
        if (!confirm('すべての履歴を削除しますか?')) return;

        try {
            await resultsApi.clear();
            setResults([]);
            setSelectedJobId(null);
        } catch (error) {
            alert('削除に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
        }
    };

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

    // --- Detail View Logic ---
    const currentJob = jobs.find(j => j.id === selectedJobId);
    const detailItems = currentJob ? currentJob.items : [];

    const filteredDetailItems = detailItems.filter(r => {
        const matchesFilter = filter === 'all' || r.status === filter || (filter === 'failed' && r.status === 'manual-failed') || (filter === 'success' && r.status === 'manual-success');
        const matchesSearch =
            r.url.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (r.companyName && r.companyName.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (r.message && r.message.toLowerCase().includes(searchTerm.toLowerCase()));
        return matchesFilter && matchesSearch;
    });

    if (selectedJobId && currentJob) {
        // ========== DETAIL VIEW ==========
        return (
            <div className="max-w-7xl mx-auto space-y-6 px-4 sm:px-6 lg:px-8 pb-12 pt-6">
                {/* Screenshot Modal */}
                {selectedScreenshot && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                        onClick={() => setSelectedScreenshot(null)}
                    >
                        <div className="relative max-w-6xl max-h-[90vh] overflow-auto bg-white rounded-lg shadow-2xl">
                            <button
                                onClick={() => setSelectedScreenshot(null)}
                                className="sticky top-4 right-4 float-right z-10 p-2 bg-white rounded-full shadow-lg hover:bg-gray-100 transition-colors"
                                aria-label="Close"
                            >
                                <X size={20} />
                            </button>
                            <img
                                src={selectedScreenshot}
                                alt="Error screenshot"
                                className="w-full h-auto"
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-4">
                    <Button variant="ghost" onClick={() => setSelectedJobId(null)} className="h-10 px-2 text-slate-500 hover:text-slate-900">
                        <ArrowLeft size={20} />
                    </Button>
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <FileText size={20} className="text-slate-400" />
                            {currentJob.name}
                        </h2>
                        <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
                            <span className="flex items-center gap-1"><Clock size={12} /> {format(new Date(currentJob.timestamp), 'yyyy/MM/dd HH:mm')}</span>
                            <span className="font-mono">ID: {currentJob.id}</span>
                        </div>
                    </div>
                    <div className="ml-auto flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleExport(detailItems)}>
                            <Download size={14} className="mr-2" /> CSV出力
                        </Button>
                    </div>
                </div>

                {/* Main Table Card (Detail) */}
                <Card className="shadow-lg border-slate-200 overflow-hidden rounded-xl">
                    <CardHeader className="bg-white border-b border-slate-200 py-5 px-6">
                        <div className="flex flex-col lg:flex-row justify-between gap-4">
                            <div className="flex flex-col sm:flex-row gap-4 flex-1">
                                <div className="relative flex-1 max-w-md shadow-sm">
                                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                                    <Input
                                        placeholder="URL, 企業名, メッセージで検索..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="pl-10 h-10 bg-slate-50 border-slate-200 focus:bg-white focus:border-[var(--color-primary)] focus:ring-[var(--color-primary)] transition-all"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
                                <div className="flex bg-slate-100 p-1 rounded-lg">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setFilter('all')}
                                        className={cn(
                                            "rounded-md h-8 px-4 text-xs font-semibold transition-all",
                                            filter === 'all'
                                                ? "bg-white text-slate-900 shadow-sm"
                                                : "text-slate-500 hover:text-slate-900 hover:bg-slate-200/50"
                                        )}
                                    >
                                        すべて ({detailItems.length})
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setFilter('success')}
                                        className={cn(
                                            "rounded-md h-8 px-4 text-xs font-semibold transition-all",
                                            filter === 'success'
                                                ? "bg-emerald-500 text-white shadow-sm hover:bg-emerald-600"
                                                : "text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                                        )}
                                    >
                                        成功のみ ({currentJob.success})
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setFilter('failed')}
                                        className={cn(
                                            "rounded-md h-8 px-4 text-xs font-semibold transition-all",
                                            filter === 'failed'
                                                ? "bg-red-500 text-white shadow-sm hover:bg-red-600"
                                                : "text-slate-500 hover:text-red-600 hover:bg-red-50"
                                        )}
                                    >
                                        失敗のみ ({currentJob.failed})
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-slate-50 border-b border-slate-200">
                                        <TableHead className="w-[120px] font-bold text-slate-600 uppercase text-xs tracking-wider py-4 pl-6">ステータス</TableHead>
                                        <TableHead className="w-[280px] font-bold text-slate-600 uppercase text-xs tracking-wider py-4">ターゲット</TableHead>
                                        <TableHead className="w-[350px] font-bold text-slate-600 uppercase text-xs tracking-wider py-4">メッセージ</TableHead>
                                        <TableHead className="w-[160px] font-bold text-slate-600 uppercase text-xs tracking-wider py-4">日時</TableHead>
                                        <TableHead className="w-[100px] text-right font-bold text-slate-600 uppercase text-xs tracking-wider py-4 pr-6">アクション</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredDetailItems.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-64 text-center">
                                                <div className="flex flex-col items-center justify-center space-y-4 text-slate-400 py-12">
                                                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center border border-slate-100">
                                                        <Search size={32} className="opacity-40" />
                                                    </div>
                                                    <p className="text-lg font-semibold text-slate-600">結果が見つかりませんでした</p>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredDetailItems.map((result) => (
                                            <TableRow key={result.id} className="hover:bg-slate-50/80 transition-colors group border-b border-slate-100 last:border-0">
                                                <TableCell className="py-4 align-top pl-6">
                                                    {getStatusBadge(result.status)}
                                                </TableCell>
                                                <TableCell className="py-4 align-top">
                                                    <div className="flex flex-col gap-1">
                                                        {result.companyName && (
                                                            <span className="font-bold text-slate-800 text-sm">{result.companyName}</span>
                                                        )}
                                                        <a
                                                            href={result.url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-[var(--color-primary)] transition-colors break-all group/link w-fit"
                                                        >
                                                            <span className="truncate max-w-[250px]">{result.url}</span>
                                                            <ExternalLink size={10} className="opacity-0 group-hover/link:opacity-100 transition-opacity" />
                                                        </a>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-4 align-top">
                                                    <div className="text-sm text-slate-600 leading-relaxed max-w-[400px]">
                                                        {result.message && (result.message.length > 80 ? (
                                                            <span title={result.message} className="cursor-help border-b border-dotted border-slate-300 pb-0.5">
                                                                {result.message.substring(0, 80)}...
                                                            </span>
                                                        ) : result.message)}

                                                        {/* Screenshot thumbnail */}
                                                        {result.screenshotPath && (
                                                            <div className="mt-2">
                                                                <button
                                                                    onClick={() => setSelectedScreenshot(`http://localhost:3001${result.screenshotPath}`)}
                                                                    className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                                                                >
                                                                    <ImageIcon size={14} />
                                                                    スクリーンショットを表示
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-4 align-top text-xs font-mono text-slate-500">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="font-semibold text-slate-700">{format(new Date(result.timestamp), 'yyyy/MM/dd')}</span>
                                                        <span>{format(new Date(result.timestamp), 'HH:mm:ss')}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-4 align-top text-right pr-6">
                                                    {(result.status === 'failed' || result.status === 'manual-failed') && (
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => handleManualRetry(result.url)}
                                                            className="h-8 w-full text-xs font-medium bg-white border border-slate-200 hover:bg-[var(--color-primary)] hover:text-white hover:border-[var(--color-primary)] transition-all shadow-sm whitespace-nowrap"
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
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // ========== JOB LIST VIEW (DEFAULT) ==========
    return (
        <div className="max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8 pb-12">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-4 border-b border-slate-200 pb-6">
                <div className="space-y-1">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">送信結果 (ジョブ一覧)</h2>
                    <p className="text-sm text-slate-500">
                        実行ごとの履歴を確認できます。クリックして詳細を表示します。
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline" onClick={() => handleExport()} className="gap-2 shadow-sm bg-white hover:bg-slate-50">
                        <Download size={16} />
                        <span className="hidden sm:inline">全件CSVエクスポート</span>
                    </Button>
                    <Button variant="danger" onClick={handleClear} className="gap-2 shadow-sm">
                        <Trash2 size={16} />
                        <span className="hidden sm:inline">全履歴削除</span>
                    </Button>
                </div>
            </div>

            {/* Jobs Grid/List */}
            {loading ? (
                <div className="text-center py-20 text-slate-500">
                    <div className="inline-block w-8 h-8 border-3 border-slate-200 border-t-[var(--color-primary)] rounded-full animate-spin mb-4"></div>
                    <p>データを読み込み中...</p>
                </div>
            ) : jobs.length === 0 ? (
                <div className="text-center py-20 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                    <div className="bg-white inline-flex p-4 rounded-full shadow-sm mb-4">
                        <FileText size={32} className="text-slate-300" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-900">履歴がありません</h3>
                    <p className="text-slate-500 mt-2 text-sm max-w-sm mx-auto">
                        まだ自動送信の実行履歴がありません。新しいリストをアップロードして送信を開始してください。
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {jobs.map(job => (
                        <Card
                            key={job.id}
                            onClick={() => setSelectedJobId(job.id)}
                            className="hover:shadow-md transition-all cursor-pointer border-slate-200 hover:border-[var(--color-primary)] group relative overflow-hidden"
                        >
                            <CardContent className="p-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="space-y-1 min-w-0 flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 text-[10px] font-mono">
                                                {job.id === 'unknown' ? 'UNKNOWN' : 'JOB'}
                                            </Badge>
                                            <span className="text-xs text-slate-500 flex items-center gap-1">
                                                <Clock size={12} />
                                                {format(new Date(job.timestamp), 'yyyy/MM/dd HH:mm:ss')}
                                            </span>
                                        </div>
                                        <h3 className="text-lg font-bold text-slate-800 truncate pr-4 group-hover:text-[var(--color-primary)] transition-colors">
                                            {job.name}
                                        </h3>
                                    </div>

                                    <div className="flex items-center gap-6 sm:gap-8 border-t sm:border-t-0 border-slate-100 pt-4 sm:pt-0">
                                        <div className="text-center min-w-[60px]">
                                            <div className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">総数</div>
                                            <div className="text-xl font-bold text-slate-700">{job.count}</div>
                                        </div>
                                        <div className="text-center min-w-[60px]">
                                            <div className="text-xs text-emerald-600 font-medium uppercase tracking-wider mb-1">成功</div>
                                            <div className="text-xl font-bold text-emerald-600">{job.success}</div>
                                        </div>
                                        <div className="text-center min-w-[60px]">
                                            <div className="text-xs text-red-600 font-medium uppercase tracking-wider mb-1">失敗</div>
                                            <div className="text-xl font-bold text-red-600">{job.failed}</div>
                                        </div>
                                        <div className="hidden sm:flex text-slate-300">
                                            <ChevronRight size={24} className="group-hover:text-[var(--color-primary)] group-hover:translate-x-1 transition-all" />
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                            <div
                                className="absolute left-0 top-0 bottom-0 w-1 transition-colors"
                                style={{ backgroundColor: job.failed > 0 ? '#ef4444' : '#10b981' }}
                            />
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
