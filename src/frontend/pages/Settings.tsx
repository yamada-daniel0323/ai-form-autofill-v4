import { useState, useEffect } from 'react';
import { Save, Copy } from 'lucide-react';
import { profileApi } from '../services/api';
import type { Profile } from '../../shared/types';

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
        <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-gray-800 mb-6">送信設定</h2>

            <div className="bg-white rounded-lg shadow-md p-6">
                <div className="grid gap-6">
                    {/* Company Name */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            会社名<span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={profile.companyName}
                            onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="株式会社サンプル"
                        />
                    </div>

                    {/* Contact Name */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            担当者名<span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={profile.contactName}
                            onChange={(e) => setProfile({ ...profile, contactName: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="山田 太郎"
                        />
                    </div>

                    {/* Email */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            メールアドレス<span className="text-red-500">*</span>
                        </label>
                        <input
                            type="email"
                            value={profile.email}
                            onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="sample@example.com"
                        />
                    </div>

                    {/* Phone */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            電話番号<span className="text-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            value={profile.phone}
                            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="03-1234-5678"
                        />
                    </div>

                    {/* Message */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            お問い合わせ内容<span className="text-red-500">*</span>
                        </label>
                        <textarea
                            value={profile.message}
                            onChange={(e) => setProfile({ ...profile, message: e.target.value })}
                            rows={6}
                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="お問い合わせ内容をご記入ください..."
                        />
                    </div>

                    {/* Buttons */}
                    <div className="flex gap-4">
                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="flex items-center gap-2 px-6 py-3 text-white rounded-md hover:bg-blue-700 transition disabled:bg-gray-400"
                            style={{ backgroundColor: loading ? undefined : 'var(--color-primary)' }}
                        >
                            <Save size={20} />
                            {loading ? '保存中...' : '保存'}
                        </button>
                        <button
                            onClick={handleCopy}
                            className="flex items-center gap-2 px-6 py-3 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition"
                        >
                            <Copy size={20} />
                            プレビューコピー
                        </button>
                    </div>

                </div>
            </div>

            {/* Preview */}
            <div className="mt-8 bg-white rounded-lg shadow-md p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4">プレビュー</h3>
                <div className="bg-gray-50 rounded p-4 text-sm space-y-2">
                    <p><strong>会社名:</strong> {profile.companyName || '（未入力）'}</p>
                    <p><strong>氏名:</strong> {profile.contactName || '（未入力）'}</p>
                    <p><strong>メール:</strong> {profile.email || '（未入力）'}</p>
                    <p><strong>電話:</strong> {profile.phone || '（未入力）'}</p>
                    <div>
                        <strong>お問い合わせ内容:</strong>
                        <pre className="mt-2 whitespace-pre-wrap font-sans">{profile.message || '（未入力）'}</pre>
                    </div>
                </div>
            </div>
        </div>
    );
}
