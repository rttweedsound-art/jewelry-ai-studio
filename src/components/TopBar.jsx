import { Coins } from 'lucide-react';

function DiamondIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 4h11L21 9.5 12 20 3 9.5 6.5 4Z"
        stroke="currentColor"
        strokeWidth="1.7"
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

export default function TopBar({ t, credits, lang, onToggleLang, onGoHome, onGoProfile }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button id="brand-home-btn" type="button" className="topbar-brand" onClick={onGoHome}>
          <span className="brand-mark-box">
            <DiamondIcon />
          </span>
          <h1 className="brand-title">{t('brand.name')}</h1>
        </button>

        <div className="topbar-actions">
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

          <button id="header-credit-pill" type="button" className="credit-pill" onClick={onGoProfile}>
            <Coins size={14} />
            <span className="mono-num">{credits}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
