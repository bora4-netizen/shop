import { ArrowDown, MapPin } from 'lucide-react';

export function Hero() {
  const scrollToMenu = () => document.querySelector('#menu')?.scrollIntoView({ behavior: 'smooth' });
  const scrollToStory = () => document.querySelector('#story')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section className="relative overflow-hidden bg-[#FAF6F0] pt-[72px]">
      {/* soft background shapes */}
      <div className="pointer-events-none absolute -top-24 right-[-10%] h-[420px] w-[420px] rounded-full bg-[#EADFD0] opacity-60 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-[-5%] h-[300px] w-[300px] rounded-full bg-[#F0E3D3] opacity-70 blur-3xl" />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-2 lg:gap-6 lg:pb-20 lg:pt-16">
        {/* Copy */}
        <div className="relative z-10 max-w-xl">
          <p className="animate-fade-up inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#B46535]" style={{ animationDelay: '0.05s' }}>
            <span className="inline-block h-px w-6 bg-[#B46535]" />
            Specialty Coffee · Est. 2018
          </p>
          <h1
            className="animate-fade-up mt-6 font-serif text-[2.75rem] leading-[1.08] font-semibold tracking-tight text-[#2B1E16] sm:text-5xl lg:text-[3.6rem]"
            style={{ animationDelay: '0.12s' }}
          >
            Your daily ritual,
            <br />
            <span className="italic text-[#B46535]">beautifully brewed.</span>
          </h1>
          <p
            className="animate-fade-up mt-6 max-w-md text-[1.02rem] leading-relaxed text-[#6F5B4B]"
            style={{ animationDelay: '0.2s' }}
          >
            Thoughtfully sourced beans, roasted in small batches, and crafted by hands that care.
            Slow down, sip well, and make it a moment.
          </p>

          <div className="animate-fade-up mt-9 flex flex-wrap items-center gap-4" style={{ animationDelay: '0.28s' }}>
            <button
              onClick={scrollToMenu}
              className="group inline-flex items-center gap-2 rounded-full bg-[#B46535] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(180,101,53,0.25)] transition-all hover:-translate-y-0.5 hover:bg-[#9A5230] hover:shadow-[0_12px_28px_rgba(180,101,53,0.3)]"
            >
              Explore the Menu
              <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
            </button>
            <button
              onClick={scrollToStory}
              className="inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-transparent px-7 py-3.5 text-sm font-semibold text-[#2B1E16] transition-all hover:border-[#B46535] hover:text-[#B46535]"
            >
              Our Story
            </button>
          </div>

          <div className="animate-fade-up mt-10 flex items-center gap-6 text-sm text-[#6F5B4B]" style={{ animationDelay: '0.36s' }}>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#B46535]" />
              <span>128 Willow Lane, San Francisco</span>
            </div>
          </div>

          {/* Mini stats */}
          <div className="animate-fade-up mt-10 flex gap-10 border-t border-[#E0D3C3] pt-7" style={{ animationDelay: '0.44s' }}>
            {[
              { value: '100%', label: 'Direct trade' },
              { value: '18hr', label: 'Cold brew steep' },
              { value: '4.9★', label: 'Loved by locals' },
            ].map((s) => (
              <div key={s.label}>
                <p className="font-serif text-2xl font-semibold text-[#2B1E16]">{s.value}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#6F5B4B]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Image */}
        <div className="animate-fade-up relative" style={{ animationDelay: '0.2s' }}>
          <div className="relative mx-auto aspect-[4/5] max-w-[540px] overflow-hidden rounded-[2rem] bg-[#E8DDD0] shadow-[0_20px_60px_rgba(43,30,22,0.13)]">
            <img
              src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80"
              alt="A beautifully poured latte with latte art on a wooden table"
              className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
              loading="eager"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2B1E16]/20 via-transparent to-transparent" />
          </div>
          {/* Floating card */}
          <div className="absolute -bottom-5 -left-2 sm:-left-6 rounded-2xl border border-[#E0D3C3] bg-[#FAF6F0]/95 px-5 py-4 shadow-[0_10px_30px_rgba(43,30,22,0.1)] backdrop-blur">
            <p className="font-serif text-lg font-semibold text-[#2B1E16]">House Favorite</p>
            <p className="mt-1 text-sm text-[#6F5B4B]">Velvet Oat Latte — smooth, nutty, balanced</p>
          </div>
          {/* Floating badge */}
          <div className="absolute -right-2 top-8 sm:-right-4 rounded-full bg-[#2B1E16] px-5 py-3 text-sm font-medium text-[#FAF6F0] shadow-lg">
            <span className="text-[#D4A87A]">✦</span> Roasted weekly
          </div>
        </div>
      </div>

      {/* bottom divider */}
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-[#DCCEBB] to-transparent" />
      </div>
    </section>
  );
}
