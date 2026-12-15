# トラブルシューティングガイド

## よくある問題と解決方法

### 1. サーバーが起動しない

#### 症状
```
Error: GEMINI_API_KEY not set
```

#### 解決方法
1. `.env`ファイルが存在することを確認
2. `.env`ファイルに`GEMINI_API_KEY`が設定されていることを確認
3. APIキーが正しいことを確認（[Google AI Studio](https://aistudio.google.com/app/apikey)で取得）

```bash
# .envファイルの例
GEMINI_API_KEY=your_actual_api_key_here
```

---

### 2. フォーム送信が失敗する

#### 症状
ログに「Form submission failed」と表示される

#### 考えられる原因と解決方法

**原因1: セレクタが見つからない**
- Gemini APIがフォームを正しく解析できていない
- 解決方法: 手動対応モードを使用して確認

**原因2: ページの読み込みが遅い**
- タイムアウトが発生している
- 解決方法: `.env`で`NAV_TIMEOUT`を増やす

```bash
NAV_TIMEOUT=60000  # 60秒に延長
```

**原因3: reCAPTCHAやCloudfareが有効**
- 自動送信がブロックされている
- 解決方法: 手動対応モードを使用

---

### 3. Gemini APIのレート制限エラー

#### 症状
```
Error: 429 Too Many Requests
```

#### 解決方法
1. `.env`で`RATE_LIMIT_DELAY`を増やす

```bash
RATE_LIMIT_DELAY=10000  # 10秒に延長
```

2. 送信対象を減らして複数回に分けて実行

---

### 4. CSVファイルが読み込めない

#### 症状
```
Error: Failed to parse CSV
```

#### 解決方法
1. CSVファイルのフォーマットを確認

```csv
ターゲットURL,企業名
https://example.com/contact,サンプル株式会社
```

2. 必須カラム「ターゲットURL」が存在することを確認
3. 文字エンコーディングがUTF-8であることを確認

---

### 5. ブラウザが起動しない

#### 症状
```
Error: Browser launch failed
```

#### 解決方法
1. Playwrightのブラウザをインストール

```bash
npx playwright install chromium
```

2. システムの依存関係を確認（Linux環境の場合）

```bash
npx playwright install-deps chromium
```

---

### 6. WebSocketが接続できない

#### 症状
フロントエンドでリアルタイムログが表示されない

#### 解決方法
1. サーバーが正しく起動していることを確認
2. WebSocketのURLが正しいことを確認

```javascript
// 正しいURL
ws://localhost:3001/api/logs/stream
```

3. ファイアウォールやプロキシの設定を確認

---

### 7. 型エラーが発生する

#### 症状
```
Type error: Cannot assign...
```

#### 解決方法
1. TypeScriptのバージョンを確認

```bash
npx tsc --version
```

2. 型定義ファイルを再生成

```bash
npm run build
```

---

## デバッグ方法

### ログレベルの確認

ログ出力は以下のレベルで分類されています:

- `[INFO]`: 通常の処理情報
- `[WARN]`: 警告（処理は継続）
- `[ERROR]`: エラー（処理が失敗）
- `[SUCCESS]`: 成功

### ヘッドレスモードの無効化

フォーム送信の様子を確認したい場合:

```bash
# .env
PLAYWRIGHT_HEADLESS=false
```

### 詳細なログの確認

サーバーのコンソールログを確認してください。WebSocketログとは別に、より詳細な情報が出力されます。

---

## サポート

問題が解決しない場合は、以下の情報を含めてIssueを作成してください:

1. エラーメッセージの全文
2. 使用している環境（OS、Node.jsバージョン）
3. `.env`の設定内容（APIキーは除く）
4. 再現手順
