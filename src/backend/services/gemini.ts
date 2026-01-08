import { GoogleGenerativeAI } from "@google/generative-ai";
import type { FormSelector } from "../../shared/types.js";

export class GeminiService {
    private genAI: GoogleGenerativeAI;
    private model;

    constructor(apiKey: string) {
        this.genAI = new GoogleGenerativeAI(apiKey);
        // gemini-2.5-flash: 最新の高速モデル
        this.model = this.genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    }

    /**
     * HTMLを解析してフォームのセレクタ情報をJSON形式で返す
     * @param html ページのHTML
     * @returns フォームセレクタ情報
     */
    async analyzeForm(html: string): Promise<FormSelector> {
        const prompt = `
あなたはWebフォーム解析のエキスパートです。以下のHTML内からお問い合わせフォームの入力欄と送信ボタンを特定してください。

## 指示
1. 以下の情報を含むフォーム入力欄のCSSセレクタを特定してください：
   - 名前（氏名）入力欄
   - 会社名入力欄
   - メールアドレス入力欄
   - 電話番号入力欄
   - お問い合わせ内容（メッセージ）入力欄
   - 同意チェックボックス（あれば）
   - 送信ボタン

2. セレクタは以下の優先順位で選択してください：
   - id属性がある場合: #id
   - name属性がある場合: [name="value"]
   - その他: タグ名やclass属性を組み合わせた一意なセレクタ

3. 同意チェックボックスは「同意」「確認」「プライバシー」などのキーワードを含むものを探してください。

4. **必ず以下のJSON形式のみで返答してください（説明文は不要）**：
\`\`\`json
{
  "name": "セレクタ",
  "company": "セレクタ",
  "email": "セレクタ",
  "phone": "セレクタ",
  "message": "セレクタ",
  "consent": "セレクタまたはnull",
  "submitButton": "セレクタ"
}
\`\`\`

## HTML
${html.substring(0, 50000)}

JSON形式で返答してください。
`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            // JSONを抽出（コードブロックに包まれている場合があるため）
            const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);

            if (!jsonMatch) {
                throw new Error("Failed to extract JSON from Gemini response");
            }

            const jsonText = jsonMatch[1] || jsonMatch[0];
            const selectors: FormSelector = JSON.parse(jsonText);

            return selectors;
        } catch (error) {
            console.error("Gemini API Error:", error);
            throw new Error(`Form analysis failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /**
     * APIレート制限を考慮した待機
     */
    async waitForRateLimit(): Promise<void> {
        // gemini-1.5-flash: 無料枠は15 requests/minute (1リクエスト/4秒)
        // 安全のため5秒待機
        await new Promise(resolve => setTimeout(resolve, 5000));
    }
}
