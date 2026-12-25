export const COMFY_PRESETS = [
  {
    id: 'flux2-klein',
    label: 'FLUX.2 Klein 4B Image Edit (Apache 2.0 · 8–12GB VRAM)',
    shortLabel: 'ComfyUI · FLUX.2 Klein',
    recommended: true,
    descTh: 'แนะนำ — เร็ว (4 steps), รองรับ Multi-Reference 2 ภาพ ใช้เชิงพาณิชย์ได้',
    descEn: 'Recommended — Fast (4 steps), dual-image reference edit, Apache 2.0',
  },
  {
    id: 'qwen-edit-2509',
    label: 'Qwen-Image-Edit 2509 Dual-Image (Apache 2.0 · 12–16GB VRAM)',
    shortLabel: 'ComfyUI · Qwen Edit',
    recommended: false,
    descTh: 'เก็บรายละเอียดเพชร/ตัวเรือนแม่นยำด้วย TextEncodeQwenImageEditPlus (20 steps)',
    descEn: 'High-fidelity jewelry detail retention via TextEncodeQwenImageEditPlus (20 steps)',
  },
  {
    id: 'custom',
    label: 'Custom Workflow JSON (นำเข้าจาก ComfyUI → Export API)',
    shortLabel: 'ComfyUI · Custom',
    recommended: false,
    descTh: 'ใช้ไฟล์ JSON จาก ComfyUI ของคุณเอง (FLUX 3 Klein, Qwen 2.1, Kontext, SDXL ฯลฯ)',
    descEn: 'Use your own ComfyUI Export (API) JSON workflow (FLUX 3, Qwen 2.1, Kontext, etc.)',
  },
];

const DEFAULT_NEGATIVE_PROMPT =
  'flat pasted sticker, floating ring, distorted hands, extra fingers, deformed jewelry, wrong metal color, blurry gemstones, low quality, text, watermark, logo, duplicate jewelry';

const FLUX2_KLEIN_TEMPLATE = {
  '1': {
    class_type: 'UNETLoader',
    inputs: {
      unet_name: 'flux-2-klein-4b-fp8.safetensors',
      weight_dtype: 'default',
    },
    _meta: { title: 'Load Diffusion Model (FLUX.2 Klein 4B)' },
  },
  '2': {
    class_type: 'CLIPLoader',
    inputs: {
      clip_name: 'qwen_3_4b.safetensors',
      type: 'flux2',
      device: 'default',
    },
    _meta: { title: 'Load CLIP (Qwen 3 4B)' },
  },
  '3': {
    class_type: 'VAELoader',
    inputs: {
      vae_name: 'flux2-vae.safetensors',
    },
    _meta: { title: 'Load VAE (FLUX.2)' },
  },
  '10': {
    class_type: 'LoadImage',
    inputs: {
      image: '{{JEWELRY_IMAGE}}',
      upload: 'image',
    },
    _meta: { title: 'Jewelry Image (Image 1)' },
  },
  '11': {
    class_type: 'LoadImage',
    inputs: {
      image: '{{REFERENCE_IMAGE}}',
      upload: 'image',
    },
    _meta: { title: 'Model / Scene Image (Image 2)' },
  },
  '12': {
    class_type: 'ImageScaleToTotalPixels',
    inputs: {
      image: ['10', 0],
      upscale_method: 'lanczos',
      megapixels: 1,
    },
    _meta: { title: 'Scale Jewelry Image' },
  },
  '13': {
    class_type: 'ImageScaleToTotalPixels',
    inputs: {
      image: ['11', 0],
      upscale_method: 'lanczos',
      megapixels: 1,
    },
    _meta: { title: 'Scale Reference Image' },
  },
  '14': {
    class_type: 'VAEEncode',
    inputs: {
      pixels: ['12', 0],
      vae: ['3', 0],
    },
    _meta: { title: 'Encode Jewelry Reference' },
  },
  '15': {
    class_type: 'VAEEncode',
    inputs: {
      pixels: ['13', 0],
      vae: ['3', 0],
    },
    _meta: { title: 'Encode Model/Scene Reference' },
  },
  '20': {
    class_type: 'CLIPTextEncode',
    inputs: {
      clip: ['2', 0],
      text: '{{PROMPT}}',
    },
    _meta: { title: 'Positive Prompt' },
  },
  '21': {
    class_type: 'ConditioningZeroOut',
    inputs: {
      conditioning: ['20', 0],
    },
    _meta: { title: 'Zero Out Negative Conditioning' },
  },
  '22': {
    class_type: 'ReferenceLatent',
    inputs: {
      conditioning: ['20', 0],
      latent: ['14', 0],
    },
    _meta: { title: 'Attach Jewelry Ref (Pos)' },
  },
  '23': {
    class_type: 'ReferenceLatent',
    inputs: {
      conditioning: ['22', 0],
      latent: ['15', 0],
    },
    _meta: { title: 'Attach Model/Scene Ref (Pos)' },
  },
  '24': {
    class_type: 'ReferenceLatent',
    inputs: {
      conditioning: ['21', 0],
      latent: ['14', 0],
    },
    _meta: { title: 'Attach Jewelry Ref (Neg)' },
  },
  '25': {
    class_type: 'ReferenceLatent',
    inputs: {
      conditioning: ['24', 0],
      latent: ['15', 0],
    },
    _meta: { title: 'Attach Model/Scene Ref (Neg)' },
  },
  '30': {
    class_type: 'EmptyFlux2LatentImage',
    inputs: {
      width: '{{WIDTH}}',
      height: '{{HEIGHT}}',
      batch_size: 1,
    },
    _meta: { title: 'Empty FLUX.2 Latent' },
  },
  '31': {
    class_type: 'Flux2Scheduler',
    inputs: {
      steps: 4,
      width: '{{WIDTH}}',
      height: '{{HEIGHT}}',
    },
    _meta: { title: 'FLUX.2 Scheduler' },
  },
  '32': {
    class_type: 'KSamplerSelect',
    inputs: {
      sampler_name: 'euler',
    },
    _meta: { title: 'Select Sampler' },
  },
  '33': {
    class_type: 'RandomNoise',
    inputs: {
      noise_seed: '{{SEED}}',
    },
    _meta: { title: 'Random Noise' },
  },
  '34': {
    class_type: 'CFGGuider',
    inputs: {
      model: ['1', 0],
      positive: ['23', 0],
      negative: ['25', 0],
      cfg: 1.0,
    },
    _meta: { title: 'CFG Guider' },
  },
  '35': {
    class_type: 'SamplerCustomAdvanced',
    inputs: {
      noise: ['33', 0],
      guider: ['34', 0],
      sampler: ['32', 0],
      sigmas: ['31', 0],
      latent_image: ['30', 0],
    },
    _meta: { title: 'Sampler Custom Advanced' },
  },
  '40': {
    class_type: 'VAEDecode',
    inputs: {
      samples: ['35', 0],
      vae: ['3', 0],
    },
    _meta: { title: 'VAE Decode' },
  },
  '41': {
    class_type: 'SaveImage',
    inputs: {
      images: ['40', 0],
      filename_prefix: 'jewelry_ai_studio',
    },
    _meta: { title: 'Save Image' },
  },
};

const QWEN_EDIT_2509_TEMPLATE = {
  '1': {
    class_type: 'UNETLoader',
    inputs: {
      unet_name: 'qwen_image_edit_2509_fp8_e4m3fn.safetensors',
      weight_dtype: 'default',
    },
    _meta: { title: 'Load Diffusion Model (Qwen Image Edit 2509)' },
  },
  '2': {
    class_type: 'CLIPLoader',
    inputs: {
      clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors',
      type: 'qwen_image',
      device: 'default',
    },
    _meta: { title: 'Load CLIP (Qwen 2.5 VL 7B)' },
  },
  '3': {
    class_type: 'VAELoader',
    inputs: {
      vae_name: 'qwen_image_vae.safetensors',
    },
    _meta: { title: 'Load VAE (Qwen Image)' },
  },
  '4': {
    class_type: 'ModelSamplingAuraFlow',
    inputs: {
      model: ['1', 0],
      shift: 3,
    },
    _meta: { title: 'Model Sampling AuraFlow' },
  },
  '5': {
    class_type: 'CFGNorm',
    inputs: {
      model: ['4', 0],
      strength: 1,
    },
    _meta: { title: 'CFG Norm' },
  },
  '10': {
    class_type: 'LoadImage',
    inputs: {
      image: '{{JEWELRY_IMAGE}}',
      upload: 'image',
    },
    _meta: { title: 'Jewelry Image (Image 1)' },
  },
  '11': {
    class_type: 'LoadImage',
    inputs: {
      image: '{{REFERENCE_IMAGE}}',
      upload: 'image',
    },
    _meta: { title: 'Model / Scene Image (Image 2)' },
  },
  '12': {
    class_type: 'ImageScaleToTotalPixels',
    inputs: {
      image: ['10', 0],
      upscale_method: 'lanczos',
      megapixels: 1,
    },
    _meta: { title: 'Scale Jewelry Image' },
  },
  '13': {
    class_type: 'ImageScaleToTotalPixels',
    inputs: {
      image: ['11', 0],
      upscale_method: 'lanczos',
      megapixels: 1,
    },
    _meta: { title: 'Scale Reference Image' },
  },
  '20': {
    class_type: 'TextEncodeQwenImageEditPlus',
    inputs: {
      clip: ['2', 0],
      vae: ['3', 0],
      image1: ['12', 0],
      image2: ['13', 0],
      prompt: '{{PROMPT}}',
    },
    _meta: { title: 'Positive Prompt' },
  },
  '21': {
    class_type: 'TextEncodeQwenImageEditPlus',
    inputs: {
      clip: ['2', 0],
      vae: ['3', 0],
      image1: ['12', 0],
      image2: ['13', 0],
      prompt: '{{NEGATIVE_PROMPT}}',
    },
    _meta: { title: 'Negative Prompt' },
  },
  '30': {
    class_type: 'EmptySD3LatentImage',
    inputs: {
      width: '{{WIDTH}}',
      height: '{{HEIGHT}}',
      batch_size: 1,
    },
    _meta: { title: 'Empty SD3 Latent' },
  },
  '35': {
    class_type: 'KSampler',
    inputs: {
      model: ['5', 0],
      positive: ['20', 0],
      negative: ['21', 0],
      latent_image: ['30', 0],
      seed: '{{SEED}}',
      steps: 20,
      cfg: 4.0,
      sampler_name: 'euler',
      scheduler: 'simple',
      denoise: 1.0,
    },
    _meta: { title: 'KSampler' },
  },
  '40': {
    class_type: 'VAEDecode',
    inputs: {
      samples: ['35', 0],
      vae: ['3', 0],
    },
    _meta: { title: 'VAE Decode' },
  },
  '41': {
    class_type: 'SaveImage',
    inputs: {
      images: ['40', 0],
      filename_prefix: 'jewelry_ai_studio',
    },
    _meta: { title: 'Save Image' },
  },
};

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function getComfyTemplateWorkflow(presetId) {
  if (presetId === 'qwen-edit-2509') {
    return deepClone(QWEN_EDIT_2509_TEMPLATE);
  }
  return deepClone(FLUX2_KLEIN_TEMPLATE);
}

export function normalizeComfyUrl(raw) {
  let trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    if (/^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?(\/|$)/i.test(trimmed)) {
      trimmed = `http://${trimmed}`;
    } else {
      trimmed = `https://${trimmed}`;
    }
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid ComfyUI URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('ComfyUI URL must use http:// or https://');
  }
  parsed.hash = '';
  return parsed.toString().replace(/\/+$/, '');
}

export function isLocalOrPrivateComfyUrl(url) {
  if (!url) return false;
  let hostname = '';
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (
    hostname === 'localhost' ||
    hostname === '0.0.0.0' ||
    hostname === '[::1]' ||
    hostname === '::1' ||
    hostname.endsWith('.local')
  ) {
    return true;
  }
  const m = hostname.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 127 || a === 10 || a === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

export function computeComfyDimensions(aspectRatio) {
  switch (aspectRatio) {
    case '9:16':
      return { width: 768, height: 1344 };
    case '4:5':
      return { width: 896, height: 1120 };
    case '3:4':
      return { width: 896, height: 1152 };
    case '4:3':
      return { width: 1152, height: 896 };
    case '16:9':
      return { width: 1344, height: 768 };
    default:
      return { width: 1024, height: 1024 };
  }
}

const SAMPLER_CLASSES = new Set([
  'KSampler',
  'KSamplerAdvanced',
  'CFGGuider',
  'DualCFGGuider',
  'BasicGuider',
  'SamplerCustomAdvanced',
]);

const SEED_NODE_CLASSES = new Set([
  'KSampler',
  'KSamplerAdvanced',
  'RandomNoise',
  'Seed',
  'Seed (rgthree)',
]);

const SAVE_IMAGE_CLASSES = new Set(['SaveImage', 'SaveImageAdvanced', 'PreviewImage']);

const PASSTHROUGH_CONDITIONING_RE =
  /^(ReferenceLatent|FluxGuidance|ConditioningCombine|ConditioningConcat|ConditioningSetArea|ConditioningSetAreaPercentage|ConditioningAverage|ConditioningZeroOut|ControlNetApply|ControlNetApplyAdvanced|ControlNetApplySD3|SetReferenceLatent|SetReferenceMultiLatent)/i;

const TEXT_ENCODER_RE = /(CLIPTextEncode|TextEncodeQwenImageEdit|TextEncode|PrimitiveString|String)/i;

const JEWELRY_TITLE_RE = /(jewelry|product|ring|item|earring|necklace|bracelet|image\s*1|img\s*1|เครื่องประดับ)/i;
const REFERENCE_TITLE_RE = /(model|reference|scene|hand|ear|neck|wrist|target|backdrop|image\s*2|img\s*2|ตัวแบบ|ฉาก)/i;

function isLinkRef(val) {
  return Array.isArray(val) && val.length >= 2 && (typeof val[0] === 'string' || typeof val[0] === 'number');
}

function sortedNodeEntries(workflow) {
  return Object.entries(workflow).sort(([a], [b]) => {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.localeCompare(b);
  });
}

function resolvePromptFieldOnNode(workflow, startId, visited = new Set()) {
  const id = String(startId);
  if (visited.has(id)) return null;
  visited.add(id);

  const node = workflow[id];
  if (!node || typeof node !== 'object') return null;
  const inputs = node.inputs && typeof node.inputs === 'object' ? node.inputs : {};
  const classType = String(node.class_type || '');

  // Check if node has a direct link for text/prompt (e.g. PrimitiveStringMultiline)
  for (const field of ['prompt', 'text', 'value', 'string']) {
    if (isLinkRef(inputs[field])) {
      const resolved = resolvePromptFieldOnNode(workflow, inputs[field][0], visited);
      if (resolved) return resolved;
    }
  }

  // Pass-through conditioning nodes (ReferenceLatent, FluxGuidance, etc.)
  if (PASSTHROUGH_CONDITIONING_RE.test(classType) || classType.startsWith('ControlNetApply')) {
    for (const key of ['conditioning', 'positive', 'conditioning_1', 'conditioning_to']) {
      if (isLinkRef(inputs[key])) {
        const resolved = resolvePromptFieldOnNode(workflow, inputs[key][0], visited);
        if (resolved) return resolved;
      }
    }
  }

  // Direct string fields on text encoder or string primitive node
  if (typeof inputs.prompt === 'string') return { nodeId: id, field: 'prompt' };
  if (typeof inputs.text === 'string') return { nodeId: id, field: 'text' };
  if (typeof inputs.t5xxl === 'string' || typeof inputs.clip_l === 'string') {
    const fields = [];
    if (typeof inputs.t5xxl === 'string') fields.push('t5xxl');
    if (typeof inputs.clip_l === 'string') fields.push('clip_l');
    return { nodeId: id, field: fields[0], extraFields: fields.slice(1) };
  }
  if (typeof inputs.value === 'string') return { nodeId: id, field: 'value' };
  if (typeof inputs.string === 'string') return { nodeId: id, field: 'string' };

  return null;
}

function findPositivePromptTarget(workflow) {
  const entries = sortedNodeEntries(workflow);

  // 1) If explicit {{PROMPT}} placeholder exists, prioritize it
  for (const [id, node] of entries) {
    const inputs = node?.inputs || {};
    for (const [key, val] of Object.entries(inputs)) {
      if (typeof val === 'string' && val.includes('{{PROMPT}}')) {
        return { nodeId: id, field: key, fromPlaceholder: true };
      }
    }
  }

  // 2) Trace backward from sampler/guider positive / conditioning links
  for (const [, node] of entries) {
    const classType = String(node?.class_type || '');
    if (!SAMPLER_CLASSES.has(classType)) continue;
    const inputs = node?.inputs || {};
    for (const key of ['positive', 'conditioning']) {
      if (isLinkRef(inputs[key])) {
        const target = resolvePromptFieldOnNode(workflow, inputs[key][0]);
        if (target) return target;
      }
    }
  }

  // 3) Trace through SamplerCustomAdvanced -> guider
  for (const [, node] of entries) {
    if (node?.class_type === 'SamplerCustomAdvanced' && isLinkRef(node?.inputs?.guider)) {
      const guider = workflow[String(node.inputs.guider[0])];
      if (guider?.inputs) {
        for (const key of ['positive', 'conditioning']) {
          if (isLinkRef(guider.inputs[key])) {
            const target = resolvePromptFieldOnNode(workflow, guider.inputs[key][0]);
            if (target) return target;
          }
        }
      }
    }
  }

  // 4) Fallback: first non-negative text encoder node with string input
  for (const [id, node] of entries) {
    const classType = String(node?.class_type || '');
    const title = String(node?._meta?.title || '');
    if (/negative/i.test(title)) continue;
    if (!TEXT_ENCODER_RE.test(classType)) continue;
    const target = resolvePromptFieldOnNode(workflow, id);
    if (target) return target;
  }

  return null;
}

function parseWorkflowObject(workflowInput) {
  if (typeof workflowInput === 'string') {
    const trimmed = workflowInput.trim();
    if (!trimmed) {
      return { ok: false, errorCode: 'EMPTY', errorMessage: 'Workflow JSON is empty' };
    }
    try {
      return { ok: true, obj: JSON.parse(trimmed) };
    } catch (err) {
      return {
        ok: false,
        errorCode: 'INVALID_JSON',
        errorMessage: `Invalid JSON: ${err?.message || 'parse error'}`,
      };
    }
  }
  if (workflowInput && typeof workflowInput === 'object' && !Array.isArray(workflowInput)) {
    return { ok: true, obj: workflowInput };
  }
  return { ok: false, errorCode: 'INVALID_JSON', errorMessage: 'Workflow must be a JSON object' };
}

function scanPlaceholders(obj) {
  const found = new Set();
  const walk = (val) => {
    if (typeof val === 'string') {
      const matches = val.match(/\{\{(JEWELRY_IMAGE|REFERENCE_IMAGE|PROMPT|NEGATIVE_PROMPT|WIDTH|HEIGHT|SEED)\}\}/g);
      if (matches) matches.forEach((m) => found.add(m));
    } else if (Array.isArray(val)) {
      val.forEach(walk);
    } else if (val && typeof val === 'object') {
      Object.values(val).forEach(walk);
    }
  };
  walk(obj);
  return Array.from(found);
}

export function analyzeComfyWorkflow(workflowInput) {
  const parsed = parseWorkflowObject(workflowInput);
  if (!parsed.ok) {
    return {
      valid: false,
      errorCode: parsed.errorCode,
      errorMessage: parsed.errorMessage,
      summary: null,
    };
  }

  const obj = parsed.obj;
  if (Array.isArray(obj.nodes) && Array.isArray(obj.links)) {
    return {
      valid: false,
      errorCode: 'UI_FORMAT_NOT_API',
      errorMessage:
        'This file is ComfyUI UI format (nodes/links). Please re-export using Workflow → Export (API) in ComfyUI.',
      summary: null,
    };
  }

  const entries = sortedNodeEntries(obj);
  const apiNodes = entries.filter(
    ([, node]) => node && typeof node === 'object' && typeof node.class_type === 'string' && node.inputs && typeof node.inputs === 'object'
  );
  if (apiNodes.length === 0) {
    return {
      valid: false,
      errorCode: 'NOT_API_FORMAT',
      errorMessage: 'No valid ComfyUI API nodes found (expected class_type + inputs map).',
      summary: null,
    };
  }

  const loadImageNodes = apiNodes
    .filter(([, node]) => node.class_type === 'LoadImage')
    .map(([id, node]) => ({ id, title: String(node?._meta?.title || `LoadImage #${id}`) }));

  const samplerCount = apiNodes.filter(([, node]) => SAMPLER_CLASSES.has(node.class_type)).length;
  const saveImageCount = apiNodes.filter(([, node]) => SAVE_IMAGE_CLASSES.has(node.class_type)).length;
  const positivePromptTarget = findPositivePromptTarget(obj);
  const placeholders = scanPlaceholders(obj);

  return {
    valid: true,
    errorCode: null,
    errorMessage: '',
    summary: {
      nodeCount: apiNodes.length,
      loadImageNodes,
      positivePromptTarget,
      samplerCount,
      saveImageCount,
      usesPlaceholders: placeholders.length > 0,
      placeholders,
    },
  };
}

function replacePlaceholdersDeep(nodeVal, replacements) {
  if (typeof nodeVal === 'string') {
    if (nodeVal === '{{WIDTH}}') return replacements.width;
    if (nodeVal === '{{HEIGHT}}') return replacements.height;
    if (nodeVal === '{{SEED}}') return replacements.seed;

    let out = nodeVal;
    if (out.includes('{{JEWELRY_IMAGE}}')) {
      out = out.replaceAll('{{JEWELRY_IMAGE}}', replacements.jewelryFilename);
    }
    if (out.includes('{{REFERENCE_IMAGE}}')) {
      out = out.replaceAll('{{REFERENCE_IMAGE}}', replacements.referenceFilename);
    }
    if (out.includes('{{PROMPT}}')) {
      out = out.replaceAll('{{PROMPT}}', replacements.prompt);
    }
    if (out.includes('{{NEGATIVE_PROMPT}}')) {
      out = out.replaceAll('{{NEGATIVE_PROMPT}}', replacements.negativePrompt);
    }
    if (out.includes('{{WIDTH}}')) {
      out = out.replaceAll('{{WIDTH}}', String(replacements.width));
    }
    if (out.includes('{{HEIGHT}}')) {
      out = out.replaceAll('{{HEIGHT}}', String(replacements.height));
    }
    if (out.includes('{{SEED}}')) {
      out = out.replaceAll('{{SEED}}', String(replacements.seed));
    }
    return out;
  }
  if (Array.isArray(nodeVal)) {
    return nodeVal.map((item) => replacePlaceholdersDeep(item, replacements));
  }
  if (nodeVal && typeof nodeVal === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(nodeVal)) {
      out[k] = replacePlaceholdersDeep(v, replacements);
    }
    return out;
  }
  return nodeVal;
}

export function prepareComfyWorkflow(
  workflowInput,
  {
    jewelryFilename,
    referenceFilename,
    prompt,
    negativePrompt = DEFAULT_NEGATIVE_PROMPT,
    aspectRatio = '1:1',
    seed,
  }
) {
  const analysis = analyzeComfyWorkflow(workflowInput);
  if (!analysis.valid) {
    throw new Error(analysis.errorMessage);
  }

  const parsed = parseWorkflowObject(workflowInput);
  const { width, height } = computeComfyDimensions(aspectRatio);
  const numericSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.floor(Math.abs(seed))
      : Math.floor(Math.random() * 2147483647);

  const placeholders = analysis.summary.placeholders;
  const hasJewelryPh = placeholders.includes('{{JEWELRY_IMAGE}}');
  const hasRefPh = placeholders.includes('{{REFERENCE_IMAGE}}');
  const hasPromptPh = placeholders.includes('{{PROMPT}}');
  const hasSeedPh = placeholders.includes('{{SEED}}');

  // Pass 1: Placeholder replacement (numeric width/height/seed!)
  const wf = replacePlaceholdersDeep(deepClone(parsed.obj), {
    jewelryFilename: String(jewelryFilename || ''),
    referenceFilename: String(referenceFilename || ''),
    prompt: String(prompt || ''),
    negativePrompt: String(negativePrompt || DEFAULT_NEGATIVE_PROMPT),
    width,
    height,
    seed: numericSeed,
  });

  const entries = sortedNodeEntries(wf);

  // Pass 2a: Auto-inject LoadImage nodes if placeholders were not used
  if ((!hasJewelryPh || !hasRefPh) && analysis.summary.loadImageNodes.length > 0) {
    const loadNodes = analysis.summary.loadImageNodes;
    let jewelryId = null;
    let refId = null;

    for (const item of loadNodes) {
      if (!jewelryId && JEWELRY_TITLE_RE.test(item.title)) {
        jewelryId = item.id;
      } else if (!refId && REFERENCE_TITLE_RE.test(item.title)) {
        refId = item.id;
      }
    }

    const remainingIds = loadNodes.map((n) => n.id).filter((id) => id !== jewelryId && id !== refId);
    if (!jewelryId && remainingIds.length > 0) jewelryId = remainingIds.shift();
    if (!refId && remainingIds.length > 0) refId = remainingIds.shift();

    if (!hasJewelryPh && jewelryId && wf[jewelryId]?.inputs) {
      wf[jewelryId].inputs.image = String(jewelryFilename || '');
    }
    if (!hasRefPh && refId && wf[refId]?.inputs) {
      wf[refId].inputs.image = String(referenceFilename || '');
    }
  }

  // Pass 2b: Auto-inject positive prompt if {{PROMPT}} was absent
  if (!hasPromptPh) {
    const target = findPositivePromptTarget(wf);
    if (target && wf[target.nodeId]?.inputs) {
      wf[target.nodeId].inputs[target.field] = String(prompt || '');
      if (Array.isArray(target.extraFields)) {
        for (const extraField of target.extraFields) {
          wf[target.nodeId].inputs[extraField] = String(prompt || '');
        }
      }
    }
  }

  // Pass 2c: Randomize numeric seed on sampler/noise nodes if {{SEED}} was absent
  if (!hasSeedPh) {
    for (const [, node] of entries) {
      if (!node || typeof node !== 'object' || !node.inputs) continue;
      if (!SEED_NODE_CLASSES.has(node.class_type)) continue;
      if (typeof node.inputs.seed === 'number') {
        node.inputs.seed = numericSeed;
      }
      if (typeof node.inputs.noise_seed === 'number') {
        node.inputs.noise_seed = numericSeed;
      }
    }
  }

  return wf;
}

function formatComfyNodeErrors(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const parts = [];
  if (payload.error?.message) {
    parts.push(payload.error.message);
  } else if (typeof payload.error === 'string') {
    parts.push(payload.error);
  }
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

function summarizeSystemStats(stats) {
  const version = stats?.system?.comfyui_version || stats?.system?.version || 'ComfyUI';
  const dev = Array.isArray(stats?.devices) ? stats.devices[0] : null;
  const gpuName = dev?.name || dev?.type || 'Local Compute';
  const vramGb =
    typeof dev?.vram_total === 'number' && dev.vram_total > 0
      ? Number((dev.vram_total / (1024 * 1024 * 1024)).toFixed(1))
      : null;
  return { comfyVersion: version, gpuName, vramGb };
}

function dataUrlToBlob(dataUrl) {
  const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('Invalid image data URL');
  const mime = match[1];
  const bin = atob(match[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function blobToDataUrl(blob) {
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read generated image'));
      reader.readAsDataURL(blob);
    });
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const mime = (blob.type || 'image/png').split(';')[0];
  return `data:${mime};base64,${btoa(binary)}`;
}

async function callComfyProxy(payload) {
  const res = await fetch('/api/ai-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: 'comfyui', ...payload }),
  });
  const text = await res.text().catch(() => '');
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Proxy returned non-JSON response (HTTP ${res.status})`);
  }
  if (!res.ok || json?.ok === false) {
    throw new Error(json?.error || `ComfyUI proxy error (HTTP ${res.status})`);
  }
  return json;
}

function isDirectRetryableViaProxy(comfyUrl) {
  return /^https:\/\//i.test(comfyUrl) && !isLocalOrPrivateComfyUrl(comfyUrl);
}

function extractExecutionError(entry) {
  const messages = entry?.status?.messages;
  if (!Array.isArray(messages)) return 'ComfyUI execution failed';
  for (const item of messages) {
    if (Array.isArray(item) && item[0] === 'execution_error' && item[1]) {
      const info = item[1];
      const where = info.node_type ? `${info.node_type}: ` : '';
      return `${where}${info.exception_message || info.exception_type || 'Execution error'}`.slice(0, 360);
    }
  }
  return 'ComfyUI execution failed';
}

function findOutputImageInfo(entry) {
  const outputs = entry?.outputs;
  if (!outputs || typeof outputs !== 'object') return null;
  let tempCandidate = null;
  for (const nodeOutput of Object.values(outputs)) {
    const images = nodeOutput?.images;
    if (!Array.isArray(images)) continue;
    for (const img of images) {
      if (!img?.filename) continue;
      if (img.type === 'output' || !img.type) return img;
      if (!tempCandidate && img.type === 'temp') tempCandidate = img;
    }
  }
  return tempCandidate;
}

export async function testComfyConnection({ comfyUrl }) {
  const normalized = normalizeComfyUrl(comfyUrl);
  if (!normalized) {
    throw new Error('Please enter your ComfyUI server URL');
  }

  let directErr = null;
  try {
    const res = await fetch(`${normalized}/system_stats`, {
      method: 'GET',
      headers: { 'ngrok-skip-browser-warning': 'true' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    if (!contentType.includes('application/json')) {
      throw new Error('Non-JSON response (possible ngrok/tunnel warning page)');
    }
    const stats = await res.json();
    return {
      ok: true,
      ...summarizeSystemStats(stats),
      viaProxy: false,
      comfyUrl: normalized,
    };
  } catch (err) {
    directErr = err;
  }

  if (isDirectRetryableViaProxy(normalized)) {
    const proxyRes = await callComfyProxy({
      action: 'comfy_test',
      comfyUrl: normalized,
    });
    return {
      ok: true,
      comfyVersion: proxyRes.comfyVersion || 'ComfyUI',
      gpuName: proxyRes.gpuName || 'Remote GPU',
      vramGb: proxyRes.vramGb ?? null,
      viaProxy: true,
      comfyUrl: normalized,
    };
  }

  const hint =
    'Could not connect directly to local ComfyUI. Start ComfyUI with --enable-cors-header "*" (or expose it via Cloudflare Tunnel HTTPS URL).';
  throw new Error(`${directErr?.message || 'Network/CORS error'} — ${hint}`);
}

export async function generateViaComfyUI({
  comfyUrl,
  preset = 'flux2-klein',
  customWorkflowJson = '',
  prompt,
  jewelryDataUrl,
  referenceDataUrl,
  aspectRatio = '1:1',
  onProgress,
}) {
  const normalized = normalizeComfyUrl(comfyUrl);
  if (!normalized) {
    throw new Error('Please enter your ComfyUI server URL in Settings');
  }

  const activeWorkflowInput = customWorkflowJson?.trim()
    ? customWorkflowJson.trim()
    : getComfyTemplateWorkflow(preset);

  const analysis = analyzeComfyWorkflow(activeWorkflowInput);
  if (!analysis.valid) {
    throw new Error(analysis.errorMessage);
  }

  const canProxy = isDirectRetryableViaProxy(normalized);
  let useProxy = false;

  const uploadImage = async (dataUrl, filename) => {
    if (!useProxy) {
      try {
        const form = new FormData();
        form.append('image', dataUrlToBlob(dataUrl), filename);
        form.append('overwrite', 'true');
        const res = await fetch(`${normalized}/upload/image`, {
          method: 'POST',
          headers: { 'ngrok-skip-browser-warning': 'true' },
          body: form,
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          throw new Error(text || `Upload failed (HTTP ${res.status})`);
        }
        if (!contentType.includes('application/json')) {
          throw new Error('Non-JSON response during upload');
        }
        const json = await res.json();
        return json?.name || filename;
      } catch (err) {
        if (canProxy) {
          useProxy = true;
        } else {
          throw new Error(
            `${err?.message || 'Upload failed'} — make sure ComfyUI is running with --enable-cors-header "*"`
          );
        }
      }
    }
    const proxyRes = await callComfyProxy({
      action: 'comfy_upload',
      comfyUrl: normalized,
      dataUrl,
      filename,
    });
    return proxyRes.name || filename;
  };

  onProgress?.({ stage: 'uploading' });
  const jewelryFilename = await uploadImage(jewelryDataUrl, 'jewelry_ai_input.jpg');
  const referenceFilename = referenceDataUrl
    ? await uploadImage(referenceDataUrl, 'jewelry_ai_reference.jpg')
    : jewelryFilename;

  const workflow = prepareComfyWorkflow(activeWorkflowInput, {
    jewelryFilename,
    referenceFilename,
    prompt,
    negativePrompt: DEFAULT_NEGATIVE_PROMPT,
    aspectRatio,
  });

  const clientId = `jewelry-ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  onProgress?.({ stage: 'queueing' });
  let promptId = '';
  if (!useProxy) {
    try {
      const res = await fetch(`${normalized}/prompt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({ prompt: workflow, client_id: clientId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = formatComfyNodeErrors(json) || `ComfyUI queue error (HTTP ${res.status})`;
        throw new Error(msg);
      }
      promptId = json?.prompt_id || '';
    } catch (err) {
      if (canProxy && /Failed to fetch|NetworkError|CORS|non-JSON/i.test(String(err?.message || ''))) {
        useProxy = true;
      } else {
        throw err;
      }
    }
  }

  if (useProxy && !promptId) {
    const proxyRes = await callComfyProxy({
      action: 'comfy_queue',
      comfyUrl: normalized,
      workflow,
      clientId,
    });
    promptId = proxyRes.prompt_id || '';
  }

  if (!promptId) {
    throw new Error('ComfyUI did not return a prompt_id');
  }

  // Poll /history/<prompt_id> every 1200ms up to 240s
  const startMs = Date.now();
  const maxWaitMs = 240000;
  let completedEntry = null;

  while (Date.now() - startMs < maxWaitMs) {
    const elapsedSec = Math.max(1, Math.round((Date.now() - startMs) / 1000));
    onProgress?.({ stage: 'rendering', elapsedSec, promptId });

    await new Promise((r) => setTimeout(r, 1200));

    let entry = null;
    if (!useProxy) {
      const res = await fetch(`${normalized}/history/${encodeURIComponent(promptId)}`, {
        method: 'GET',
        headers: { 'ngrok-skip-browser-warning': 'true' },
      });
      if (!res.ok) continue;
      const hist = await res.json().catch(() => ({}));
      entry = hist?.[promptId] || null;
    } else {
      const pollRes = await callComfyProxy({
        action: 'comfy_poll',
        comfyUrl: normalized,
        promptId,
      });
      entry = pollRes?.completed ? pollRes.entry : null;
    }

    if (entry) {
      if (entry.status?.status_str === 'error') {
        throw new Error(extractExecutionError(entry));
      }
      const hasOutputs = entry.outputs && Object.keys(entry.outputs).length > 0;
      if (entry.status?.completed || hasOutputs) {
        completedEntry = entry;
        break;
      }
    }
  }

  if (!completedEntry) {
    throw new Error('Timed out waiting for ComfyUI render (240s)');
  }

  const outputImg = findOutputImageInfo(completedEntry);
  if (!outputImg) {
    throw new Error('ComfyUI finished but returned no output image (ensure SaveImage node exists)');
  }

  onProgress?.({ stage: 'fetching', promptId });

  let imageDataUrl = '';
  if (!useProxy) {
    const params = new URLSearchParams({
      filename: outputImg.filename,
      subfolder: outputImg.subfolder || '',
      type: outputImg.type || 'output',
    });
    const imgRes = await fetch(`${normalized}/view?${params.toString()}`, {
      method: 'GET',
      headers: { 'ngrok-skip-browser-warning': 'true' },
    });
    if (!imgRes.ok) {
      throw new Error(`Failed to fetch output image from ComfyUI (HTTP ${imgRes.status})`);
    }
    const blob = await imgRes.blob();
    imageDataUrl = await blobToDataUrl(blob);
  } else {
    const viewRes = await callComfyProxy({
      action: 'comfy_view',
      comfyUrl: normalized,
      filename: outputImg.filename,
      subfolder: outputImg.subfolder || '',
      type: outputImg.type || 'output',
    });
    imageDataUrl = viewRes.imageDataUrl;
  }

  if (!imageDataUrl) {
    throw new Error('ComfyUI output image was empty');
  }

  const presetMeta = COMFY_PRESETS.find((p) => p.id === preset);
  return {
    imageDataUrl,
    model: customWorkflowJson?.trim()
      ? preset === 'custom'
        ? 'custom'
        : preset
      : presetMeta?.id || 'flux2-klein',
    promptId,
    viaProxy: useProxy,
  };
}
