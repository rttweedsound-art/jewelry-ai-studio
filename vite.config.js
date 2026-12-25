import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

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

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 25 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function validateComfyProxyUrl(rawUrl, allowLocal = true) {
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
      return { ok: false, error: 'Proxy only allows public https:// ComfyUI tunnel URLs' };
    }
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.includes(':') ||
      hostname.startsWith('[') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
    ) {
      return { ok: false, error: 'Proxy blocks localhost and private network hosts' };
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

function aiProxyPlugin() {
  return {
    name: 'atelier-gem-ai-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ai-status', (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        const envGeminiModel = (process.env.GEMINI_IMAGE_MODEL || '').trim();
        const defaultGeminiModel = VALID_GEMINI_MODELS.includes(envGeminiModel)
          ? envGeminiModel
          : 'gemini-3.1-flash-image';

        const hasGeminiKey = Boolean((process.env.GEMINI_API_KEY || '').trim());
        const hasOpenAIKey = Boolean((process.env.OPENAI_API_KEY || '').trim());
        const hasGeminiGateway = Boolean(
          (process.env.GOOGLE_GEMINI_BASE_URL || '').trim() && hasGeminiKey
        );
        const hasOpenAIGateway = Boolean(
          (process.env.OPENAI_BASE_URL || '').trim() && hasOpenAIKey
        );
        const hasNetlifyGatewayEnv = Boolean(
          (process.env.NETLIFY_AI_GATEWAY_KEY || '').trim() &&
            (process.env.NETLIFY_AI_GATEWAY_URL || '').trim()
        );
        const geminiOverriddenByUserEnv =
          !hasGeminiGateway && hasGeminiKey && hasNetlifyGatewayEnv;

        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            serverProviders: {
              gemini: hasGeminiKey,
              openai: hasOpenAIKey,
              comfyui: Boolean((process.env.COMFYUI_URL || '').trim()),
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
          })
        );
      });

      server.middlewares.use('/api/ai-generate', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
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
          } = await readJsonBody(req);

          const clientKey = typeof apiKey === 'string' ? apiKey.trim() : '';

          if (provider === 'comfyui') {
            const rawComfyUrl =
              (typeof comfyUrl === 'string' ? comfyUrl.trim() : '') ||
              (process.env.COMFYUI_URL || '').trim();
            const check = validateComfyProxyUrl(rawComfyUrl, true);
            if (!check.ok) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: check.error }));
              return;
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
                res.statusCode = apiRes.status;
                res.end(JSON.stringify({ error: `ComfyUI returned HTTP ${apiRes.status}` }));
                return;
              }
              if (!ct.includes('application/json')) {
                res.statusCode = 502;
                res.end(
                  JSON.stringify({
                    error: 'ComfyUI tunnel returned non-JSON response (check tunnel status)',
                  })
                );
                return;
              }
              const stats = await apiRes.json().catch(() => ({}));
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  provider: 'comfyui',
                  system_stats: stats,
                  ...summarizeComfyStats(stats),
                })
              );
              return;
            }

            if (action === 'comfy_upload') {
              const parsedImg = parseDataUrl(dataUrl);
              if (!parsedImg) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Invalid image dataUrl for ComfyUI upload' }));
                return;
              }
              const buf = Buffer.from(parsedImg.base64, 'base64');
              const form = new FormData();
              const safeName = String(
                filename || `jewelry_ai.${extFromMime(parsedImg.mimeType)}`
              ).replace(/[^a-zA-Z0-9._-]/g, '_');
              form.append('image', new Blob([buf], { type: parsedImg.mimeType }), safeName);
              form.append('overwrite', 'true');
              const apiRes = await fetch(`${targetUrl}/upload/image`, {
                method: 'POST',
                headers: commonHeaders,
                body: form,
              });
              const json = await apiRes.json().catch(() => ({}));
              if (!apiRes.ok) {
                res.statusCode = apiRes.status;
                res.end(
                  JSON.stringify({
                    error: json?.error || `ComfyUI upload failed (${apiRes.status})`,
                  })
                );
                return;
              }
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  name: json?.name || safeName,
                  subfolder: json?.subfolder || '',
                  type: json?.type || 'input',
                })
              );
              return;
            }

            if (action === 'comfy_queue') {
              if (!workflow || typeof workflow !== 'object' || Array.isArray(workflow)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Invalid ComfyUI workflow object' }));
                return;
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
                res.statusCode = apiRes.status;
                res.end(
                  JSON.stringify({
                    error:
                      formatComfyNodeErrors(json) || `ComfyUI queue error (${apiRes.status})`,
                  })
                );
                return;
              }
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, prompt_id: json?.prompt_id || '' }));
              return;
            }

            if (action === 'comfy_poll') {
              const cleanId = String(promptId || '').trim();
              if (!cleanId) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Missing promptId' }));
                return;
              }
              const apiRes = await fetch(`${targetUrl}/history/${encodeURIComponent(cleanId)}`, {
                method: 'GET',
                headers: commonHeaders,
              });
              if (!apiRes.ok) {
                res.statusCode = apiRes.status;
                res.end(
                  JSON.stringify({ error: `ComfyUI history error (${apiRes.status})` })
                );
                return;
              }
              const hist = await apiRes.json().catch(() => ({}));
              const entry = hist?.[cleanId] || null;
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  completed: Boolean(entry),
                  entry,
                })
              );
              return;
            }

            if (action === 'comfy_view') {
              const cleanFile = String(filename || '').trim();
              if (!cleanFile) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Missing filename' }));
                return;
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
                res.statusCode = apiRes.status;
                res.end(JSON.stringify({ error: `ComfyUI view error (${apiRes.status})` }));
                return;
              }
              const contentType = apiRes.headers.get('content-type') || 'image/png';
              const arrayBuf = await apiRes.arrayBuffer();
              const b64 = Buffer.from(arrayBuf).toString('base64');
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  imageDataUrl: `data:${contentType.split(';')[0]};base64,${b64}`,
                })
              );
              return;
            }

            res.statusCode = 400;
            res.end(JSON.stringify({ error: `Unsupported ComfyUI action: ${action}` }));
            return;
          }

          if (action === 'test') {
            if (provider === 'netlify-gemini' || provider === 'gemini') {
              const isExplicitGateway = provider === 'netlify-gemini';
              const gatewayBase = (process.env.GOOGLE_GEMINI_BASE_URL || '').trim();
              const serverKey = (process.env.GEMINI_API_KEY || '').trim();
              const hasNetlifyGatewayEnv = Boolean((process.env.NETLIFY_AI_GATEWAY_KEY || '').trim());

              let cleanKey = '';
              let baseUrl = 'https://generativelanguage.googleapis.com';
              let usingGateway = false;

              if (isExplicitGateway) {
                if (!gatewayBase || !serverKey) {
                  res.statusCode = 400;
                  res.end(
                    JSON.stringify({
                      error:
                        hasNetlifyGatewayEnv && serverKey
                          ? 'Netlify AI Gateway for Gemini is currently overridden by a manual GEMINI_API_KEY in Netlify Environment Variables. Remove GEMINI_API_KEY from Netlify Environment Variables and redeploy to activate Netlify AI Gateway.'
                          : 'Netlify AI Gateway is not active in this runtime (requires a credit-based Netlify plan with at least one production deploy).',
                    })
                  );
                  return;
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
                  res.statusCode = 400;
                  res.end(
                    JSON.stringify({
                      error:
                        'Missing API key (enter one in Settings or set GEMINI_API_KEY in Netlify Environment Variables)',
                    })
                  );
                  return;
                }
                baseUrl = gatewayBase || 'https://generativelanguage.googleapis.com';
                usingGateway = Boolean(gatewayBase);
              }

              const envModel = (process.env.GEMINI_IMAGE_MODEL || '').trim();
              const selectedModel = VALID_GEMINI_MODELS.includes(model)
                ? model
                : VALID_GEMINI_MODELS.includes(envModel)
                  ? envModel
                  : 'gemini-3.1-flash-image';

              let apiRes;
              let json = {};
              if (usingGateway) {
                const pingUrl = buildGeminiEndpoint(
                  baseUrl,
                  '/models/gemini-3.1-flash-lite:generateContent'
                );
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
                const testUrl = buildGeminiEndpoint(
                  baseUrl,
                  `/models/${encodeURIComponent(selectedModel)}`
                );
                apiRes = await fetch(testUrl, {
                  method: 'GET',
                  headers: { 'x-goog-api-key': cleanKey },
                });
                json = await apiRes.json().catch(() => ({}));
              }

              if (!apiRes.ok) {
                res.statusCode = apiRes.status;
                res.end(
                  JSON.stringify({
                    error: json?.error?.message || `Gemini API error (${apiRes.status})`,
                    status: apiRes.status,
                  })
                );
                return;
              }
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  provider,
                  model: selectedModel,
                  displayName: json?.displayName || selectedModel,
                  usedServerKey: isExplicitGateway || !clientKey,
                  viaNetlifyGateway: usingGateway,
                })
              );
              return;
            }

            if (provider === 'openai') {
              const gatewayBase = (process.env.OPENAI_BASE_URL || '').trim();
              const cleanKey = clientKey || (process.env.OPENAI_API_KEY || '').trim();
              if (!cleanKey) {
                res.statusCode = 400;
                res.end(
                  JSON.stringify({
                    error:
                      'Missing API key (enter one in Settings or set OPENAI_API_KEY in Netlify Environment Variables)',
                  })
                );
                return;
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
                res.statusCode = apiRes.status;
                res.end(
                  JSON.stringify({
                    error: json?.error?.message || `OpenAI API error (${apiRes.status})`,
                    status: apiRes.status,
                  })
                );
                return;
              }
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  ok: true,
                  provider: 'openai',
                  model: selectedOpenAIModel,
                  usedServerKey: !clientKey,
                  viaNetlifyGateway: usingGateway,
                })
              );
              return;
            }

            res.statusCode = 400;
            res.end(JSON.stringify({ error: `Unsupported provider: ${provider}` }));
            return;
          }

          const jewel = parseDataUrl(jewelryDataUrl);
          if (!jewel) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid jewelry image data URL' }));
            return;
          }

          const ref = parseDataUrl(referenceDataUrl);

          if (provider === 'netlify-gemini' || provider === 'gemini') {
            const isExplicitGateway = provider === 'netlify-gemini';
            const gatewayBase = (process.env.GOOGLE_GEMINI_BASE_URL || '').trim();
            const serverKey = (process.env.GEMINI_API_KEY || '').trim();
            const hasNetlifyGatewayEnv = Boolean((process.env.NETLIFY_AI_GATEWAY_KEY || '').trim());

            let cleanKey = '';
            let baseUrl = 'https://generativelanguage.googleapis.com';
            let usingGateway = false;

            if (isExplicitGateway) {
              if (!gatewayBase || !serverKey) {
                res.statusCode = 400;
                res.end(
                  JSON.stringify({
                    error:
                      hasNetlifyGatewayEnv && serverKey
                        ? 'Netlify AI Gateway for Gemini is currently overridden by a manual GEMINI_API_KEY in Netlify Environment Variables. Remove GEMINI_API_KEY from Netlify Environment Variables and redeploy to activate Netlify AI Gateway.'
                        : 'Netlify AI Gateway is not active in this runtime (requires a credit-based Netlify plan with at least one production deploy).',
                  })
                );
                return;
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
                res.statusCode = 400;
                res.end(
                  JSON.stringify({
                    error:
                      'Missing API key (enter one in Settings or set GEMINI_API_KEY / OPENAI_API_KEY in Netlify Environment Variables)',
                  })
                );
                return;
              }
              baseUrl = gatewayBase || 'https://generativelanguage.googleapis.com';
              usingGateway = Boolean(gatewayBase);
            }

            const envModel = (process.env.GEMINI_IMAGE_MODEL || '').trim();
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
            if (
              selectedModel !== 'gemini-2.5-flash-image' &&
              (imageSize === '1K' || imageSize === '2K')
            ) {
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
              res.statusCode = apiRes.status;
              res.end(
                JSON.stringify({
                  error: json?.error?.message || `Gemini API error (${apiRes.status})`,
                  status: apiRes.status,
                })
              );
              return;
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
              res.statusCode = 502;
              res.end(
                JSON.stringify({
                  error: refusalText
                    ? `Gemini did not return an image: ${refusalText}`
                    : 'Gemini response did not include an image',
                })
              );
              return;
            }

            res.statusCode = 200;
            res.end(
              JSON.stringify({
                imageDataUrl: `data:${imgPart.mimeType || 'image/png'};base64,${imgPart.data}`,
                model: selectedModel,
                usedServerKey: isExplicitGateway || !clientKey,
                viaNetlifyGateway: usingGateway,
              })
            );
            return;
          }

          if (provider === 'openai') {
            const gatewayBase = (process.env.OPENAI_BASE_URL || '').trim();
            const cleanKey = clientKey || (process.env.OPENAI_API_KEY || '').trim();
            if (!cleanKey) {
              res.statusCode = 400;
              res.end(
                JSON.stringify({
                  error:
                    'Missing API key (enter one in Settings or set GEMINI_API_KEY / OPENAI_API_KEY in Netlify Environment Variables)',
                })
              );
              return;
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
              res.statusCode = apiRes.status;
              res.end(
                JSON.stringify({
                  error: json?.error?.message || `OpenAI API error (${apiRes.status})`,
                  status: apiRes.status,
                })
              );
              return;
            }

            const b64 = json?.data?.[0]?.b64_json;
            const url = json?.data?.[0]?.url;
            if (b64) {
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  imageDataUrl: `data:image/png;base64,${b64}`,
                  model: selectedOpenAIModel,
                  usedServerKey: !clientKey,
                  viaNetlifyGateway: usingGateway,
                })
              );
              return;
            }
            if (url) {
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  imageDataUrl: url,
                  model: selectedOpenAIModel,
                  usedServerKey: !clientKey,
                  viaNetlifyGateway: usingGateway,
                })
              );
              return;
            }

            res.statusCode = 502;
            res.end(JSON.stringify({ error: 'OpenAI response did not include an image' }));
            return;
          }

          res.statusCode = 400;
          res.end(JSON.stringify({ error: `Unsupported provider: ${provider}` }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err?.message || 'Unexpected proxy error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), aiProxyPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
});
