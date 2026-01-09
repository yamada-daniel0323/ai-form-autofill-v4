import React, { useState, useEffect, useRef } from 'react';
import { Upload, Play, Pause, FileSpreadsheet, Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import { submissionApi, LogsWebSocket } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Progress } from '../components/ui/Progress';
import { cn } from '../utils/cn';

interface LogEntry {
    timestamp: string;
    url: string;
    status: 'processing' | 'success' | 'failed';
    message: string;
}

export default function Submission() {
    const [csvFile, setCsvFile] = useState<File | null>(null);
    const [isRunning, setIsRunning] = useState(false);
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const logsEndRef = useRef<HTMLDivElement>(null);
    const wsRef = useRef<LogsWebSocket | null>(null);

    // simple stats
    const successCount = logs.filter(l => l.status === 'success').length;
    const failCount = logs.filter(l => l.status === 'failed').length;

    useEffect(() => {
        // Initialize WebSocket
        wsRef.current = new LogsWebSocket();
        wsRef.current.connect((data) => {
            if (data.type === 'log') {
                setLogs(prev => [...prev, {
                    timestamp: data.timestamp,
                    url: data.url,
                    status: data.status,
                    message: data.message,
                }]);
            }
        });

        return () => {
            wsRef.current?.disconnect();
        };
    }, []);

    useEffect(() => {
        // Auto scroll to bottom
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [logs]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setCsvFile(e.target.files[0]);
        }
    };

    const handleStart = async () => {
        if (!csvFile) {
            alert('CSVファイルを選択してください');
            return;
        }

        try {
            setIsRunning(true);
            setLogs([]);

            const result = await submissionApi.start(csvFile);
            console.log('Submission started:', result);

            // Note: isRunning will be set to false when we receive completion log from WebSocket
        } catch (error) {
            alert('実行開始に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
            setIsRunning(false);
        }
    };

    const handleStop = async () => {
        try {
            await submissionApi.stop();
            setIsRunning(false);
        } catch (error) {
            alert('停止に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
        }
    };

    // Auto-detect completion from logs
    useEffect(() => {
        const lastLog = logs[logs.length - 1];
        if (lastLog && lastLog.message.includes('completed')) {
            setIsRunning(false);
        }
    }, [logs]);

    return (
        <div className="max-w-5xl mx-auto space-y-8">
            <div className="flex flex-col space-y-1">
                <h2 className="text-3xl font-bold tracking-tight text-slate-800">実行ダッシュボード</h2>
                <p className="text-slate-500">
                    CSVファイルをアップロードして、フォーム自動送信を実行します。
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Controls */}
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <FileSpreadsheet className="h-5 w-5 text-[var(--color-primary)]" />
                                ターゲットリスト
                            </CardTitle>
                            <CardDescription>
                                送信先のリスト（CSV）を選択
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <label className={cn(
                                "flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-[var(--radius-lg)] cursor-pointer transition-colors",
                                csvFile ? "border-[var(--color-primary)] bg-orange-50" : "border-slate-300 hover:bg-slate-50",
                                isRunning && "opacity-50 cursor-not-allowed"
                            )}>
                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                    <Upload className={cn("w-8 h-8 mb-2", csvFile ? "text-[var(--color-primary)]" : "text-slate-400")} />
                                    <p className="mb-1 text-sm text-slate-500">
                                        {csvFile ? (
                                            <span className="font-semibold text-[var(--color-primary)]">{csvFile.name}</span>
                                        ) : (
                                            <span className="font-semibold">クリックしてCSVを選択</span>
                                        )}
                                    </p>
                                    {!csvFile && <p className="text-xs text-slate-400">CSV files only</p>}
                                </div>
                                <input
                                    type="file"
                                    className="hidden"
                                    accept=".csv"
                                    onChange={handleFileChange}
                                    disabled={isRunning}
                                />
                            </label>

                            <div className="pt-2 flex flex-col gap-3">
                                <Button
                                    variant="primary"
                                    size="lg"
                                    fullWidth
                                    onClick={handleStart}
                                    disabled={isRunning || !csvFile}
                                    className="gap-2 relative overflow-hidden"
                                >
                                    {isRunning && <span className="absolute inset-0 bg-white/20 animate-pulse" />}
                                    <Play size={18} />
                                    {isRunning ? '実行中...' : '送信を開始'}
                                </Button>

                                {isRunning && (
                                    <Button
                                        variant="danger"
                                        size="lg"
                                        fullWidth
                                        onClick={handleStop}
                                        className="gap-2"
                                    >
                                        <Pause size={18} />
                                        処理を停止
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Stats Card (Visible when running or has logs) */}
                    {(isRunning || logs.length > 0) && (
                        <Card className="bg-slate-900 text-white border-slate-800">
                            <CardHeader>
                                <CardTitle className="text-slate-100 flex items-center gap-2">
                                    <Activity className="h-4 w-4 text-orange-400" />
                                    現在のステータス
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-800 p-3 rounded-lg">
                                        <p className="text-xs text-slate-400">成功</p>
                                        <p className="text-2xl font-bold text-emerald-400">{successCount}</p>
                                    </div>
                                    <div className="bg-slate-800 p-3 rounded-lg">
                                        <p className="text-xs text-slate-400">失敗</p>
                                        <p className="text-2xl font-bold text-red-400">{failCount}</p>
                                    </div>
                                </div>
                                {isRunning && (
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-xs text-slate-400">
                                            <span>Processing...</span>
                                            <span className="animate-pulse">Active</span>
                                        </div>
                                        <Progress value={100} className="bg-slate-800 h-1.5 [&>div]:animate-[pulse_1s_ease-in-out_infinite]" />
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* Right Column: Logs */}
                <div className="lg:col-span-2">
                    <Card className="h-full flex flex-col min-h-[500px]">
                        <CardHeader className="border-b border-slate-100 bg-slate-50/50">
                            <div className="flex items-center justify-between">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Activity className="h-4 w-4 text-slate-500" />
                                    実行ログ
                                </CardTitle>
                                <div className="flex gap-2">
                                    <Badge variant="outline" className="font-mono">{logs.length} logs</Badge>
                                    {isRunning ? (
                                        <Badge variant="warning" className="animate-pulse">Running</Badge>
                                    ) : (
                                        <Badge variant="secondary">Idle</Badge>
                                    )}
                                </div>
                            </div>
                        </CardHeader>
                        <div className="flex-1 p-0 overflow-hidden bg-slate-950">
                            <div className="h-full overflow-y-auto p-4 font-mono text-sm space-y-2 custom-scrollbar">
                                {logs.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-2">
                                        <Activity size={32} className="opacity-20" />
                                        <p>実行ログがここに表示されます</p>
                                    </div>
                                ) : (
                                    <>
                                        {logs.map((log, idx) => (
                                            <div key={idx} className="flex gap-3 group hover:bg-white/5 p-1 rounded -mx-1 px-2 transition-colors">
                                                <span className="text-slate-500 shrink-0 text-xs w-[180px] pt-0.5">
                                                    {log.timestamp}
                                                </span>
                                                <div className="flex-1 min-w-0 break-all">
                                                    {log.url && (
                                                        <div className="flex items-center gap-2 mb-0.5">
                                                            {log.status === 'success' ? (
                                                                <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                                                            ) : log.status === 'failed' ? (
                                                                <AlertCircle size={12} className="text-red-500 shrink-0" />
                                                            ) : (
                                                                <div className="w-3 h-3 rounded-full border border-current text-amber-500 shrink-0" />
                                                            )}
                                                            <span className={cn(
                                                                "font-medium bg-white/5 px-1.5 rounded",
                                                                log.status === 'success' ? "text-emerald-400" :
                                                                    log.status === 'failed' ? "text-red-400" :
                                                                        "text-amber-400"
                                                            )}>
                                                                {log.url}
                                                            </span>
                                                        </div>
                                                    )}
                                                    <p className="text-slate-300 text-xs sm:text-sm pl-5 border-l border-slate-800 ml-1.5">
                                                        {log.message}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                        <div ref={logsEndRef} />
                                    </>
                                )}
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
