import { useState } from 'react';
import { X, Copy, Check, ShieldCheck, Server, PlugZap, AlertCircle, CheckCircle2 } from 'lucide-react';
import { GEMINI_MODELS, OPENAI_MODELS, testAIConnection } from '../engine/aiAdapter';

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
  const [apiKey, setApiKey] = useState(engineSettings.apiKey || '');
  const [rememberKey, setRememberKey] = useState(Boolean(engineSettings.rememberKey));
  const [copied, setCopied] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok: boolean, message: string }

  const serverGeminiReady = Boolean(serverAiStatus?.serverProviders?.gemini);
  const serverOpenaiReady = Boolean(serverAiStatus?.serverProviders?.openai);
  const endpointUnreachable = serverAiStatus?.endpointReachable === false;
  const currentServerReady =
    (mode === 'gemini' && serverGeminiReady) || (mode === 'openai' && serverOpenaiReady);
  const needsKey = mode !== 'instant' && !apiKey.trim() && !currentServerReady;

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

  async function handleTestConnection() {
    if (mode === 'instant' || testing) return;
    setTesting(true);
    setTestResult(null);
    const activeModel = mode === 'gemini' ? geminiModel : openaiModel;
    try {
      const res = await testAIConnection({
        provider: mode,
        apiKey: apiKey.trim(),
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
      apiKey: apiKey.trim(),
      rememberKey,
    });
    onClose();
  }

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
          {endpointUnreachable && (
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

          {mode !== 'instant' && (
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
