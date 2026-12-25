const VALID_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-2.5-flash-image',
];

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const config = {
  path: '/api/ai-status',
};

export default async (req) => {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const envGeminiModel = (process.env.GEMINI_IMAGE_MODEL || '').trim();
  const defaultGeminiModel = VALID_GEMINI_MODELS.includes(envGeminiModel)
    ? envGeminiModel
    : 'gemini-3.1-flash-image';

  return jsonResponse({
    serverProviders: {
      gemini: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      openai: Boolean((process.env.OPENAI_API_KEY || '').trim()),
    },
    defaultGeminiModel,
  });
};
