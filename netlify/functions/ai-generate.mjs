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

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const config = {
  path: '/api/ai-generate',
};

export default async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    const { provider, apiKey, prompt, jewelryDataUrl, referenceDataUrl, aspectRatio } = body;

    if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
      return jsonResponse({ error: 'Missing API key' }, 400);
    }

    const cleanKey = apiKey.trim();
    const jewel = parseDataUrl(jewelryDataUrl);
    if (!jewel) {
      return jsonResponse({ error: 'Invalid jewelry image data URL' }, 400);
    }

    if (provider === 'gemini') {
      const parts = [
        { text: prompt || 'Place this exact jewelry piece in a luxury fine-jewelry studio photo.' },
        { inlineData: { mimeType: jewel.mimeType, data: jewel.base64 } },
      ];
      const ref = parseDataUrl(referenceDataUrl);
      if (ref) {
        parts.push({ inlineData: { mimeType: ref.mimeType, data: ref.base64 } });
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(cleanKey)}`;
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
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
        return jsonResponse({ error: 'Gemini response did not include an image' }, 502);
      }

      return jsonResponse({
        imageDataUrl: `data:${imgPart.mimeType || 'image/png'};base64,${imgPart.data}`,
      });
    }

    if (provider === 'openai') {
      const form = new FormData();
      form.append('model', 'gpt-image-1');
      form.append('prompt', prompt || 'Place this exact jewelry piece in a luxury studio photograph.');
      form.append('size', mapAspectToOpenAISize(aspectRatio));

      const jewelBuf = Buffer.from(jewel.base64, 'base64');
      form.append('image', new Blob([jewelBuf], { type: jewel.mimeType }), 'jewelry.png');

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
        return jsonResponse({ imageDataUrl: `data:image/png;base64,${b64}` });
      }
      if (url) {
        return jsonResponse({ imageDataUrl: url });
      }

      return jsonResponse({ error: 'OpenAI response did not include an image' }, 502);
    }

    return jsonResponse({ error: `Unsupported provider: ${provider}` }, 400);
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Unexpected proxy error' }, 500);
  }
};
