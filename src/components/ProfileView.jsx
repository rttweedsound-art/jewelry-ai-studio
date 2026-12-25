import { Sparkles, Coins, History, Cpu, Globe } from 'lucide-react';
import { DEMO_PLANS, DEMO_PACKS } from '../data/presets';
import { getModelShortLabel } from '../engine/aiAdapter';

export default function ProfileView({
  t,
  lang,
  onToggleLang,
  credits,
  logs,
  engineSettings,
  serverAiStatus,
  onOpenSettings,
  onClaimFree,
  onBuyDemoPack,
}) {
  const mode = engineSettings?.mode || 'instant';
  const serverReady =
    (mode === 'netlify-gemini' && Boolean(serverAiStatus?.serverProviders?.netlifyGemini)) ||
    (mode === 'gemini' && Boolean(serverAiStatus?.serverProviders?.gemini)) ||
    (mode === 'openai' && Boolean(serverAiStatus?.serverProviders?.openai)) ||
    (mode === 'comfyui' && Boolean(serverAiStatus?.serverProviders?.comfyui));
  const modelId =
    mode === 'gemini' || mode === 'netlify-gemini'
      ? engineSettings?.geminiModel
      : mode === 'openai'
        ? engineSettings?.openaiModel
        : engineSettings?.comfyPreset;
  const engineLabel =
    mode === 'instant'
      ? t('engine.badgeInstant')
      : mode === 'comfyui'
        ? `${getModelShortLabel(mode, modelId)}${engineSettings?.comfyUrl ? ` · ${engineSettings.comfyUrl}` : ''}`
        : `${getModelShortLabel(mode, modelId)}${serverReady ? ` · ${t('settings.serverKeyBadge')}` : ''}`;

  function formatLogLabel(log) {
    if (log.labelKey === 'credits.logGenerate') {
      return t('credits.logGenerate', { format: log.meta || '' });
    }
    if (log.labelKey === 'credits.logPack') {
      return t('credits.logPack', { name: log.meta || '' });
    }
    if (log.labelKey) return t(log.labelKey);
    return log.label || '';
  }

  return (
    <section className="profile-stack" aria-label={t('credits.title')}>
      <div>
        <h2 className="page-title-lg">{t('credits.title')}</h2>
        <p className="page-subtitle">{t('credits.subtitle')}</p>
      </div>

      {/* Hero Credits Card */}
      <div className="credits-hero">
        <div>
          <div className="demo-chip">
            <Sparkles size={13} />
            <span>{t('credits.demoBadge')}</span>
          </div>
          <div className="credits-balance-num" id="credits-balance-value">
            {credits}
          </div>
          <div className="credits-balance-label">
            {t('credits.currentBalance')} ({t('credits.creditsUnit')})
          </div>
        </div>

        <button
          id="btn-claim-free-credits"
          type="button"
          className="btn-gold"
          onClick={onClaimFree}
        >
          <Coins size={16} />
          <span>{t('credits.claimFreeBtn')}</span>
        </button>
      </div>

      {/* AI Engine Quick Row */}
      <div className="profile-row-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="transform-icon-box" style={{ width: 42, height: 42, borderRadius: 12 }}>
            <Cpu size={19} color="#141416" />
          </span>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t('credits.engineSectionTitle')}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{engineLabel}</div>
          </div>
        </div>
        <button
          id="btn-open-engine-settings"
          type="button"
          className="btn-black-sm"
          onClick={onOpenSettings}
        >
          {t('credits.openEngineSettings')}
        </button>
      </div>

      {/* Language Row */}
      <div className="profile-row-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="transform-icon-box" style={{ width: 42, height: 42, borderRadius: 12 }}>
            <Globe size={19} color="#141416" />
          </span>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t('credits.languageTitle')}</div>
        </div>
        <div className="lang-toggle">
          <button
            type="button"
            className={`lang-btn ${lang === 'th' ? 'active' : ''}`}
            onClick={() => onToggleLang('th')}
          >
            ไทย
          </button>
          <button
            type="button"
            className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
            onClick={() => onToggleLang('en')}
          >
            EN
          </button>
        </div>
      </div>

      <h3 className="step-heading" style={{ marginTop: 6 }}>{t('credits.plansTitle')}</h3>
      <div className="plans-grid">
        {DEMO_PLANS.map((plan) => (
          <div key={plan.id} className={`plan-card ${plan.popular ? 'popular' : ''}`}>
            {plan.popular && (
              <span className="popular-badge">{t('credits.popularBadge')}</span>
            )}
            <h4 className="plan-title">{t(plan.titleKey)}</h4>
            <div className="plan-price">
              {lang === 'th' ? plan.priceTh : plan.priceEn}
              <span className="plan-period">{t(plan.periodKey)}</span>
            </div>
            <p className="plan-desc">{t(plan.descKey)}</p>
            <button
              id={`buy-${plan.id}`}
              type="button"
              className={plan.popular ? 'btn-black-sm' : 'btn-secondary'}
              onClick={() => onBuyDemoPack(plan)}
            >
              {t('credits.addDemoCredits')} (+{plan.credits})
            </button>
          </div>
        ))}
      </div>

      <h3 className="step-heading" style={{ marginTop: 6 }}>{t('credits.packsTitle')}</h3>
      <div className="packs-grid">
        {DEMO_PACKS.map((pack) => (
          <div key={pack.id} className="plan-card">
            <h4 className="plan-title">{t(pack.titleKey)}</h4>
            <div className="plan-price">
              {lang === 'th' ? pack.priceTh : pack.priceEn}
              <span className="plan-period">{t('credits.oneTime')}</span>
            </div>
            <p className="plan-desc">{t('credits.imagesLabel', { count: pack.credits })}</p>
            <button
              id={`buy-${pack.id}`}
              type="button"
              className="btn-secondary"
              onClick={() => onBuyDemoPack(pack)}
            >
              {t('credits.addDemoCredits')} (+{pack.credits})
            </button>
          </div>
        ))}
      </div>

      <h3 className="step-heading" style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 6 }}>
        <History size={16} />
        <span>{t('credits.historyTitle')}</span>
      </h3>
      <div className="ledger-card" id="credit-history-list">
        {logs.length === 0 ? (
          <div className="ledger-row">
            <span className="ledger-label" style={{ color: 'var(--ink-muted)' }}>
              {t('credits.historyEmpty')}
            </span>
          </div>
        ) : (
          logs.slice(0, 20).map((log) => (
            <div key={log.id} className="ledger-row">
              <div>
                <div className="ledger-label">{formatLogLabel(log)}</div>
                <div className="ledger-time">
                  {new Date(log.createdAt).toLocaleString(
                    lang === 'th' ? 'th-TH' : 'en-US',
                    { dateStyle: 'medium', timeStyle: 'short' }
                  )}
                </div>
              </div>
              <span className={`ledger-delta ${log.delta >= 0 ? 'pos' : 'neg'}`}>
                {log.delta >= 0 ? `+${log.delta}` : log.delta}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
