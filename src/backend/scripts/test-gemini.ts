
import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || '';
console.log(`API Key present: ${!!apiKey} (Length: ${apiKey.length})`);

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

async function run() {
    try {
        console.log("Sending test prompt...");
        const result = await model.generateContent("Hello, are you working?");
        console.log("Response received:");
        console.log(result.response.text());
    } catch (error) {
        console.error("Gemini API Error:", error);
    }
}

run();
