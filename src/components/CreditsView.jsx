import { Sparkles, Coins, History } from 'lucide-react';
import { DEMO_PLANS, DEMO_PACKS } from '../data/presets';

export default function CreditsView({
  t,
  lang,
  credits,
  logs,
  onClaimFree,
  onBuyDemoPack,
}) {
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
    <section aria-label={t('credits.title')}>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('credits.title')}</h2>
          <p className="page-subtitle">{t('credits.subtitle')}</p>
        </div>
      </div>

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
          className="btn-primary"
          onClick={onClaimFree}
        >
          <Coins size={16} />
          <span>{t('credits.claimFreeBtn')}</span>
        </button>
      </div>

      <h3 className="credits-section-title">{t('credits.plansTitle')}</h3>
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
              className={plan.popular ? 'btn-primary' : 'btn-dark'}
              onClick={() => onBuyDemoPack(plan)}
            >
              <span>
                {t('credits.addDemoCredits')} (+{plan.credits})
              </span>
            </button>
          </div>
        ))}
      </div>

      <h3 className="credits-section-title">{t('credits.packsTitle')}</h3>
      <div className="packs-grid">
        {DEMO_PACKS.map((pack) => (
          <div key={pack.id} className="plan-card">
            <h4 className="plan-title">{t(pack.titleKey)}</h4>
            <div className="plan-price">
              {lang === 'th' ? pack.priceTh : pack.priceEn}
              <span className="plan-period">{t('credits.oneTime')}</span>
            </div>
            <p className="plan-desc">
              {t('credits.imagesLabel', { count: pack.credits })}
            </p>
            <button
              id={`buy-${pack.id}`}
              type="button"
              className="btn-secondary"
              onClick={() => onBuyDemoPack(pack)}
            >
              <span>
                {t('credits.addDemoCredits')} (+{pack.credits})
              </span>
            </button>
          </div>
        ))}
      </div>

      <h3 className="credits-section-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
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
