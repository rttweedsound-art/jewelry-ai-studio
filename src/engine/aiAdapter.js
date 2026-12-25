import { COMFY_PRESETS } from './comfyAdapter';

export const GEMINI_MODELS = [
  {
    id: 'gemini-3.1-flash-image',
    label: 'Nano Banana 2 (Gemini 3.1 Flash)',
    shortLabel: 'Gemini 3.1 Flash',
    recommended: true,
    descTh: 'แนะนำ — เร็ว คมชัด รองรับ 1K/2K และสัดส่วนภาพครบ',
    descEn: 'Recommended — Fast, crisp, supports 1K/2K & exact aspect ratios',
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Nano Banana 2 Lite (ประหยัดเครดิต)',
    shortLabel: 'Gemini 3.1 Lite',
    recommended: false,
    descTh: 'ประหยัดเครดิตที่สุด เหมาะสำหรับทดลองสวมใส่หลายมุมอย่างรวดเร็ว',
    descEn: 'Lowest credit cost — great for fast jewelry try-on iterations',
  },
  {
    id: 'gemini-3-pro-image',
    label: 'Nano Banana Pro (Gemini 3 Pro)',
    shortLabel: 'Gemini 3 Pro',
    recommended: false,
    descTh: 'เน้นความแม่นยำสูงสุดสำหรับรายละเอียดเพชร หนามเตย และแสงเงา',
    descEn: 'Highest reasoning fidelity for fine prongs, pavé stones & lighting',
  },
  {
    id: 'gemini-nano-banana-3',
    label: 'Nano Banana 3',
    shortLabel: 'Nano Banana 3',
    recommended: false,
    descTh: 'รุ่นใหม่ล่าสุด คงรูปทรงเครื่องประดับและสวมใส่บนตัวแบบได้เนียน',
    descEn: 'Latest flagship image editing & multi-reference consistency',
  },
  {
    id: 'gemini-2.5-flash-image',
    label: 'Nano Banana Classic (Gemini 2.5 Flash)',
    shortLabel: 'Gemini 2.5 Flash',
    recommended: false,
    descTh: 'รุ่นคลาสสิก ต้นทุนประหยัด (ความละเอียดมาตรฐาน 1K)',
    descEn: 'Legacy fast model at lower cost (standard 1K output)',
  },
];

export const OPENAI_MODELS = [
  {
    id: 'gpt-image-2',
    label: 'GPT Image 2 (Netlify Gateway)',
    shortLabel: 'GPT Image 2',
    recommended: true,
    descTh: 'รุ่นใหม่ล่าสุดสำหรับแก้ไขและสวมใส่เครื่องประดับความคมชัดสูง',
    descEn: 'Latest OpenAI image editing model on Netlify AI Gateway',
  },
  {
    id: 'gpt-image-1',
    label: 'GPT Image 1 (High Fidelity)',
    shortLabel: 'GPT Image 1',
    recommended: false,
    descTh: 'ส่งทั้งภาพเครื่องประดับและภาพต้นแบบพร้อม input_fidelity=high',
    descEn: 'Dual-image edit with high input fidelity',
  },
  {
    id: 'gpt-image-1.5',
    label: 'GPT Image 1.5',
    shortLabel: 'GPT Image 1.5',
    recommended: false,
    descTh: 'รุ่นอัปเกรดสำหรับงานแก้ไขและสวมใส่รายละเอียดสูง',
    descEn: 'Upgraded precision image editing model',
  },
];

export function getModelShortLabel(provider, modelId) {
  if (provider === 'netlify-gemini') {
    const sub = GEMINI_MODELS.find((m) => m.id === modelId)?.shortLabel || 'Gemini AI';
    return `Netlify · ${sub}`;
  }
  if (provider === 'gemini') {
    return GEMINI_MODELS.find((m) => m.id === modelId)?.shortLabel || 'Gemini AI';
  }
  if (provider === 'openai') {
    return OPENAI_MODELS.find((m) => m.id === modelId)?.shortLabel || 'OpenAI Image';
  }
  if (provider === 'comfyui') {
    return COMFY_PRESETS.find((p) => p.id === modelId)?.shortLabel || 'ComfyUI Local';
  }
  return 'Instant 2D';
}

async function parseApiJson(res) {
  const raw = await res.text().catch(() => '');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      `Server returned non-JSON response (HTTP ${res.status}) — please ensure Netlify Functions are deployed`
    );
  }
}

export async function fetchAIStatus() {
  try {
    const res = await fetch('/api/ai-status', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Non-JSON response');
    }
    const data = await res.json();
    if (!data || typeof data !== 'object' || !data.serverProviders) {
      throw new Error('Invalid status payload');
    }
    return {
      endpointReachable: true,
      serverProviders: {
        gemini: Boolean(data.serverProviders.gemini),
        openai: Boolean(data.serverProviders.openai),
        comfyui: Boolean(data.serverProviders.comfyui),
        netlifyGemini: Boolean(data.serverProviders.netlifyGemini),
        netlifyOpenai: Boolean(data.serverProviders.netlifyOpenai),
      },
      gatewayStatus: {
        geminiGateway: Boolean(data.gatewayStatus?.geminiGateway),
        openaiGateway: Boolean(data.gatewayStatus?.openaiGateway),
        netlifyGatewayDetected: Boolean(data.gatewayStatus?.netlifyGatewayDetected),
        geminiOverriddenByUserEnv: Boolean(data.gatewayStatus?.geminiOverriddenByUserEnv),
      },
      defaultGeminiModel: data.defaultGeminiModel || 'gemini-3.1-flash-image',
    };
  } catch {
    return {
      endpointReachable: false,
      serverProviders: {
        gemini: false,
        openai: false,
        comfyui: false,
        netlifyGemini: false,
        netlifyOpenai: false,
      },
      gatewayStatus: {
        geminiGateway: false,
        openaiGateway: false,
        netlifyGatewayDetected: false,
        geminiOverriddenByUserEnv: false,
      },
      defaultGeminiModel: 'gemini-3.1-flash-image',
    };
  }
}

export async function testAIConnection({ provider, apiKey, model }) {
  const res = await fetch('/api/ai-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'test',
      provider,
      apiKey,
      model,
    }),
  });
  const data = await parseApiJson(res);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export function buildJewelryPrompt({
  mode,
  gender = 'female',
  placement = 'ear',
  sceneId = 'studio-white',
  formatRatio = '1:1',
  hoopThroughLobe = true,
  pieceLabel = 'fine jewelry piece',
}) {
  const sceneDescriptions = {
    'studio-white':
      'resting naturally on the clean minimalist warm alabaster matte pedestal from Image 2 in a luxury cyclorama studio with crisp softbox lighting and gentle contact shadow',
    'bust-stand':
      'draped naturally with realistic 3D gravity over the minimalist matte white porcelain jewelry neck bust stand from Image 2, curving gently behind the sides of the bust with soft directional shadow',
    'ear-stand':
      'mounted cleanly on the sculpted matte white ceramic ear display block from Image 2, with realistic piercing insertion shadow and balanced studio lighting',
    'elegant-black':
      'resting naturally on the satin-matte black obsidian stone plinth from Image 2 under a moody warm directional spotlight with delicate surface reflection and deep contact AO shadow',
    marble:
      'resting on the polished white Carrara marble from Image 2 with subtle warm veining, realistic contact shadow, and soft sunlit architectural window shadows',
    'skin-tones':
      'resting naturally on the sculpted warm sandstone and draped champagne silk surface from Image 2 in diffused editorial studio light',
    nature:
      'resting on the honed warm travertine stone from Image 2 with delicate sunlit olive-leaf shadow patterns and golden-hour botanical depth',
  };

  const placementInstructions = {
    hand: [
      `Re-orient and fit the exact ring (${pieceLabel}) from Image 1 in authentic 3D perspective around the ring finger of the hand in Image 2.`,
      `Wrap the ring band snugly around the finger circumference so the back/underside shank is completely occluded behind the finger.`,
      `Only the top gemstone head, prongs, and front curving pavé/metal shoulders sit flush against the upper skin surface.`,
      `Add realistic subtle skin contact compression along the band edges, natural cast shadow on the skin beneath and beside the stone, and warm skin-tone reflections in the polished metal.`,
      `DO NOT paste a flat circular ring on top of the finger; re-render the ring worn in true 3D around the finger anatomy.`,
    ].join(' '),
    ear: hoopThroughLobe
      ? `Fit the exact earring (${pieceLabel}) from Image 1 worn naturally on the bare earlobe in Image 2, with the post/hoop passing seamlessly through the piercing hole, rear arc occluded behind the earlobe, realistic piercing contact shadow, and matched skin-tone lighting.`
      : `Fit the exact earring (${pieceLabel}) from Image 1 worn flush and naturally on the bare earlobe in Image 2 with realistic contact shadow, proper scale, and matched lighting.`,
    neck: `Drape the exact necklace (${pieceLabel}) from Image 1 naturally across the hollow collarbone and bare neckline in Image 2, curving smoothly behind both sides of the neck with realistic gravity, chain tension, skin shadows, and specular reflections.`,
    wrist: `Wrap the exact bracelet/bangle (${pieceLabel}) from Image 1 in authentic 3D perspective around the bare wrist in Image 2, completely occluding the rear underside arc behind the arm with soft contact shadow and natural metallic reflections matching the scene light.`,
  };

  if (mode === 'model') {
    const modelDesc =
      gender === 'male'
        ? 'the male model hand/portrait in Image 2'
        : 'the female model hand/portrait in Image 2';
    return [
      `Image 1 is the exact ${pieceLabel} jewelry product photo. Image 2 is the target editorial model photograph.`,
      `${placementInstructions[placement] || placementInstructions.ear}`,
      `Preserve the exact skin pose, background, lighting direction, and composition of ${modelDesc}.`,
      `Preserve every diamond facet, prong count, gemstone shape, pavé detail, proportion, and exact metal tone from Image 1 identically.`,
      `Macro haute joaillerie campaign photography, crisp natural depth of field, authentic skin texture, ${formatRatio} composition.`,
      `Generate a brand-new photorealistic editorial photograph combining Image 1 onto Image 2. Do not return Image 1 unmodified. Zero text, watermarks, or extra jewelry.`,
    ].join(' ');
  }

  return [
    `Image 1 is the exact ${pieceLabel} jewelry product photo. Image 2 is the target luxury studio backdrop.`,
    `Place the exact jewelry piece from Image 1 ${sceneDescriptions[sceneId] || sceneDescriptions['studio-white']}.`,
    `Preserve exact shape, metal tone, prongs, gemstones, and craftsmanship from Image 1 identically.`,
    `Macro studio lens clarity, realistic 3D contact shadows, natural ambient light wrap, ${formatRatio} composition.`,
    `Generate a brand-new photorealistic editorial photograph combining Image 1 onto Image 2. Do not return Image 1 unmodified. Zero text, watermarks, or extra jewelry.`,
  ].join(' ');
}

export async function generateViaAIProvider({
  provider,
  apiKey,
  model,
  prompt,
  jewelryDataUrl,
  referenceDataUrl,
  aspectRatio,
  imageSize,
}) {
  const res = await fetch('/api/ai-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      apiKey,
      model,
      prompt,
      jewelryDataUrl,
      referenceDataUrl,
      aspectRatio,
      imageSize,
    }),
  });

  const data = await parseApiJson(res);
  if (!res.ok || !data?.imageDataUrl) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}
