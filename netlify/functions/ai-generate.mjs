const VALID_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-2.5-flash-image',
];

const VALID_OPENAI_MODELS = ['gpt-image-1', 'gpt-image-1.5'];

const VALID_GEMINI_ASPECT_RATIOS = ['1:1', '9:16', '4:5', '3:4', '4:3', '16:9'];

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

function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function mapAspectToOpenAISize(aspectRatio) {
  if (aspectRatio === '9:16' || aspectRatio === '4:5') return '1024x1536';
  if (aspectRatio === '16:9') return '1536x1024';
  return '1024x1024';
}

function extFromMime(mimeType) {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

function extractGeminiText(json) {
  const texts = [];
  for (const c of json?.candidates || []) {
    for (const p of c?.content?.parts || []) {
      if (typeof p?.text === 'string' && p.text.trim()) {
        texts.push(p.text.trim());
      }
    }
  }
  return texts.join(' ').slice(0, 220);
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export default async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    const {
      action,
      provider,
      apiKey,
      model,
      prompt,
      jewelryDataUrl,
      referenceDataUrl,
      aspectRatio,
      imageSize,
    } = body;

    const clientKey = typeof apiKey === 'string' ? apiKey.trim() : '';

    // Zero-cost connection test endpoint
    if (action === 'test') {
      if (provider === 'gemini') {
        const cleanKey = clientKey || getEnv('GEMINI_API_KEY');
        if (!cleanKey) {
          return jsonResponse(
            {
              error:
                'Missing API key (enter one in Settings or set GEMINI_API_KEY in Netlify Environment Variables)',
            },
            400
          );
        }
        const envModel = getEnv('GEMINI_IMAGE_MODEL');
        const selectedModel = VALID_GEMINI_MODELS.includes(model)
          ? model
          : VALID_GEMINI_MODELS.includes(envModel)
            ? envModel
            : 'gemini-3.1-flash-image';

        const testUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}`;
        const apiRes = await fetch(testUrl, {
          method: 'GET',
          headers: { 'x-goog-api-key': cleanKey },
        });
        const json = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          return jsonResponse(
            {
              error: json?.error?.message || `Gemini API error (${apiRes.status})`,
              status: apiRes.status,
            },
            apiRes.status
          );
        }
        return jsonResponse({
          ok: true,
          provider: 'gemini',
          model: selectedModel,
          displayName: json?.displayName || selectedModel,
          usedServerKey: !clientKey,
        });
      }

      if (provider === 'openai') {
        const cleanKey = clientKey || getEnv('OPENAI_API_KEY');
        if (!cleanKey) {
          return jsonResponse(
            {
              error:
                'Missing API key (enter one in Settings or set OPENAI_API_KEY in Netlify Environment Variables)',
            },
            400
          );
        }
        const selectedOpenAIModel = VALID_OPENAI_MODELS.includes(model) ? model : 'gpt-image-1';
        const apiRes = await fetch(
          `https://api.openai.com/v1/models/${encodeURIComponent(selectedOpenAIModel)}`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${cleanKey}` },
          }
        );
        const json = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          return jsonResponse(
            {
              error: json?.error?.message || `OpenAI API error (${apiRes.status})`,
              status: apiRes.status,
            },
            apiRes.status
          );
        }
        return jsonResponse({
          ok: true,
          provider: 'openai',
          model: selectedOpenAIModel,
          usedServerKey: !clientKey,
        });
      }

      return jsonResponse({ error: `Unsupported provider: ${provider}` }, 400);
    }

    const jewel = parseDataUrl(jewelryDataUrl);
    if (!jewel) {
      return jsonResponse({ error: 'Invalid jewelry image data URL' }, 400);
    }

    const ref = parseDataUrl(referenceDataUrl);

    if (provider === 'gemini') {
      const cleanKey = clientKey || getEnv('GEMINI_API_KEY');
      if (!cleanKey) {
        return jsonResponse(
          {
            error:
              'Missing API key (enter one in Settings or set GEMINI_API_KEY / OPENAI_API_KEY in Netlify Environment Variables)',
          },
          400
        );
      }

      const envModel = getEnv('GEMINI_IMAGE_MODEL');
      const selectedModel = VALID_GEMINI_MODELS.includes(model)
        ? model
        : VALID_GEMINI_MODELS.includes(envModel)
          ? envModel
          : 'gemini-3.1-flash-image';

      const parts = [
        {
          text:
            prompt ||
            'Generate a brand-new photorealistic editorial photograph combining Image 1 (jewelry) naturally onto Image 2 (model/scene). Do not return Image 1 unmodified.',
        },
        { inlineData: { mimeType: jewel.mimeType, data: jewel.base64 } },
      ];
      if (ref) {
        parts.push({ inlineData: { mimeType: ref.mimeType, data: ref.base64 } });
      }

      const imageConfig = {};
      if (VALID_GEMINI_ASPECT_RATIOS.includes(aspectRatio)) {
        imageConfig.aspectRatio = aspectRatio;
      }
      if (selectedModel !== 'gemini-2.5-flash-image' && (imageSize === '1K' || imageSize === '2K')) {
        imageConfig.imageSize = imageSize;
      }

      const generationConfig = {
        responseModalities: ['TEXT', 'IMAGE'],
      };
      if (Object.keys(imageConfig).length > 0) {
        generationConfig.imageConfig = imageConfig;
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`;
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig,
        }),
      });

      const json = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return jsonResponse(
          {
            error: json?.error?.message || `Gemini API error (${apiRes.status})`,
            status: apiRes.status,
          },
          apiRes.status
        );
      }

      const candidates = json?.candidates || [];
      let imgPart = null;
      for (const c of candidates) {
        for (const p of c?.content?.parts || []) {
          if (p?.inlineData?.data) {
            imgPart = p.inlineData;
            break;
          }
        }
        if (imgPart) break;
      }

      if (!imgPart) {
        const refusalText = extractGeminiText(json);
        return jsonResponse(
          {
            error: refusalText
              ? `Gemini did not return an image: ${refusalText}`
              : 'Gemini response did not include an image',
          },
          502
        );
      }

      return jsonResponse({
        imageDataUrl: `data:${imgPart.mimeType || 'image/png'};base64,${imgPart.data}`,
        model: selectedModel,
        usedServerKey: !clientKey,
      });
    }

    if (provider === 'openai') {
      const cleanKey = clientKey || getEnv('OPENAI_API_KEY');
      if (!cleanKey) {
        return jsonResponse(
          {
            error:
              'Missing API key (enter one in Settings or set GEMINI_API_KEY / OPENAI_API_KEY in Netlify Environment Variables)',
          },
          400
        );
      }

      const selectedOpenAIModel = VALID_OPENAI_MODELS.includes(model) ? model : 'gpt-image-1';
      const form = new FormData();
      form.append('model', selectedOpenAIModel);
      form.append(
        'prompt',
        prompt ||
          'Generate a brand-new photorealistic editorial photograph combining the jewelry piece naturally onto the model/scene.'
      );
      form.append('size', mapAspectToOpenAISize(aspectRatio));
      form.append('quality', 'high');
      form.append('input_fidelity', 'high');

      const jewelBuf = Buffer.from(jewel.base64, 'base64');
      if (ref) {
        const refBuf = Buffer.from(ref.base64, 'base64');
        form.append(
          'image[]',
          new Blob([jewelBuf], { type: jewel.mimeType }),
          `jewelry.${extFromMime(jewel.mimeType)}`
        );
        form.append(
          'image[]',
          new Blob([refBuf], { type: ref.mimeType }),
          `reference.${extFromMime(ref.mimeType)}`
        );
      } else {
        form.append(
          'image',
          new Blob([jewelBuf], { type: jewel.mimeType }),
          `jewelry.${extFromMime(jewel.mimeType)}`
        );
      }

      const apiRes = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${cleanKey}` },
        body: form,
      });

      const json = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return jsonResponse(
          {
            error: json?.error?.message || `OpenAI API error (${apiRes.status})`,
            status: apiRes.status,
          },
          apiRes.status
        );
      }

      const b64 = json?.data?.[0]?.b64_json;
      const url = json?.data?.[0]?.url;
      if (b64) {
        return jsonResponse({
          imageDataUrl: `data:image/png;base64,${b64}`,
          model: selectedOpenAIModel,
          usedServerKey: !clientKey,
        });
      }
      if (url) {
        return jsonResponse({
          imageDataUrl: url,
          model: selectedOpenAIModel,
          usedServerKey: !clientKey,
        });
      }

      return jsonResponse({ error: 'OpenAI response did not include an image' }, 502);
    }

    return jsonResponse({ error: `Unsupported provider: ${provider}` }, 400);
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Unexpected proxy error' }, 500);
  }
};
