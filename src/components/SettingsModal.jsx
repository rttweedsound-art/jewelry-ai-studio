import { useState } from 'react';
import { X, Copy, Check, ShieldCheck } from 'lucide-react';

export default function SettingsModal({
  t,
  engineSettings,
  promptPreview,
  onSave,
  onClose,
}) {
  const [mode, setMode] = useState(engineSettings.mode || 'instant');
  const [apiKey, setApiKey] = useState(engineSettings.apiKey || '');
  const [rememberKey, setRememberKey] = useState(Boolean(engineSettings.rememberKey));
  const [copied, setCopied] = useState(false);

  const needsKey = mode !== 'instant' && !apiKey.trim();

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(promptPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleSave() {
    onSave({ mode, apiKey: apiKey.trim(), rememberKey });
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
          <button
            id="engine-opt-instant"
            type="button"
            className={`engine-card ${mode === 'instant' ? 'active' : ''}`}
            onClick={() => setMode('instant')}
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
            onClick={() => setMode('gemini')}
          >
            <div className="engine-card-head">
              <span>{t('settings.geminiTitle')}</span>
              {mode === 'gemini' && (
                <span className="nav-badge">{t('settings.activeBadge')}</span>
              )}
            </div>
            <div className="engine-card-desc">{t('settings.geminiNote')}</div>
          </button>

          <button
            id="engine-opt-openai"
            type="button"
            className={`engine-card ${mode === 'openai' ? 'active' : ''}`}
            onClick={() => setMode('openai')}
          >
            <div className="engine-card-head">
              <span>{t('settings.openaiTitle')}</span>
              {mode === 'openai' && (
                <span className="nav-badge">{t('settings.activeBadge')}</span>
              )}
            </div>
            <div className="engine-card-desc">{t('settings.openaiNote')}</div>
          </button>

          {mode !== 'instant' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label htmlFor="ai-api-key-input" style={{ fontSize: 12.5, fontWeight: 600 }}>
                {t('settings.apiKeyLabel')}
              </label>
              <input
                id="ai-api-key-input"
                type="password"
                className="text-input"
                placeholder={t('settings.apiKeyPlaceholder')}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                autoComplete="off"
              />
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rememberKey}
                  onChange={(e) => setRememberKey(e.target.checked)}
                />
                <span>{t('settings.rememberLocal')}</span>
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                <ShieldCheck size={14} />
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
