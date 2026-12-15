-- Profiles table: 送信者情報
CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now', 'localtime'))
);

-- Submission logs table: 送信履歴
CREATE TABLE IF NOT EXISTS submission_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL,
  company_name TEXT,
  status TEXT NOT NULL,
  message TEXT,
  job_id TEXT, -- 実行ジョブID (UUID等)
  job_name TEXT, -- ジョブ名 (CSVファイル名等)
  screenshot_path TEXT, -- エラー時のスクリーンショット
  timestamp TEXT DEFAULT (datetime('now', 'localtime'))
);

-- Form selector cache: ドメインごとのセレクタキャッシュ
CREATE TABLE IF NOT EXISTS selector_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain TEXT NOT NULL UNIQUE,
  selectors TEXT NOT NULL, -- JSON形式でFormSelectorを保存
  success_count INTEGER DEFAULT 1,
  last_success TEXT DEFAULT (datetime('now', 'localtime')),
  created_at TEXT DEFAULT (datetime('now', 'localtime'))
);

-- Form patterns: 一般的なフォームサービスのプリセット
CREATE TABLE IF NOT EXISTS form_patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE, -- 例: "contact-form-7", "google-forms"
  pattern TEXT NOT NULL, -- URLパターン（正規表現）
  selectors TEXT NOT NULL, -- JSON形式でFormSelectorを保存
  priority INTEGER DEFAULT 0, -- 優先度（高いほど先に試行）
  created_at TEXT DEFAULT (datetime('now', 'localtime'))
);
