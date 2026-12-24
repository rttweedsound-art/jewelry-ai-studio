import { Camera, Images, Coins, Cpu } from 'lucide-react';

function DiamondEmblem() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 4h11L21 9.5 12 20 3 9.5 6.5 4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M3 9.5h18M9 4l-2 5.5L12 20l5-10.5L15 4"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        opacity="0.72"
      />
    </svg>
  );
}

export default function Header({
  t,
  activeView,
  onSelectView,
  galleryCount,
  credits,
  lang,
  onToggleLang,
  engineMode,
  onOpenSettings,
}) {
  const isByok = engineMode !== 'instant';
  const engineLabel =
    engineMode === 'gemini'
      ? t('engine.badgeGemini')
      : engineMode === 'openai'
        ? t('engine.badgeOpenai')
        : t('engine.badgeInstant');

  return (
    <header className="atelier-header">
      <div className="header-inner">
        <button
          id="brand-home-btn"
          type="button"
          className="brand-mark"
          onClick={() => onSelectView('studio')}
        >
          <span className="brand-emblem">
            <DiamondEmblem />
          </span>
          <span>
            <h1 className="brand-title">{t('brand.name')}</h1>
            <span className="brand-subtitle">{t('brand.subtitle')}</span>
          </span>
        </button>

        <nav className="header-nav" aria-label="Primary">
          <button
            id="nav-studio"
            type="button"
            className={`nav-tab ${activeView === 'studio' ? 'active' : ''}`}
            onClick={() => onSelectView('studio')}
          >
            <Camera size={15} />
            <span>{t('nav.studio')}</span>
          </button>
          <button
            id="nav-gallery"
            type="button"
            className={`nav-tab ${activeView === 'gallery' ? 'active' : ''}`}
            onClick={() => onSelectView('gallery')}
          >
            <Images size={15} />
            <span>{t('nav.gallery')}</span>
            {galleryCount > 0 && <span className="nav-badge">{galleryCount}</span>}
          </button>
          <button
            id="nav-credits"
            type="button"
            className={`nav-tab ${activeView === 'credits' ? 'active' : ''}`}
            onClick={() => onSelectView('credits')}
          >
            <Coins size={15} />
            <span>{t('nav.credits')}</span>
          </button>
        </nav>

        <div className="header-actions">
          <button
            id="btn-open-engine-settings"
            type="button"
            className="engine-pill"
            onClick={onOpenSettings}
            title={t('settings.title')}
          >
            <span className={`engine-dot ${isByok ? 'byok' : ''}`} />
            <Cpu size={14} />
            <span className="engine-pill-label">{engineLabel}</span>
          </button>

          <div className="lang-toggle" role="group" aria-label="Language">
            <button
              id="lang-th"
              type="button"
              className={`lang-btn ${lang === 'th' ? 'active' : ''}`}
              onClick={() => onToggleLang('th')}
            >
              ไทย
            </button>
            <button
              id="lang-en"
              type="button"
              className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => onToggleLang('en')}
            >
              EN
            </button>
          </div>

          <button
            id="header-credit-pill"
            type="button"
            className="credit-pill"
            onClick={() => onSelectView('credits')}
          >
            <Coins size={13} />
            <span className="mono-num">{credits}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
