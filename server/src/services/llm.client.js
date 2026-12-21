// The only file that talks to Gemini. Keeping it separate means:
//  - the API key and SDK details live in one place (backend only, never sent to the browser)
//  - tests replace this module with a fake (jest.mock), so they never call the real API
const { GoogleGenAI } = require('@google/genai');
const env = require('../config/env');

const client = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;

function isConfigured() {
  return client !== null;
}

/**
 * Sends one prompt and returns the text answer.
 * Throws if the API fails, returns nothing, or takes longer than AI_TIMEOUT_MS.
 */
async function generateText({ systemInstruction, prompt }) {
  if (!client) throw new Error('AI is not configured');

  const response = await client.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.2, // low = stick to the facts in the docs, less "creative"
      maxOutputTokens: 800,
      abortSignal: AbortSignal.timeout(env.AI_TIMEOUT_MS), // cancel slow requests
    },
  });

  const text = response.text?.trim();
  if (!text) throw new Error('AI returned an empty answer');
  return text;
}

module.exports = { isConfigured, generateText };
