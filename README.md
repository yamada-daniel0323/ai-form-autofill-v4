# AI Form Autofill — 失敗しても止まらないフォーム自動送信ツール

AI（Gemini）とPlaywrightを活用した、Webフォーム自動送信ツールです。
問い合わせフォームへの営業送信を自動化するために、約1年で4回作り直してきました。これはその最新版（v4）です。

## これまでの経緯

| 版 | 時期 | やったこと | 作り直した理由 |
|---|---|---|---|
| v1 | 2025年3月 | 「お名前」「氏名」などの項目名を、日本語解析（spaCy）で見分けて入力（Python / Flask + Selenium） | サイトごとに項目名の書き方がバラバラで、ルールでは判定しきれなかった |
| v2 | 2025年4月 | どの欄に何を入れるかの判定を AI（Gemini）に任せた（Python / Flask + Selenium） | 判定の精度は上がったが、自動操作の様子が見えず、失敗の原因を追いにくかった |
| v3 | 2025年5〜6月 | ブラウザで使える Web アプリにし、操作の様子や画面写真を確認できるようにした（Next.js + Playwright + Gemini） | 1件でも失敗すると処理が止まり、大量送信の運用に耐えられなかった |
| **v4** | **2026年1月** | **送れなかったものは手動対応に回して処理を止めず、送信履歴をすべて保存（React + Express + Playwright + SQLite + Docker）** | — |


## 機能

- 🤖 **AI自動解析**: Gemini APIでフォーム構造を自動認識
- 🌐 **ブラウザ自動化**: Playwrightで自動入力・送信
- 📊 **CSV一括処理**: 営業リストから複数サイトに自動送信
- 🔄 **手動フォールバック**: 失敗時は手動対応モードに切り替え
- 💾 **送信履歴管理**: SQLiteで履歴を保存

## 技術スタック

- **Frontend**: React + Vite + TypeScript + Tailwind CSS v4
- **Backend**: Node.js + TypeScript
- **AI**: Google Generative AI (Gemini 2.0)
- **Browser**: Playwright (Chromium)
- **Database**: better-sqlite3

## セットアップ

```bash
# 依存関係のインストール
npm install

# Playwrightブラウザのインストール
npx playwright install chromium

# 環境変数の設定
cp .env.example .env
# .envファイルを編集してGEMINI_API_KEYを設定
```

## 使用方法

### 1. APIサーバーを起動

```bash
npm run start:server
```

APIサーバーが `http://localhost:3001` で起動します。

### 2. フロントエンドを起動（別のターミナルで）

```bash
npm run dev
```

ブラウザで http://localhost:5173 を開く

### 基本的な流れ

1. **設定画面**: 送信者情報（会社名、氏名、メール等）を入力・保存
2. **実行画面**: CSVファイルをアップロードして実行開始
3. **結果画面**: 送信結果を確認、必要に応じて手動対応

## CSVフォーマット

```csv
ターゲットURL,企業名
https://example.com/contact,サンプル株式会社
https://test.com/inquiry,テスト企業
```

必須カラム: `ターゲットURL` (または `url`, `URL`)

## ライセンス

MIT

## 注意事項

このツールは営業活動を効率化するためのものです。利用に際しては、各Webサイトの利用規約を遵守し、適切な頻度で使用してください。
