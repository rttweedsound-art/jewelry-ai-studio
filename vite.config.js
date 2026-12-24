import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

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
      server.middlewares.use('/api/ai-generate', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const { provider, apiKey, prompt, jewelryDataUrl, referenceDataUrl, aspectRatio } =
            await readJsonBody(req);

          if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Missing API key' }));
            return;
          }

          const cleanKey = apiKey.trim();
          const jewel = parseDataUrl(jewelryDataUrl);
          if (!jewel) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid jewelry image data URL' }));
            return;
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
              res.statusCode = 502;
              res.end(JSON.stringify({ error: 'Gemini response did not include an image' }));
              return;
            }

            res.statusCode = 200;
            res.end(
              JSON.stringify({
                imageDataUrl: `data:${imgPart.mimeType || 'image/png'};base64,${imgPart.data}`,
              })
            );
            return;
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
              res.end(JSON.stringify({ imageDataUrl: `data:image/png;base64,${b64}` }));
              return;
            }
            if (url) {
              res.statusCode = 200;
              res.end(JSON.stringify({ imageDataUrl: url }));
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
