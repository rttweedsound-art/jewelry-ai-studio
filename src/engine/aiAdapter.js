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
      'on a clean minimalist warm alabaster matte pedestal in a luxury cyclorama studio with crisp softbox lighting and subtle gentle shadow',
    'bust-stand':
      'draped naturally on a minimalist matte white porcelain jewelry neck bust mannequin stand against a crisp pure white seamless studio backdrop with soft directional shadow',
    'ear-stand':
      'displayed cleanly on a minimalist matte white sculpted ceramic ear display block against a crisp pure white seamless studio backdrop with soft studio shadow',
    'elegant-black':
      'on a satin-matte black obsidian stone plinth under a moody warm directional spotlight with delicate surface reflection',
    marble:
      'on polished white Carrara marble with subtle warm veining and soft diagonal sunlit architectural window shadows',
    'skin-tones':
      'on sculpted warm sandstone beside draped champagne and soft terracotta matte silk fabric in diffused editorial studio light',
    nature:
      'on raw honed warm travertine stone with delicate sunlit olive-leaf shadow patterns and golden-hour botanical bokeh',
  };

  const placementDescriptions = {
    ear:
      hoopThroughLobe
        ? 'worn naturally on the bare earlobe with the hoop post passing seamlessly through the piercing hole for authentic virtual try-on'
        : 'worn cleanly on the bare earlobe with realistic contact shadow and natural proportion',
    neck: 'draped naturally across the hollow collarbone and bare neckline with soft skin shadows',
    hand: 'worn cleanly fitted around the ring finger resting gracefully on luxury fabric or stone',
    wrist: 'wrapped naturally around the bare wrist with realistic curvature and directional soft shadow',
  };

  if (mode === 'model') {
    const modelDesc =
      gender === 'male'
        ? 'a stylish young male editorial model'
        : 'an elegant Southeast Asian female editorial model';
    return [
      `Ultra-realistic haute joaillerie campaign photograph featuring the exact ${pieceLabel} from the reference image`,
      `${placementDescriptions[placement] || placementDescriptions.ear} of ${modelDesc}.`,
      `Preserve every metallic bevel, diamond facet, prong, proportion, and finish identically.`,
      `Crisp editorial beauty lighting, shallow depth of field, authentic skin texture, natural reflections, ${formatRatio} composition, zero text or watermark.`,
    ].join(' ');
  }

  return [
    `High-end luxury jewelry e-commerce product photograph displaying the exact ${pieceLabel} from the reference image`,
    `${sceneDescriptions[sceneId] || sceneDescriptions['studio-white']}.`,
    `Preserve exact shape, gold tone, gemstones, and craftsmanship identically.`,
    `Macro studio lens clarity, realistic contact shadows, balanced commercial exposure, ${formatRatio} composition, zero text or props.`,
  ].join(' ');
}

export async function generateViaAIProvider({
  provider,
  apiKey,
  prompt,
  jewelryDataUrl,
  referenceDataUrl,
  aspectRatio,
}) {
  const res = await fetch('/api/ai-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      apiKey,
      prompt,
      jewelryDataUrl,
      referenceDataUrl,
      aspectRatio,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.imageDataUrl) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}
