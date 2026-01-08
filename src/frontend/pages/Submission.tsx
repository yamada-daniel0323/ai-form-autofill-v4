import { useState, useEffect, useRef } from 'react';
import { Upload, Play, Pause } from 'lucide-react';
import { submissionApi, LogsWebSocket } from '../services/api';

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
        <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-gray-800 mb-6">送信実行</h2>

            {/* CSV Upload */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">CSVファイル選択</h3>
                <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-md cursor-pointer hover:bg-gray-200 transition">
                        <Upload size={20} />
                        ファイルを選択
                        <input
                            type="file"
                            accept=".csv"
                            onChange={handleFileChange}
                            className="hidden"
                            disabled={isRunning}
                        />
                    </label>
                    {csvFile && (
                        <span className="text-sm text-gray-600">{csvFile.name}</span>
                    )}
                </div>
                <p className="mt-2 text-sm text-gray-500">
                    必須カラム: 「ターゲットURL」または「url」
                </p>
            </div>

            {/* Control Buttons */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <div className="flex gap-4">
                    <button
                        onClick={handleStart}
                        disabled={isRunning || !csvFile}
                        className="flex items-center gap-2 px-6 py-3 text-white rounded-md hover:bg-blue-700 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
                        style={{ backgroundColor: isRunning || !csvFile ? undefined : 'var(--color-primary)' }}
                    >
                        <Play size={20} />
                        実行開始
                    </button>
                    <button
                        onClick={handleStop}
                        disabled={!isRunning}
                        className="flex items-center gap-2 px-6 py-3 bg-red-500 text-white rounded-md hover:bg-red-600 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                        <Pause size={20} />
                        停止
                    </button>
                </div>
            </div>

            {/* Logs */}
            <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">リアルタイムログ</h3>
                <div className="bg-gray-900 rounded p-4 h-96 overflow-y-auto font-mono text-sm text-green-400">
                    {logs.length === 0 ? (
                        <p className="text-gray-500">ログはまだありません...</p>
                    ) : (
                        <>
                            {logs.map((log, idx) => (
                                <div key={idx} className="mb-1">
                                    <span className="text-gray-400">[{log.timestamp}]</span>
                                    {log.url && (
                                        <span className={`ml-2 ${log.status === 'success' ? 'text-green-400' :
                                                log.status === 'failed' ? 'text-red-400' :
                                                    'text-yellow-400'
                                            }`}>
                                            {log.url}
                                        </span>
                                    )}
                                    <span className="ml-2">{log.message}</span>
                                </div>
                            ))}
                            <div ref={logsEndRef} />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
