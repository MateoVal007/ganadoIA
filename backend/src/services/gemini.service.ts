import { env } from '../config/env.js';
import { AppError } from '../middleware/error-handler.js';

export interface AiTurn {
  role: 'user' | 'model';
  text: string;
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
}

const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

// Saturación o cuota agotada del nivel gratuito: vale la pena probar con el modelo de respaldo.
const retryableStatus = [429, 500, 503, 504];

async function callModel(model: string, apiKey: string, body: string) {
  try {
    return await fetch(endpoint(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body,
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    console.error(`No se pudo contactar a Gemini (${model}):`, error);
    return null;
  }
}

// Adaptador de IA: el resto del backend no conoce a Gemini, solo pide una respuesta JSON.
export const geminiService = {
  isConfigured: () => Boolean(env.GEMINI_API_KEY),
  model: () => env.GEMINI_MODEL,

  async generateJson<T>(input: {
    systemInstruction: string;
    turns: AiTurn[];
    responseSchema: Record<string, unknown>;
  }): Promise<T> {
    if (!env.GEMINI_API_KEY)
      throw new AppError(503, 'El asistente IA no está configurado. Falta GEMINI_API_KEY.');

    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: input.systemInstruction }] },
      contents: input.turns.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: input.responseSchema,
      },
    });
    const models = [...new Set([env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL].filter(Boolean))];
    let response: Response | null = null;
    for (const model of models) {
      response = await callModel(model, env.GEMINI_API_KEY, body);
      if (response?.ok) break;
      if (response) {
        const detail = await response.text().catch(() => '');
        console.error(`Gemini (${model}) respondió ${response.status}:`, detail.slice(0, 300));
        if (!retryableStatus.includes(response.status)) break;
      }
    }

    if (!response)
      throw new AppError(502, 'No se pudo contactar al asistente IA. Intenta nuevamente.');
    if (!response.ok) {
      if (response.status === 429)
        throw new AppError(
          429,
          'El asistente IA alcanzó su límite gratuito por ahora. Espera un minuto e intenta de nuevo.',
        );
      if ([400, 401, 403, 404].includes(response.status))
        throw new AppError(503, 'El asistente IA no está bien configurado (clave o modelo).');
      throw new AppError(
        502,
        'El asistente IA está saturado en este momento. Intenta de nuevo en unos segundos.',
      );
    }

    const data = (await response.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();
    if (!text) {
      console.error('Gemini no devolvió texto:', JSON.stringify(data).slice(0, 500));
      throw new AppError(502, 'El asistente IA no pudo responder esta consulta.');
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      console.error('Gemini devolvió un JSON inválido:', text.slice(0, 500));
      throw new AppError(502, 'El asistente IA devolvió una respuesta inválida.');
    }
  },
};
