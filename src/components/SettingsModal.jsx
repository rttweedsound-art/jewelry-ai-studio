import { useMemo, useRef, useState } from 'react';
import {
  X,
  Copy,
  Check,
  ShieldCheck,
  Server,
  PlugZap,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Upload,
  Download,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import { GEMINI_MODELS, OPENAI_MODELS, testAIConnection } from '../engine/aiAdapter';
import {
  COMFY_PRESETS,
  analyzeComfyWorkflow,
  getComfyTemplateWorkflow,
  testComfyConnection,
} from '../engine/comfyAdapter';

export default function SettingsModal({
  t,
  lang,
  engineSettings,
  serverAiStatus,
  promptPreview,
  onSave,
  onClose,
}) {
  const [mode, setMode] = useState(engineSettings.mode || 'instant');
  const [geminiModel, setGeminiModel] = useState(
    engineSettings.geminiModel || serverAiStatus?.defaultGeminiModel || 'gemini-3.1-flash-image'
  );
  const [openaiModel, setOpenaiModel] = useState(engineSettings.openaiModel || 'gpt-image-1');
  const [comfyUrl, setComfyUrl] = useState(engineSettings.comfyUrl || 'http://127.0.0.1:8188');
  const [comfyPreset, setComfyPreset] = useState(engineSettings.comfyPreset || 'flux2-klein');
  const [comfyWorkflowJson, setComfyWorkflowJson] = useState(
    engineSettings.comfyWorkflowJson || ''
  );
  const [apiKey, setApiKey] = useState(engineSettings.apiKey || '');
  const [rememberKey, setRememberKey] = useState(Boolean(engineSettings.rememberKey));
  const [copied, setCopied] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok: boolean, message: string }
  const jsonFileInputRef = useRef(null);

  const serverGeminiReady = Boolean(serverAiStatus?.serverProviders?.gemini);
  const serverOpenaiReady = Boolean(serverAiStatus?.serverProviders?.openai);
  const serverComfyReady = Boolean(serverAiStatus?.serverProviders?.comfyui);
  const serverNetlifyGeminiReady = Boolean(serverAiStatus?.serverProviders?.netlifyGemini);
  const geminiOverriddenByUserEnv = Boolean(
    serverAiStatus?.gatewayStatus?.geminiOverriddenByUserEnv
  );
  const endpointUnreachable = serverAiStatus?.endpointReachable === false;

  const isCloudMode = mode === 'gemini' || mode === 'openai';
  const isNetlifyGemini = mode === 'netlify-gemini';
  const currentServerReady =
    (mode === 'gemini' && serverGeminiReady) || (mode === 'openai' && serverOpenaiReady);
  const needsKey = isCloudMode && !apiKey.trim() && !currentServerReady;
  const needsComfyUrl = mode === 'comfyui' && !comfyUrl.trim() && !serverComfyReady;

  const templateJsonString = useMemo(
    () => JSON.stringify(getComfyTemplateWorkflow(comfyPreset), null, 2),
    [comfyPreset]
  );

  const activeWorkflowText = comfyWorkflowJson.trim() ? comfyWorkflowJson : templateJsonString;

  const workflowAnalysis = useMemo(() => {
    if (mode !== 'comfyui') return null;
    return analyzeComfyWorkflow(activeWorkflowText);
  }, [mode, activeWorkflowText]);

  function resetTestOnChange() {
    if (testResult) setTestResult(null);
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(promptPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleCopyCommand(cmdKey, cmdText) {
    try {
      await navigator.clipboard.writeText(cmdText);
      setCopiedCmd(cmdKey);
      setTimeout(() => setCopiedCmd(''), 1800);
    } catch {
      setCopiedCmd('');
    }
  }

  function handleUploadJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setComfyWorkflowJson(content);
      setComfyPreset('custom');
      resetTestOnChange();
    };
    reader.readAsText(file);
  }

  function handleDownloadTemplate() {
    const blob = new Blob([activeWorkflowText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jewelry-ai-comfy-${comfyPreset}.api.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleTestConnection() {
    if (mode === 'instant' || testing) return;
    setTesting(true);
    setTestResult(null);

    if (mode === 'comfyui') {
      try {
        const res = await testComfyConnection({ comfyUrl: comfyUrl.trim() });
        const vramPart = res.vramGb
          ? t('settings.comfyVramLabel', { vram: res.vramGb })
          : '';
        const proxyPart = res.viaProxy ? t('settings.comfyProxyNote') : '';
        setTestResult({
          ok: true,
          message:
            t('settings.comfyTestSuccess', {
              version: res.comfyVersion || 'ComfyUI',
              gpu: res.gpuName || 'GPU',
            }) +
            vramPart +
            proxyPart,
        });
      } catch (err) {
        setTestResult({
          ok: false,
          message: `${t('settings.testFailed')} ${err?.message || 'Unknown error'}`,
        });
      } finally {
        setTesting(false);
      }
      return;
    }

    const activeModel = mode === 'openai' ? openaiModel : geminiModel;
    try {
      const res = await testAIConnection({
        provider: mode,
        apiKey: mode === 'netlify-gemini' ? '' : apiKey.trim(),
        model: activeModel,
      });
      setTestResult({
        ok: true,
        message: t('settings.testSuccess', {
          model: res.displayName || res.model || activeModel,
        }),
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: `${t('settings.testFailed')} ${err?.message || 'Unknown error'}`,
      });
    } finally {
      setTesting(false);
    }
  }

  function handleSave() {
    onSave({
      mode,
      geminiModel,
      openaiModel,
      comfyUrl: comfyUrl.trim(),
      comfyPreset,
      comfyWorkflowJson,
      apiKey: apiKey.trim(),
      rememberKey,
    });
    onClose();
  }

  const localCmd = 'python main.py --listen --enable-cors-header "*"';
  const tunnelCmd = 'cloudflared tunnel --url http://127.0.0.1:8188';
  const placeholders = [
    '{{JEWELRY_IMAGE}}',
    '{{REFERENCE_IMAGE}}',
    '{{PROMPT}}',
    '{{WIDTH}}',
    '{{HEIGHT}}',
    '{{SEED}}',
  ];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="settings-modal-title" className="modal-title">
              {t('settings.title')}
            </h2>
            <p className="modal-subtitle">{t('settings.subtitle')}</p>
          </div>
          <button
            id="btn-close-settings"
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={t('modal.close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {endpointUnreachable && mode !== 'comfyui' && (
            <div className="test-result-box err" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{t('settings.endpointUnreachableWarn')}</span>
            </div>
          )}

          <button
            id="engine-opt-instant"
            type="button"
            className={`engine-card ${mode === 'instant' ? 'active' : ''}`}
            onClick={() => {
              setMode('instant');
              resetTestOnChange();
            }}
          >
            <div className="engine-card-head">
              <span>{t('settings.instantTitle')}</span>
              {mode === 'instant' && (
                <span className="nav-badge">{t('settings.activeBadge')}</span>
              )}
            </div>
            <div className="engine-card-desc">{t('settings.instantNote')}</div>
          </button>

          <button
            id="engine-opt-netlify-gemini"
            type="button"
            className={`engine-card ${mode === 'netlify-gemini' ? 'active' : ''}`}
            onClick={() => {
              setMode('netlify-gemini');
              resetTestOnChange();
            }}
          >
            <div className="engine-card-head">
              <span>{t('settings.netlifyGeminiTitle')}</span>
              <span className="engine-badges-row">
                {serverNetlifyGeminiReady && (
                  <span className="server-ready-badge">
                    <Server size={11} />
                    <span>{t('settings.netlifyGeminiBadge')}</span>
                  </span>
                )}
                {mode === 'netlify-gemini' && (
                  <span className="nav-badge">{t('settings.activeBadge')}</span>
                )}
              </span>
            </div>
            <div className="engine-card-desc">{t('settings.netlifyGeminiNote')}</div>
          </button>

          <button
            id="engine-opt-comfyui"
            type="button"
            className={`engine-card ${mode === 'comfyui' ? 'active' : ''}`}
            onClick={() => {
              setMode('comfyui');
              resetTestOnChange();
            }}
          >
            <div className="engine-card-head">
              <span>{t('settings.comfyTitle')}</span>
              <span className="engine-badges-row">
                <span className="comfy-free-badge">
                  <Cpu size={11} />
                  <span>{t('settings.comfyBadgeFree')}</span>
                </span>
                {mode === 'comfyui' && (
                  <span className="nav-badge">{t('settings.activeBadge')}</span>
                )}
              </span>
            </div>
            <div className="engine-card-desc">{t('settings.comfyNote')}</div>
          </button>

          <button
            id="engine-opt-gemini"
            type="button"
            className={`engine-card ${mode === 'gemini' ? 'active' : ''}`}
            onClick={() => {
              setMode('gemini');
              resetTestOnChange();
            }}
          >
            <div className="engine-card-head">
              <span>{t('settings.geminiTitle')}</span>
              <span className="engine-badges-row">
                {serverGeminiReady && (
                  <span className="server-ready-badge">
                    <Server size={11} />
                    <span>{t('settings.serverKeyBadge')}</span>
                  </span>
                )}
                {mode === 'gemini' && (
                  <span className="nav-badge">{t('settings.activeBadge')}</span>
                )}
              </span>
            </div>
            <div className="engine-card-desc">{t('settings.geminiNote')}</div>
          </button>

          <button
            id="engine-opt-openai"
            type="button"
            className={`engine-card ${mode === 'openai' ? 'active' : ''}`}
            onClick={() => {
              setMode('openai');
              resetTestOnChange();
            }}
          >
            <div className="engine-card-head">
              <span>{t('settings.openaiTitle')}</span>
              <span className="engine-badges-row">
                {serverOpenaiReady && (
                  <span className="server-ready-badge">
                    <Server size={11} />
                    <span>{t('settings.serverKeyBadge')}</span>
                  </span>
                )}
                {mode === 'openai' && (
                  <span className="nav-badge">{t('settings.activeBadge')}</span>
                )}
              </span>
            </div>
            <div className="engine-card-desc">{t('settings.openaiNote')}</div>
          </button>

          {isNetlifyGemini && (
            <div className="model-select-box" style={{ gap: 10 }}>
              {serverNetlifyGeminiReady ? (
                <div className="test-result-box ok" role="status">
                  <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{t('settings.netlifyGeminiReadyBox')}</span>
                </div>
              ) : geminiOverriddenByUserEnv ? (
                <div className="test-result-box err" role="alert">
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{t('settings.netlifyGeminiOverriddenWarn')}</span>
                </div>
              ) : (
                <div className="test-result-box err" role="alert">
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{t('settings.netlifyGeminiNotActiveWarn')}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label htmlFor="gemini-model-select" className="settings-field-label">
                  {t('settings.modelSelectLabel')}
                </label>
                <select
                  id="gemini-model-select"
                  className="text-input"
                  value={geminiModel}
                  onChange={(e) => {
                    setGeminiModel(e.target.value);
                    resetTestOnChange();
                  }}
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <div className="model-hint-text">
                  {lang === 'th'
                    ? GEMINI_MODELS.find((m) => m.id === geminiModel)?.descTh
                    : GEMINI_MODELS.find((m) => m.id === geminiModel)?.descEn}
                </div>
              </div>

              <div className="inline-btn-row">
                <button
                  id="btn-test-ai-connection"
                  type="button"
                  className="btn-secondary"
                  disabled={testing}
                  onClick={handleTestConnection}
                >
                  <PlugZap size={14} />
                  <span>{testing ? t('settings.testingBtn') : t('settings.testBtn')}</span>
                </button>
              </div>

              {testResult && (
                <div
                  id="ai-test-result"
                  className={`test-result-box ${testResult.ok ? 'ok' : 'err'}`}
                  role={testResult.ok ? 'status' : 'alert'}
                >
                  {testResult.ok ? (
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  ) : (
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          )}

          {mode === 'comfyui' && (
            <div className="comfy-config-box">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label htmlFor="comfy-url-input" className="settings-field-label">
                  {t('settings.comfyUrlLabel')}
                </label>
                <div className="comfy-url-row">
                  <input
                    id="comfy-url-input"
                    type="url"
                    className="text-input"
                    placeholder={t('settings.comfyUrlPlaceholder')}
                    value={comfyUrl}
                    onChange={(e) => {
                      setComfyUrl(e.target.value);
                      resetTestOnChange();
                    }}
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="inline-btn-row">
                <button
                  id="btn-test-ai-connection"
                  type="button"
                  className="btn-secondary"
                  disabled={testing || needsComfyUrl}
                  onClick={handleTestConnection}
                >
                  <PlugZap size={14} />
                  <span>{testing ? t('settings.testingBtn') : t('settings.testBtn')}</span>
                </button>
              </div>

              {testResult && (
                <div
                  id="ai-test-result"
                  className={`test-result-box ${testResult.ok ? 'ok' : 'err'}`}
                  role={testResult.ok ? 'status' : 'alert'}
                >
                  {testResult.ok ? (
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  ) : (
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              {needsComfyUrl && (
                <div className="inline-alert" style={{ padding: '8px 12px', fontSize: 12 }}>
                  <span>{t('settings.comfyMissingUrlWarn')}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label htmlFor="comfy-preset-select" className="settings-field-label">
                  {t('settings.comfyPresetLabel')}
                </label>
                <select
                  id="comfy-preset-select"
                  className="text-input"
                  value={comfyPreset}
                  onChange={(e) => {
                    const nextPreset = e.target.value;
                    setComfyPreset(nextPreset);
                    if (nextPreset !== 'custom') {
                      setComfyWorkflowJson('');
                    }
                    resetTestOnChange();
                  }}
                >
                  {COMFY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <div className="model-hint-text">
                  {lang === 'th'
                    ? COMFY_PRESETS.find((p) => p.id === comfyPreset)?.descTh
                    : COMFY_PRESETS.find((p) => p.id === comfyPreset)?.descEn}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="comfy-json-toolbar">
                  <label htmlFor="comfy-workflow-textarea" className="settings-field-label">
                    {t('settings.comfyWorkflowLabel')}
                  </label>
                  <div className="inline-btn-row">
                    <input
                      ref={jsonFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadJson(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      id="btn-upload-comfy-json"
                      type="button"
                      className="btn-secondary"
                      onClick={() => jsonFileInputRef.current?.click()}
                    >
                      <Upload size={13} />
                      <span>{t('settings.comfyUploadJson')}</span>
                    </button>
                    <button
                      id="btn-download-comfy-json"
                      type="button"
                      className="btn-ghost"
                      onClick={handleDownloadTemplate}
                    >
                      <Download size={13} />
                      <span>{t('settings.comfyDownloadJson')}</span>
                    </button>
                    {comfyWorkflowJson.trim() && (
                      <button
                        id="btn-reset-comfy-json"
                        type="button"
                        className="btn-ghost"
                        onClick={() => {
                          setComfyWorkflowJson('');
                          if (comfyPreset === 'custom') setComfyPreset('flux2-klein');
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>{t('settings.comfyResetTemplate')}</span>
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  id="comfy-workflow-textarea"
                  className="comfy-json-textarea"
                  spellCheck={false}
                  value={activeWorkflowText}
                  onChange={(e) => setComfyWorkflowJson(e.target.value)}
                />

                {workflowAnalysis && (
                  <div
                    id="comfy-workflow-analysis"
                    className={`comfy-analysis-box ${workflowAnalysis.valid ? 'ok' : 'err'}`}
                    role={workflowAnalysis.valid ? 'status' : 'alert'}
                  >
                    <div className="comfy-analysis-head">
                      {workflowAnalysis.valid ? (
                        <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
                      ) : (
                        <AlertCircle size={14} style={{ flexShrink: 0 }} />
                      )}
                      <span>
                        {workflowAnalysis.valid
                          ? t('settings.comfyAnalysisValid', {
                              nodes: workflowAnalysis.summary.nodeCount,
                              images: workflowAnalysis.summary.loadImageNodes.length,
                              samplers: workflowAnalysis.summary.samplerCount,
                              saves: workflowAnalysis.summary.saveImageCount,
                            })
                          : workflowAnalysis.errorCode === 'UI_FORMAT_NOT_API'
                            ? t('settings.comfyAnalysisUiFormat')
                            : workflowAnalysis.errorMessage}
                      </span>
                    </div>
                    {workflowAnalysis.valid && (
                      <div className="comfy-analysis-detail">
                        {workflowAnalysis.summary.positivePromptTarget
                          ? t('settings.comfyAnalysisPrompt', {
                              nodeId: workflowAnalysis.summary.positivePromptTarget.nodeId,
                              field: workflowAnalysis.summary.positivePromptTarget.field,
                            })
                          : t('settings.comfyAnalysisPromptMissing')}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <details className="comfy-guide-box">
                <summary>
                  <span>{t('settings.comfyGuideTitle')}</span>
                  <ChevronDown size={15} />
                </summary>
                <div className="comfy-guide-content">
                  <div>{t('settings.comfyGuideLocalStep')}</div>
                  <div className="comfy-code-line">
                    <code>{localCmd}</code>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => handleCopyCommand('local', localCmd)}
                      aria-label="Copy local command"
                    >
                      {copiedCmd === 'local' ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                  <div>{t('settings.comfyGuideTunnelStep')}</div>
                  <div className="comfy-code-line">
                    <code>{tunnelCmd}</code>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => handleCopyCommand('tunnel', tunnelCmd)}
                      aria-label="Copy tunnel command"
                    >
                      {copiedCmd === 'tunnel' ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                  <div>{t('settings.comfyGuidePlaceholders')}</div>
                  <div className="comfy-placeholder-pills">
                    {placeholders.map((ph) => (
                      <span key={ph} className="comfy-ph-chip">
                        {ph}
                      </span>
                    ))}
                  </div>
                  {copiedCmd && (
                    <span style={{ color: '#0e6f46', fontWeight: 600 }}>
                      {t('settings.comfyGuideCopied')}
                    </span>
                  )}
                </div>
              </details>
            </div>
          )}

          {mode === 'gemini' && (
            <div className="model-select-box">
              <label htmlFor="gemini-model-select" className="settings-field-label">
                {t('settings.modelSelectLabel')}
              </label>
              <select
                id="gemini-model-select"
                className="text-input"
                value={geminiModel}
                onChange={(e) => {
                  setGeminiModel(e.target.value);
                  resetTestOnChange();
                }}
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <div className="model-hint-text">
                {lang === 'th'
                  ? GEMINI_MODELS.find((m) => m.id === geminiModel)?.descTh
                  : GEMINI_MODELS.find((m) => m.id === geminiModel)?.descEn}
              </div>
            </div>
          )}

          {mode === 'openai' && (
            <div className="model-select-box">
              <label htmlFor="openai-model-select" className="settings-field-label">
                {t('settings.modelSelectLabel')}
              </label>
              <select
                id="openai-model-select"
                className="text-input"
                value={openaiModel}
                onChange={(e) => {
                  setOpenaiModel(e.target.value);
                  resetTestOnChange();
                }}
              >
                {OPENAI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <div className="model-hint-text">
                {lang === 'th'
                  ? OPENAI_MODELS.find((m) => m.id === openaiModel)?.descTh
                  : OPENAI_MODELS.find((m) => m.id === openaiModel)?.descEn}
              </div>
            </div>
          )}

          {isCloudMode && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label htmlFor="ai-api-key-input" className="settings-field-label">
                {currentServerReady ? t('settings.apiKeyOptionalLabel') : t('settings.apiKeyLabel')}
              </label>
              <input
                id="ai-api-key-input"
                type="password"
                className="text-input"
                placeholder={
                  currentServerReady
                    ? t('settings.serverKeyPlaceholder')
                    : t('settings.apiKeyPlaceholder')
                }
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  resetTestOnChange();
                }}
                autoComplete="off"
              />

              <div className="inline-btn-row">
                <button
                  id="btn-test-ai-connection"
                  type="button"
                  className="btn-secondary"
                  disabled={testing || needsKey}
                  onClick={handleTestConnection}
                >
                  <PlugZap size={14} />
                  <span>{testing ? t('settings.testingBtn') : t('settings.testBtn')}</span>
                </button>
              </div>

              {testResult && (
                <div
                  id="ai-test-result"
                  className={`test-result-box ${testResult.ok ? 'ok' : 'err'}`}
                  role={testResult.ok ? 'status' : 'alert'}
                >
                  {testResult.ok ? (
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  ) : (
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rememberKey}
                  onChange={(e) => setRememberKey(e.target.checked)}
                />
                <span>{t('settings.rememberLocal')}</span>
              </label>
              <div className="netlify-env-tip">
                <Server size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{t('settings.netlifyEnvTip')}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                <ShieldCheck size={14} style={{ flexShrink: 0 }} />
                <span>{t('settings.securityNote')}</span>
              </div>
              {needsKey && (
                <div className="inline-alert" style={{ padding: '8px 12px', fontSize: 12 }}>
                  <span>{t('settings.missingKeyWarn')}</span>
                </div>
              )}
            </div>
          )}

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                {t('settings.promptPreviewTitle')}
              </span>
              <button type="button" className="btn-ghost" onClick={handleCopyPrompt}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? t('settings.promptCopied') : t('settings.copyPrompt')}</span>
              </button>
            </div>
            <div className="prompt-box" id="ai-prompt-preview">
              {promptPreview}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('folders.cancel')}
          </button>
          <button id="btn-save-engine-settings" type="button" className="btn-black-sm" onClick={handleSave}>
            {t('settings.saveBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
