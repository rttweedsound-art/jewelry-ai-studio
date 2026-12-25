const VALID_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-2.5-flash-image',
];

function getEnv(name) {
  try {
    const netlifyVal = globalThis.Netlify?.env?.get?.(name);
    if (typeof netlifyVal === 'string' && netlifyVal.trim()) return netlifyVal.trim();
  } catch {
    // Fallback to process.env outside Netlify Functions runtime
  }
  const procVal = typeof process !== 'undefined' ? process.env?.[name] : '';
  return typeof procVal === 'string' ? procVal.trim() : '';
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async (req) => {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const envGeminiModel = getEnv('GEMINI_IMAGE_MODEL');
  const defaultGeminiModel = VALID_GEMINI_MODELS.includes(envGeminiModel)
    ? envGeminiModel
    : 'gemini-3.1-flash-image';

  const hasGeminiKey = Boolean(getEnv('GEMINI_API_KEY'));
  const hasOpenAIKey = Boolean(getEnv('OPENAI_API_KEY'));
  const hasGeminiGateway = Boolean(getEnv('GOOGLE_GEMINI_BASE_URL') && hasGeminiKey);
  const hasOpenAIGateway = Boolean(getEnv('OPENAI_BASE_URL') && hasOpenAIKey);
  const hasNetlifyGatewayEnv = Boolean(
    getEnv('NETLIFY_AI_GATEWAY_KEY') && getEnv('NETLIFY_AI_GATEWAY_URL')
  );
  const geminiOverriddenByUserEnv = !hasGeminiGateway && hasGeminiKey && hasNetlifyGatewayEnv;

  return jsonResponse({
    ok: true,
    serverProviders: {
      gemini: hasGeminiKey,
      openai: hasOpenAIKey,
      comfyui: Boolean(getEnv('COMFYUI_URL')),
      netlifyGemini: hasGeminiGateway,
      netlifyOpenai: hasOpenAIGateway,
    },
    gatewayStatus: {
      geminiGateway: hasGeminiGateway,
      openaiGateway: hasOpenAIGateway,
      netlifyGatewayDetected: hasNetlifyGatewayEnv,
      geminiOverriddenByUserEnv,
    },
    defaultGeminiModel,
  });
};
