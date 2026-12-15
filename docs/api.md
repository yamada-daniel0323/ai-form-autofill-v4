# API仕様書

## ベースURL

```
http://localhost:3001/api
```

## エンドポイント

### Health Check

#### `GET /health`

サーバーの稼働状況を確認します。

**レスポンス**:
```json
{
  "status": "ok",
  "timestamp": "2026-01-18T07:00:00.000Z"
}
```

---

### プロファイル管理

#### `GET /profiles`

全てのプロファイルを取得します。

**レスポンス**:
```json
[
  {
    "id": 1,
    "companyName": "株式会社サンプル",
    "contactName": "山田太郎",
    "email": "yamada@example.com",
    "phone": "03-1234-5678",
    "message": "お問い合わせ内容",
    "createdAt": "2026-01-18T07:00:00.000Z"
  }
]
```

#### `POST /profiles`

新しいプロファイルを作成します。

**リクエストボディ**:
```json
{
  "companyName": "株式会社サンプル",
  "contactName": "山田太郎",
  "email": "yamada@example.com",
  "phone": "03-1234-5678",
  "message": "お問い合わせ内容"
}
```

**レスポンス**:
```json
{
  "id": 1
}
```

---

### フォーム送信

#### `POST /submit/start`

CSVファイルをアップロードしてフォーム送信を開始します。

**リクエスト**:
- Content-Type: `multipart/form-data`
- Fields:
  - `csv`: CSVファイル
  - `profileId` (optional): 使用するプロファイルID

**レスポンス**:
```json
{
  "status": "started",
  "totalTargets": 5,
  "message": "Submission process started"
}
```

#### `POST /submit/stop`

実行中のフォーム送信を停止します。

**レスポンス**:
```json
{
  "status": "stopping",
  "message": "Submission will stop after current task"
}
```

#### `GET /submit/status`

フォーム送信の実行状態を取得します。

**レスポンス**:
```json
{
  "isRunning": true,
  "shouldStop": false
}
```

#### `POST /submit/manual`

手動対応モードでブラウザを開きます。

**リクエストボディ**:
```json
{
  "url": "https://example.com/contact"
}
```

**レスポンス**:
```json
{
  "status": "completed",
  "message": "Manual intervention completed"
}
```

---

### 送信結果

#### `GET /results`

全ての送信ログを取得します。

**レスポンス**:
```json
[
  {
    "id": 1,
    "url": "https://example.com/contact",
    "companyName": "サンプル株式会社",
    "status": "success",
    "message": "Form submitted successfully",
    "timestamp": "2026-01-18T07:00:00.000Z"
  }
]
```

#### `DELETE /results`

全ての送信ログを削除します。

**レスポンス**:
```json
{
  "message": "All logs cleared"
}
```

---

## WebSocket

### `/api/logs/stream`

リアルタイムログストリーミング用のWebSocketエンドポイント。

**接続**:
```javascript
const ws = new WebSocket('ws://localhost:3001/api/logs/stream');
```

**受信メッセージ形式**:
```json
{
  "type": "log",
  "level": "info",
  "timestamp": "2026-01-18 16:00:00",
  "url": "https://example.com/contact",
  "status": "processing",
  "message": "Processing 1/5: https://example.com/contact"
}
```

**ログレベル**:
- `info`: 情報メッセージ
- `warn`: 警告メッセージ
- `error`: エラーメッセージ
- `success`: 成功メッセージ

---

## エラーレスポンス

エラーが発生した場合、以下の形式でレスポンスが返されます:

```json
{
  "error": "エラーメッセージ"
}
```

**HTTPステータスコード**:
- `400`: リクエストエラー
- `404`: リソースが見つからない
- `500`: サーバーエラー
