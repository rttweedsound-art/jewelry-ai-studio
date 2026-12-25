import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const VALID_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-2.5-flash-image',
];

const VALID_OPENAI_MODELS = ['gpt-image-1', 'gpt-image-1.5'];

const VALID_GEMINI_ASPECT_RATIOS = ['1:1', '9:16', '4:5', '3:4', '4:3', '16:9'];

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

        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            serverProviders: {
              gemini: Boolean((process.env.GEMINI_API_KEY || '').trim()),
              openai: Boolean((process.env.OPENAI_API_KEY || '').trim()),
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
          } = await readJsonBody(req);

          const clientKey = typeof apiKey === 'string' ? apiKey.trim() : '';

          if (action === 'test') {
            if (provider === 'gemini') {
              const cleanKey = clientKey || (process.env.GEMINI_API_KEY || '').trim();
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
              const envModel = (process.env.GEMINI_IMAGE_MODEL || '').trim();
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
                  provider: 'gemini',
                  model: selectedModel,
                  displayName: json?.displayName || selectedModel,
                  usedServerKey: !clientKey,
                })
              );
              return;
            }

            if (provider === 'openai') {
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
              const selectedOpenAIModel = VALID_OPENAI_MODELS.includes(model)
                ? model
                : 'gpt-image-1';
              const apiRes = await fetch(
                `https://api.openai.com/v1/models/${encodeURIComponent(selectedOpenAIModel)}`,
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

          if (provider === 'gemini') {
            const cleanKey = clientKey || (process.env.GEMINI_API_KEY || '').trim();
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
                usedServerKey: !clientKey,
              })
            );
            return;
          }

          if (provider === 'openai') {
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

            const selectedOpenAIModel = VALID_OPENAI_MODELS.includes(model)
              ? model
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

            const apiRes = await fetch('https://api.openai.com/v1/images/edits', {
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
