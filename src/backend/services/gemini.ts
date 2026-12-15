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
${html.substring(0, 100000)}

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

            // デバッグ: Geminiが返したセレクタを出力
            console.log("=== Gemini Response ===");
            console.log("Full response text:", text);
            console.log("Extracted selectors:", JSON.stringify(selectors, null, 2));

            return selectors;
        } catch (error) {
            console.error("Gemini API Error:", error);
            throw new Error(`Form analysis failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /**
     * HTMLを解析して複数のセレクタ候補を返す（フォールバック用）
     * @param html ページのHTML
     * @returns セレクタ候補の配列（優先度順）
     */
    async analyzeFormWithFallbacks(html: string): Promise<FormSelector[]> {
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

2. **重要**: 最も可能性の高いセレクタを3つ、優先度順に返してください。
   各候補は異なるアプローチで選択してください：
   - 候補1: id属性を優先
   - 候補2: name属性を優先
   - 候補3: class属性やタグ名を組み合わせた汎用的なセレクタ

3. **必ず以下のJSON形式のみで返答してください（説明文は不要）**：
\`\`\`json
[
  {
    "name": "セレクタ",
    "company": "セレクタ",
    "email": "セレクタ",
    "phone": "セレクタ",
    "message": "セレクタ",
    "consent": "セレクタまたはnull",
    "submitButton": "セレクタ"
  },
  {
    "name": "セレクタ2",
    "company": "セレクタ2",
    "email": "セレクタ2",
    "phone": "セレクタ2",
    "message": "セレクタ2",
    "consent": "セレクタ2またはnull",
    "submitButton": "セレクタ2"
  },
  {
    "name": "セレクタ3",
    "company": "セレクタ3",
    "email": "セレクタ3",
    "phone": "セレクタ3",
    "message": "セレクタ3",
    "consent": "セレクタ3またはnull",
    "submitButton": "セレクタ3"
  }
]
\`\`\`

## HTML
${html.substring(0, 100000)}

JSON配列形式で返答してください。
`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            // JSONを抽出（コードブロックに包まれている場合があるため）
            const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\[[\s\S]*\]/);

            if (!jsonMatch) {
                console.log("⚠️  Failed to extract JSON array, falling back to single selector");
                // フォールバック: 単一セレクタを試す
                const singleSelector = await this.analyzeForm(html);
                return [singleSelector];
            }

            const jsonText = jsonMatch[1] || jsonMatch[0];
            const selectors: FormSelector[] = JSON.parse(jsonText);

            console.log("=== Gemini Fallback Response ===");
            console.log(`Generated ${selectors.length} selector candidates`);
            selectors.forEach((sel, idx) => {
                console.log(`Candidate ${idx + 1}:`, JSON.stringify(sel, null, 2));
            });

            return selectors;
        } catch (error) {
            console.error("Gemini API Error (with fallbacks):", error);
            // エラー時は通常のanalyzeFormにフォールバック
            console.log("Falling back to single selector analysis");
            const singleSelector = await this.analyzeForm(html);
            return [singleSelector];
        }
    }

    /**
     * ページ内からお問い合わせページのURLを検出
     * @param html ページのHTML
     * @param baseUrl ベースURL（相対URLを絶対URLに変換するため）
     * @returns お問い合わせページのURL、見つからない場合はnull
     */
    async findContactPageUrl(html: string, baseUrl: string): Promise<string | null> {
        const prompt = `
あなたはWebページ解析のエキスパートです。以下のHTML内から「お問い合わせページ」へのリンクを見つけてください。

## 指示
1. 以下のキーワードを含むリンク（aタグのhref属性）を探してください：
   - お問い合わせ
   - Contact
   - 問い合わせフォーム
   - お問合せ
   - コンタクト
   - contact
   - inquiry
   - お問い合わせはこちら

2. 最も可能性の高いお問い合わせページのURLを1つだけ選んでください

3. **必ず以下のJSON形式のみで返答してください（説明文は不要）**：
\`\`\`json
{
  "contactUrl": "URL"
}
\`\`\`

見つからない場合は以下を返してください：
\`\`\`json
{
  "contactUrl": null
}
\`\`\`

## HTML
${html.substring(0, 100000)}

JSON形式で返答してください。
`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            // JSONを抽出
            const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);

            if (!jsonMatch) {
                console.log("⚠️  Failed to extract JSON from Gemini response for contact page detection");
                return null;
            }

            const jsonText = jsonMatch[1] || jsonMatch[0];
            const result_data: { contactUrl: string | null } = JSON.parse(jsonText);

            console.log("=== Contact Page Detection ===");
            console.log("Detected URL:", result_data.contactUrl);

            if (!result_data.contactUrl) {
                return null;
            }

            // 相対URLを絶対URLに変換
            try {
                const url = new URL(result_data.contactUrl, baseUrl);
                return url.href;
            } catch {
                // URLの解析に失敗した場合はそのまま返す
                return result_data.contactUrl;
            }
        } catch (error) {
            console.error("Contact page detection error:", error);
            return null;
        }
    }

    /**
     * 確認画面かどうかを判定し、送信確定ボタンのセレクタを返す
     * @param html ページのHTML
     * @returns 確認画面情報（isConfirmationPage: boolean, submitButtonSelector: string | null）
     */
    async analyzeConfirmationPage(html: string): Promise<{ isConfirmationPage: boolean; submitButtonSelector: string | null }> {
        const prompt = `
あなたはWebフォーム解析のエキスパートです。以下のHTMLが「入力内容の確認画面」であるかどうかを判定し、もしそうであれば「送信を確定するボタン」のセレクタを特定してください。

## 指示
1. 以下のキーワードが含まれているか確認し、確認画面かどうかを判定してください：
   - 入力内容の確認
   - 以下の内容で送信します
   - 修正する
   - 確認画面
   - confirm

2. 確認画面である場合、**送信を確定するボタン**（「送信する」「この内容で送信」など）のCSSセレクタを特定してください。
   - 「修正する」「戻る」ボタンと間違えないように注意してください。

3. **必ず以下のJSON形式のみで返答してください（説明文は不要）**：
\`\`\`json
{
  "isConfirmationPage": true または false,
  "submitButtonSelector": "送信確定ボタンのセレクタ（確認画面でない場合はnull）"
}
\`\`\`

## HTML
${html.substring(0, 100000)}

JSON形式で返答してください。
`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            // JSONを抽出
            const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);

            if (!jsonMatch) {
                console.log("⚠️  Failed to extract JSON from Gemini response for confirmation page detection");
                return { isConfirmationPage: false, submitButtonSelector: null };
            }

            const jsonText = jsonMatch[1] || jsonMatch[0];
            const resultData = JSON.parse(jsonText);

            console.log("=== Confirmation Page Analysis ===");
            console.log("Is Confirmation Page:", resultData.isConfirmationPage);
            console.log("Submit Button Selector:", resultData.submitButtonSelector);

            return {
                isConfirmationPage: resultData.isConfirmationPage,
                submitButtonSelector: resultData.submitButtonSelector
            };
        } catch (error) {
            console.error("Confirmation page analysis error:", error);
            return { isConfirmationPage: false, submitButtonSelector: null };
        }
    }

    /**
     * APIレート制限を考慮した待機
     */
    async waitForRateLimit(): Promise<void> {
        // gemini-2.5-flash: 無料枠は15 requests/minute (1リクエスト/4秒)
        // 安全のため4秒待機
        await new Promise(resolve => setTimeout(resolve, 4000));
    }
}
