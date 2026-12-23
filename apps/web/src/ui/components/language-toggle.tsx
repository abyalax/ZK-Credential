import { useTranslation } from 'react-i18next';

function UkFlagIcon() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-5 w-5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
      aria-hidden="true"
    >
      <clipPath id="uk-circle">
        <circle cx="32" cy="32" r="32" />
      </clipPath>
      <g clipPath="url(#uk-circle)">
        {/* Blue background */}
        <rect width="64" height="64" fill="#012169" />
        {/* White diagonals */}
        <path d="M0,0 L64,64 M64,0 L0,64" stroke="#FFFFFF" strokeWidth="11" />
        {/* Red diagonals */}
        <path d="M0,0 L64,64 M64,0 L0,64" stroke="#C8102E" strokeWidth="6" />
        {/* White cross */}
        <path d="M32,0 V64 M0,32 H64" stroke="#FFFFFF" strokeWidth="18" />
        {/* Red cross */}
        <path d="M32,0 V64 M0,32 H64" stroke="#C8102E" strokeWidth="11" />
      </g>
    </svg>
  );
}

function IdFlagIcon() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-5 w-5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
      aria-hidden="true"
    >
      <clipPath id="id-circle">
        <circle cx="32" cy="32" r="32" />
      </clipPath>
      <g clipPath="url(#id-circle)">
        <rect x="0" y="0" width="64" height="32" fill="#CE1126" />
        <rect x="0" y="32" width="64" height="32" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function LanguageToggle() {
  const { i18n } = useTranslation();
  const isEnglish = !i18n.language?.startsWith('id');

  const handleSelect = async (lang: 'en' | 'id') => {
    if ((lang === 'en') === isEnglish) return;
    await i18n.changeLanguage(lang);
  };

  return (
    <div className="relative inline-flex items-center rounded-full border border-neutral-200/90 bg-[#f4f5f7] p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]">
      {/* Floating white pill thumb */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isEnglish ? 'translate-x-0' : 'translate-x-full'
        }`}
      />

      {/* EN Option */}
      <button
        type="button"
        onClick={() => handleSelect('en')}
        aria-pressed={isEnglish}
        className={`relative z-10 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium tracking-wide transition-all duration-200 ${
          isEnglish ? 'text-neutral-800 opacity-100' : 'text-neutral-500 opacity-50 hover:opacity-80'
        }`}
      >
        <UkFlagIcon />
        <span>EN</span>
      </button>

      {/* ID Option */}
      <button
        type="button"
        onClick={() => handleSelect('id')}
        aria-pressed={!isEnglish}
        className={`relative z-10 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium tracking-wide transition-all duration-200 ${
          !isEnglish ? 'text-neutral-800 opacity-100' : 'text-neutral-500 opacity-50 hover:opacity-80'
        }`}
      >
        <IdFlagIcon />
        <span>ID</span>
      </button>
    </div>
  );
}
