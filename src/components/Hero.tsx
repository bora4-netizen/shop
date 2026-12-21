import { ArrowDown, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function Hero() {
  const { t } = useTranslation();
  const scrollToMenu = () => document.querySelector('#menu')?.scrollIntoView({ behavior: 'smooth' });
  const scrollToStory = () => document.querySelector('#story')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section className="relative overflow-hidden bg-[var(--color-cream)] pt-[72px]">
      {/* soft background shapes */}
      <div className="pointer-events-none absolute -top-24 right-[-10%] h-[420px] w-[420px] rounded-full bg-[#EADFD0] dark:bg-[#2F261F] opacity-60 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-[-5%] h-[300px] w-[300px] rounded-full bg-[#F0E3D3] dark:bg-[#2A2018] opacity-70 blur-3xl" />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-2 lg:gap-6 lg:pb-20 lg:pt-16">
        {/* Copy */}
        <div className="relative z-10 max-w-xl">
          <p className="animate-fade-up inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--color-caramel)]" style={{ animationDelay: '0.05s' }}>
            <span className="inline-block h-px w-6 bg-[#B46535]" />
            {t('hero_subtitle')}
          </p>
          <h1
            className="animate-fade-up mt-6 font-serif text-[2.75rem] leading-[1.08] font-semibold tracking-tight text-[var(--color-espresso)] sm:text-5xl lg:text-[3.6rem]"
            style={{ animationDelay: '0.12s' }}
          >
            {t('hero_title')}
            <br />
            <span className="italic text-[var(--color-caramel)]">{t('hero_tagline')}</span>
          </h1>
          <p
            className="animate-fade-up mt-6 max-w-md text-[1.02rem] leading-relaxed text-[var(--color-mocha)]"
            style={{ animationDelay: '0.2s' }}
          >
            {t('hero_description')}
          </p>

          <div className="animate-fade-up mt-9 flex flex-wrap items-center gap-4" style={{ animationDelay: '0.28s' }}>
            <button
              onClick={scrollToMenu}
              className="group inline-flex items-center gap-2 rounded-full bg-[var(--color-caramel)] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(180,101,53,0.25)] transition-all hover:-translate-y-0.5 hover:bg-[var(--color-caramel-dark)] hover:shadow-[0_12px_28px_rgba(180,101,53,0.3)]"
            >
              {t('nav_menu')}
              <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
            </button>
            <button
              onClick={scrollToStory}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-transparent px-7 py-3.5 text-sm font-semibold text-[var(--color-espresso)] transition-all hover:border-[var(--color-caramel)] hover:text-[var(--color-caramel)]"
            >
              {t('nav_ourstory')}
            </button>
          </div>

          <div className="animate-fade-up mt-10 flex items-center gap-6 text-sm text-[var(--color-mocha)]" style={{ animationDelay: '0.36s' }}>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[var(--color-caramel)]" />
              <span>{t('nav_visitus')}</span>
            </div>
          </div>

          {/* Mini stats */}
          <div className="animate-fade-up mt-10 flex gap-10 border-t border-[var(--color-border)] pt-7" style={{ animationDelay: '0.44s' }}>
            {[
              { value: t('direct_trade'), label: t('direct_trade_label') },
              { value: t('cold_brew'), label: t('cold_brew_label') },
              { value: t('rating'), label: t('rating_label') },
            ].map((s) => (
              <div key={s.label}>
                <p className="font-serif text-2xl font-semibold text-[var(--color-espresso)]">{s.value}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--color-mocha)]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Image */}
        <div className="animate-fade-up relative" style={{ animationDelay: '0.2s' }}>
          <div className="relative mx-auto aspect-[4/5] max-w-[540px] overflow-hidden rounded-[2rem] bg-[#E8DDD0] dark:bg-[#2A221D] shadow-[0_20px_60px_rgba(43,30,22,0.13)]">
            <img
              src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80"
              alt="A beautifully poured latte with latte art on a wooden table"
              className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
              loading="eager"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--color-espresso)]/20 via-transparent to-transparent" />
          </div>
          {/* Floating card */}
          <div className="absolute -bottom-5 -left-2 sm:-left-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-cream)]/95 px-5 py-4 shadow-[0_10px_30px_rgba(43,30,22,0.1)] backdrop-blur">
            <p className="font-serif text-lg font-semibold text-[var(--color-espresso)]">{t('house_favorite')}</p>
            <p className="mt-1 text-sm text-[var(--color-mocha)]">{t('velvet_oat_latte')}</p>
          </div>
          {/* Floating badge */}
          <div className="absolute -right-2 top-8 sm:-right-4 rounded-full bg-[var(--color-espresso)] px-5 py-3 text-sm font-medium text-[var(--color-cream)] shadow-lg">
            <span className="text-[var(--color-caramel-light)]">✦</span> {t('roasted_weekly')}
          </div>
        </div>
      </div>

      {/* bottom divider */}
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--color-latte)] to-transparent" />
      </div>
    </section>
  );
}