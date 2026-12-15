import { useState, useEffect } from 'react';
import { Save, Copy, Building2, User, Mail, Phone, MessageSquare } from 'lucide-react';
import { profileApi } from '../services/api';
import type { Profile } from '../../shared/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Textarea } from '../components/ui/Textarea';

export default function Settings() {
    const [profile, setProfile] = useState<Omit<Profile, 'id' | 'createdAt'>>({
        companyName: '',
        contactName: '',
        email: '',
        phone: '',
        message: '',
    });
    const [savedProfileId, setSavedProfileId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // Load existing profile
        const loadProfile = async () => {
            try {
                const profiles = await profileApi.getAll();
                if (profiles.length > 0) {
                    const p = profiles[0];
                    setProfile({
                        companyName: p.companyName,
                        contactName: p.contactName,
                        email: p.email,
                        phone: p.phone,
                        message: p.message,
                    });
                    setSavedProfileId(p.id!);
                }
            } catch (error) {
                console.error('Failed to load profile:', error);
            }
        };
        loadProfile();
    }, []);

    const handleSave = async () => {
        setLoading(true);
        try {
            if (savedProfileId) {
                await profileApi.update(savedProfileId, profile);
                alert('プロファイルを更新しました');
            } else {
                const created = await profileApi.create(profile);
                setSavedProfileId(created.id!);
                alert('プロファイルを保存しました');
            }
        } catch (error) {
            alert('保存に失敗しました: ' + (error instanceof Error ? error.message : String(error)));
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = () => {
        const text = `会社名: ${profile.companyName}\n氏名: ${profile.contactName}\nメール: ${profile.email}\n電話: ${profile.phone}\n\nお問い合わせ内容:\n${profile.message}`;
        navigator.clipboard.writeText(text);
        alert('クリップボードにコピーしました');
    };

    return (
        <div className="max-w-5xl mx-auto space-y-8">
            <div className="flex flex-col space-y-1">
                <h2 className="text-3xl font-bold tracking-tight text-slate-800">送信設定</h2>
                <p className="text-slate-500">
                    フォーム自動送信に使用する基本情報を設定します。
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Editor Column */}
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="h-5 w-5 text-[var(--color-primary)]" />
                                基本情報
                            </CardTitle>
                            <CardDescription>
                                送信者の情報と連絡先を入力してください。
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label="会社名"
                                    placeholder="株式会社サンプル"
                                    value={profile.companyName}
                                    onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                                    required
                                />
                                <Input
                                    label="担当者名"
                                    placeholder="山田 太郎"
                                    value={profile.contactName}
                                    onChange={(e) => setProfile({ ...profile, contactName: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label="メールアドレス"
                                    type="email"
                                    placeholder="sample@example.com"
                                    value={profile.email}
                                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                                    required
                                />
                                <Input
                                    label="電話番号"
                                    type="tel"
                                    placeholder="03-1234-5678"
                                    value={profile.phone}
                                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                                    required
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <MessageSquare className="h-5 w-5 text-[var(--color-primary)]" />
                                お問い合わせ内容
                            </CardTitle>
                            <CardDescription>
                                送信するメッセージの本文を入力してください。
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Textarea
                                label="メッセージ本文"
                                rows={10}
                                placeholder="お問い合わせ内容をご記入ください..."
                                value={profile.message}
                                onChange={(e) => setProfile({ ...profile, message: e.target.value })}
                                className="font-sans"
                            />
                        </CardContent>
                        <CardFooter className="flex justify-between bg-slate-50/50 border-t border-slate-100 mt-4">
                            <Button
                                variant="secondary"
                                onClick={handleCopy}
                                className="gap-2"
                            >
                                <Copy size={16} />
                                プレビューをコピー
                            </Button>
                            <Button
                                variant="primary"
                                onClick={handleSave}
                                disabled={loading}
                                className="gap-2 min-w-[120px]"
                            >
                                <Save size={16} />
                                {loading ? '保存中...' : '設定を保存'}
                            </Button>
                        </CardFooter>
                    </Card>
                </div>

                {/* Preview Column */}
                <div className="lg:col-span-1">
                    <Card className="sticky top-24 border-dashed bg-slate-50/50">
                        <CardHeader>
                            <CardTitle className="text-base text-slate-700">送信プレビュー</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4 text-sm">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-slate-500">会社名</p>
                                <p className="font-medium text-slate-900">{profile.companyName || '-'}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-slate-500">担当者名</p>
                                <div className="flex items-center gap-2 text-slate-900">
                                    <User size={14} className="text-slate-400" />
                                    <span>{profile.contactName || '-'}</span>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-slate-500">連絡先</p>
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2 text-slate-900">
                                        <Mail size={14} className="text-slate-400" />
                                        <span className="truncate">{profile.email || '-'}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-slate-900">
                                        <Phone size={14} className="text-slate-400" />
                                        <span>{profile.phone || '-'}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="pt-4 border-t border-slate-200">
                                <p className="text-xs font-medium text-slate-500 mb-2">メッセージ</p>
                                <div className="rounded bg-white border border-slate-200 p-3 text-xs text-slate-600 whitespace-pre-wrap h-[200px] overflow-y-auto">
                                    {profile.message || '（メッセージが入力されていません）'}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
