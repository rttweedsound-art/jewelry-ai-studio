const VALID_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-2.5-flash-image',
];

const VALID_OPENAI_MODELS = ['gpt-image-2', 'gpt-image-1', 'gpt-image-1.5'];

const VALID_GEMINI_ASPECT_RATIOS = ['1:1', '9:16', '4:5', '3:4', '4:3', '16:9'];

function buildGeminiEndpoint(baseUrl, pathAfterV1Beta) {
  const cleanBase = String(baseUrl || 'https://generativelanguage.googleapis.com')
    .trim()
    .replace(/\/+$/, '');
  const withVersion = cleanBase.endsWith('/v1beta') ? cleanBase : `${cleanBase}/v1beta`;
  return `${withVersion}${pathAfterV1Beta.startsWith('/') ? pathAfterV1Beta : `/${pathAfterV1Beta}`}`;
}

function buildOpenAIEndpoint(baseUrl, pathAfterV1) {
  const cleanBase = String(baseUrl || 'https://api.openai.com/v1')
    .trim()
    .replace(/\/+$/, '');
  const withVersion = cleanBase.endsWith('/v1') ? cleanBase : `${cleanBase}/v1`;
  return `${withVersion}${pathAfterV1.startsWith('/') ? pathAfterV1 : `/${pathAfterV1}`}`;
}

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

function validateComfyProxyUrl(rawUrl, allowLocal = false) {
  const input = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!input) return { ok: false, error: 'Missing ComfyUI server URL' };
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return { ok: false, error: 'Invalid ComfyUI server URL' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials in ComfyUI URL are not allowed' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname.startsWith('169.254.')) {
    return { ok: false, error: 'Metadata IP addresses are blocked' };
  }
  if (!allowLocal) {
    if (parsed.protocol !== 'https:') {
      return {
        ok: false,
        error:
          'Netlify proxy only allows public https:// ComfyUI tunnel URLs (use Cloudflare Tunnel or connect directly from browser for local http://)',
      };
    }
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.includes(':') ||
      hostname.startsWith('[') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
    ) {
      return {
        ok: false,
        error:
          'Netlify proxy blocks localhost, raw IP literals, and private network hosts for security. Use a public HTTPS tunnel domain (e.g. *.trycloudflare.com).',
      };
    }
  } else {
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'ComfyUI URL must use http:// or https://' };
    }
    if (parsed.protocol === 'http:' && hostname !== '127.0.0.1' && hostname !== 'localhost') {
      return {
        ok: false,
        error: 'Dev proxy only allows http:// for localhost / 127.0.0.1, or public https:// URLs',
      };
    }
  }
  parsed.hash = '';
  parsed.search = '';
  return { ok: true, url: parsed.toString().replace(/\/+$/, '') };
}

function summarizeComfyStats(stats) {
  const version = stats?.system?.comfyui_version || stats?.system?.version || 'ComfyUI';
  const dev = Array.isArray(stats?.devices) ? stats.devices[0] : null;
  const gpuName = dev?.name || dev?.type || 'Remote GPU';
  const vramGb =
    typeof dev?.vram_total === 'number' && dev.vram_total > 0
      ? Number((dev.vram_total / (1024 * 1024 * 1024)).toFixed(1))
      : null;
  return { comfyVersion: version, gpuName, vramGb };
}

function formatComfyNodeErrors(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const parts = [];
  if (payload.error?.message) parts.push(payload.error.message);
  else if (typeof payload.error === 'string') parts.push(payload.error);
  if (payload.node_errors && typeof payload.node_errors === 'object') {
    for (const [nodeId, errObj] of Object.entries(payload.node_errors)) {
      const classType = errObj?.class_type || `Node ${nodeId}`;
      const details = (errObj?.errors || [])
        .map((e) => e?.message || e?.details || JSON.stringify(e))
        .filter(Boolean)
        .join('; ');
      if (details) parts.push(`${classType} (#${nodeId}): ${details}`);
    }
  }
  return parts.join(' | ').slice(0, 420);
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
      comfyUrl,
      dataUrl,
      filename,
      workflow,
      clientId,
      promptId,
      subfolder,
      type,
    } = body;

    const clientKey = typeof apiKey === 'string' ? apiKey.trim() : '';

    // ComfyUI step proxy actions (SSRF-guarded to public HTTPS tunnels on Netlify)
    if (provider === 'comfyui') {
      const rawComfyUrl = (typeof comfyUrl === 'string' ? comfyUrl.trim() : '') || getEnv('COMFYUI_URL');
      const check = validateComfyProxyUrl(rawComfyUrl, false);
      if (!check.ok) {
        return jsonResponse({ error: check.error }, 400);
      }
      const targetUrl = check.url;
      const commonHeaders = { 'ngrok-skip-browser-warning': 'true' };

      if (action === 'test' || action === 'comfy_test') {
        const apiRes = await fetch(`${targetUrl}/system_stats`, {
          method: 'GET',
          headers: commonHeaders,
        });
        const ct = apiRes.headers.get('content-type') || '';
        if (!apiRes.ok) {
          return jsonResponse({ error: `ComfyUI returned HTTP ${apiRes.status}` }, apiRes.status);
        }
        if (!ct.includes('application/json')) {
          return jsonResponse(
            { error: 'ComfyUI tunnel returned non-JSON response (check tunnel status)' },
            502
          );
        }
        const stats = await apiRes.json().catch(() => ({}));
        return jsonResponse({
          ok: true,
          provider: 'comfyui',
          system_stats: stats,
          ...summarizeComfyStats(stats),
        });
      }

      if (action === 'comfy_upload') {
        const parsedImg = parseDataUrl(dataUrl);
        if (!parsedImg) {
          return jsonResponse({ error: 'Invalid image dataUrl for ComfyUI upload' }, 400);
        }
        const buf = Buffer.from(parsedImg.base64, 'base64');
        const form = new FormData();
        const safeName = String(filename || `jewelry_ai.${extFromMime(parsedImg.mimeType)}`).replace(
          /[^a-zA-Z0-9._-]/g,
          '_'
        );
        form.append('image', new Blob([buf], { type: parsedImg.mimeType }), safeName);
        form.append('overwrite', 'true');
        const apiRes = await fetch(`${targetUrl}/upload/image`, {
          method: 'POST',
          headers: commonHeaders,
          body: form,
        });
        const json = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          return jsonResponse(
            { error: json?.error || `ComfyUI upload failed (${apiRes.status})` },
            apiRes.status
          );
        }
        return jsonResponse({
          ok: true,
          name: json?.name || safeName,
          subfolder: json?.subfolder || '',
          type: json?.type || 'input',
        });
      }

      if (action === 'comfy_queue') {
        if (!workflow || typeof workflow !== 'object' || Array.isArray(workflow)) {
          return jsonResponse({ error: 'Invalid ComfyUI workflow object' }, 400);
        }
        const apiRes = await fetch(`${targetUrl}/prompt`, {
          method: 'POST',
          headers: { ...commonHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: workflow,
            client_id: String(clientId || `jewelry-ai-${Date.now()}`),
          }),
        });
        const json = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          return jsonResponse(
            { error: formatComfyNodeErrors(json) || `ComfyUI queue error (${apiRes.status})` },
            apiRes.status
          );
        }
        return jsonResponse({
          ok: true,
          prompt_id: json?.prompt_id || '',
        });
      }

      if (action === 'comfy_poll') {
        const cleanId = String(promptId || '').trim();
        if (!cleanId) {
          return jsonResponse({ error: 'Missing promptId' }, 400);
        }
        const apiRes = await fetch(`${targetUrl}/history/${encodeURIComponent(cleanId)}`, {
          method: 'GET',
          headers: commonHeaders,
        });
        if (!apiRes.ok) {
          return jsonResponse({ error: `ComfyUI history error (${apiRes.status})` }, apiRes.status);
        }
        const hist = await apiRes.json().catch(() => ({}));
        const entry = hist?.[cleanId] || null;
        return jsonResponse({
          ok: true,
          completed: Boolean(entry),
          entry,
        });
      }

      if (action === 'comfy_view') {
        const cleanFile = String(filename || '').trim();
        if (!cleanFile) {
          return jsonResponse({ error: 'Missing filename' }, 400);
        }
        const params = new URLSearchParams({
          filename: cleanFile,
          subfolder: String(subfolder || ''),
          type: String(type || 'output'),
        });
        const apiRes = await fetch(`${targetUrl}/view?${params.toString()}`, {
          method: 'GET',
          headers: commonHeaders,
        });
        if (!apiRes.ok) {
          return jsonResponse({ error: `ComfyUI view error (${apiRes.status})` }, apiRes.status);
        }
        const contentType = apiRes.headers.get('content-type') || 'image/png';
        const arrayBuf = await apiRes.arrayBuffer();
        const b64 = Buffer.from(arrayBuf).toString('base64');
        return jsonResponse({
          ok: true,
          imageDataUrl: `data:${contentType.split(';')[0]};base64,${b64}`,
        });
      }

      return jsonResponse({ error: `Unsupported ComfyUI action: ${action}` }, 400);
    }

    // Zero-cost connection test endpoint
    if (action === 'test') {
      if (provider === 'netlify-gemini' || provider === 'gemini') {
        const isExplicitGateway = provider === 'netlify-gemini';
        const gatewayBase = getEnv('GOOGLE_GEMINI_BASE_URL');
        const serverKey = getEnv('GEMINI_API_KEY');
        const hasNetlifyGatewayEnv = Boolean(getEnv('NETLIFY_AI_GATEWAY_KEY'));

        let cleanKey = '';
        let baseUrl = 'https://generativelanguage.googleapis.com';
        let usingGateway = false;

        if (isExplicitGateway) {
          // Always ignore clientKey so stale browser Free-Tier keys never override Netlify AI Gateway
          if (!gatewayBase || !serverKey) {
            if (hasNetlifyGatewayEnv && serverKey) {
              return jsonResponse(
                {
                  error:
                    'Netlify AI Gateway for Gemini is currently overridden by a manual GEMINI_API_KEY in Netlify Environment Variables. Remove GEMINI_API_KEY from Netlify Environment Variables and redeploy to activate Netlify AI Gateway.',
                },
                400
              );
            }
            return jsonResponse(
              {
                error:
                  'Netlify AI Gateway is not active in this runtime (requires a credit-based Netlify plan with at least one production deploy).',
              },
              400
            );
          }
          cleanKey = serverKey;
          baseUrl = gatewayBase;
          usingGateway = true;
        } else if (clientKey) {
          cleanKey = clientKey;
          baseUrl = 'https://generativelanguage.googleapis.com';
          usingGateway = false;
        } else {
          cleanKey = serverKey;
          if (!cleanKey) {
            return jsonResponse(
              {
                error:
                  'Missing API key (enter one in Settings or set GEMINI_API_KEY in Netlify Environment Variables)',
              },
              400
            );
          }
          baseUrl = gatewayBase || 'https://generativelanguage.googleapis.com';
          usingGateway = Boolean(gatewayBase);
        }

        const envModel = getEnv('GEMINI_IMAGE_MODEL');
        const selectedModel = VALID_GEMINI_MODELS.includes(model)
          ? model
          : VALID_GEMINI_MODELS.includes(envModel)
            ? envModel
            : 'gemini-3.1-flash-image';

        let apiRes;
        let json = {};
        if (usingGateway) {
          // Netlify AI Gateway blocks GET /models metadata (HTTP 403); use minimal 1-token POST ping instead
          const pingUrl = buildGeminiEndpoint(baseUrl, '/models/gemini-3.1-flash-lite:generateContent');
          apiRes = await fetch(pingUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': cleanKey,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'ok' }] }],
              generationConfig: { maxOutputTokens: 1 },
            }),
          });
          json = await apiRes.json().catch(() => ({}));
        } else {
          const testUrl = buildGeminiEndpoint(baseUrl, `/models/${encodeURIComponent(selectedModel)}`);
          apiRes = await fetch(testUrl, {
            method: 'GET',
            headers: { 'x-goog-api-key': cleanKey },
          });
          json = await apiRes.json().catch(() => ({}));
        }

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
          provider,
          model: selectedModel,
          displayName: json?.displayName || selectedModel,
          usedServerKey: isExplicitGateway || !clientKey,
          viaNetlifyGateway: usingGateway,
        });
      }

      if (provider === 'openai') {
        const gatewayBase = getEnv('OPENAI_BASE_URL');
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
        const usingGateway = !clientKey && Boolean(gatewayBase);
        const baseUrl = usingGateway ? gatewayBase : 'https://api.openai.com/v1';
        const selectedOpenAIModel = VALID_OPENAI_MODELS.includes(model)
          ? model
          : usingGateway
            ? 'gpt-image-2'
            : 'gpt-image-1';
        const apiRes = await fetch(
          buildOpenAIEndpoint(baseUrl, `/models/${encodeURIComponent(selectedOpenAIModel)}`),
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
          viaNetlifyGateway: usingGateway,
        });
      }

      return jsonResponse({ error: `Unsupported provider: ${provider}` }, 400);
    }

    const jewel = parseDataUrl(jewelryDataUrl);
    if (!jewel) {
      return jsonResponse({ error: 'Invalid jewelry image data URL' }, 400);
    }

    const ref = parseDataUrl(referenceDataUrl);

    if (provider === 'netlify-gemini' || provider === 'gemini') {
      const isExplicitGateway = provider === 'netlify-gemini';
      const gatewayBase = getEnv('GOOGLE_GEMINI_BASE_URL');
      const serverKey = getEnv('GEMINI_API_KEY');
      const hasNetlifyGatewayEnv = Boolean(getEnv('NETLIFY_AI_GATEWAY_KEY'));

      let cleanKey = '';
      let baseUrl = 'https://generativelanguage.googleapis.com';
      let usingGateway = false;

      if (isExplicitGateway) {
        if (!gatewayBase || !serverKey) {
          if (hasNetlifyGatewayEnv && serverKey) {
            return jsonResponse(
              {
                error:
                  'Netlify AI Gateway for Gemini is currently overridden by a manual GEMINI_API_KEY in Netlify Environment Variables. Remove GEMINI_API_KEY from Netlify Environment Variables and redeploy to activate Netlify AI Gateway.',
              },
              400
            );
          }
          return jsonResponse(
            {
              error:
                'Netlify AI Gateway is not active in this runtime (requires a credit-based Netlify plan with at least one production deploy).',
            },
            400
          );
        }
        cleanKey = serverKey;
        baseUrl = gatewayBase;
        usingGateway = true;
      } else if (clientKey) {
        cleanKey = clientKey;
        baseUrl = 'https://generativelanguage.googleapis.com';
        usingGateway = false;
      } else {
        cleanKey = serverKey;
        if (!cleanKey) {
          return jsonResponse(
            {
              error:
                'Missing API key (enter one in Settings or set GEMINI_API_KEY / OPENAI_API_KEY in Netlify Environment Variables)',
            },
            400
          );
        }
        baseUrl = gatewayBase || 'https://generativelanguage.googleapis.com';
        usingGateway = Boolean(gatewayBase);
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

      const endpoint = buildGeminiEndpoint(
        baseUrl,
        `/models/${encodeURIComponent(selectedModel)}:generateContent`
      );
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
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
        usedServerKey: isExplicitGateway || !clientKey,
        viaNetlifyGateway: usingGateway,
      });
    }

    if (provider === 'openai') {
      const gatewayBase = getEnv('OPENAI_BASE_URL');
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
      const usingGateway = !clientKey && Boolean(gatewayBase);
      const baseUrl = usingGateway ? gatewayBase : 'https://api.openai.com/v1';

      const selectedOpenAIModel = VALID_OPENAI_MODELS.includes(model)
        ? model
        : usingGateway
          ? 'gpt-image-2'
          : 'gpt-image-1';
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

      const apiRes = await fetch(buildOpenAIEndpoint(baseUrl, '/images/edits'), {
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
          viaNetlifyGateway: usingGateway,
        });
      }
      if (url) {
        return jsonResponse({
          imageDataUrl: url,
          model: selectedOpenAIModel,
          usedServerKey: !clientKey,
          viaNetlifyGateway: usingGateway,
        });
      }

      return jsonResponse({ error: 'OpenAI response did not include an image' }, 502);
    }

    return jsonResponse({ error: `Unsupported provider: ${provider}` }, 400);
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Unexpected proxy error' }, 500);
  }
};
