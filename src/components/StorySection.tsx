import { useEffect, useRef, useState } from 'react';
import { useCountUp } from '../hooks';

export function StorySection() {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  return (
    <section id="story" className="scroll-mt-24 bg-[#F3EBE1] dark:bg-[#241D18] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Image collage */}
          <div className="relative">
            <div className="aspect-[4/5] overflow-hidden rounded-[2rem] bg-[#DDD0BE] dark:bg-[#4A3C31] shadow-[0_18px_50px_rgba(43,30,22,0.1)]">
              <img
                src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=80"
                alt="Barista pouring coffee in a warm café"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
            <div className="absolute -bottom-6 -right-3 hidden w-44 overflow-hidden rounded-2xl border-4 border-[#F3EBE1] dark:border-[#241D18] shadow-lg sm:block md:w-56">
              <img
                src="https://images.unsplash.com/photo-1511537190424-bbbab87ac5eb?auto=format&fit=crop&w=800&q=80"
                alt="Coffee beans close up"
                className="aspect-[4/5] w-full object-cover"
                loading="lazy"
              />
            </div>
            <div className="absolute -left-4 top-8 rounded-2xl bg-[#2B1E16] dark:bg-[#B46535] px-5 py-4 text-[#FAF6F0] shadow-xl sm:-left-6">
              <p className="font-serif text-2xl font-semibold text-[#DDB892]">Since 2018</p>
              <p className="mt-1 text-xs tracking-wide text-[#D8CABB]">Brewing with care</p>
            </div>
          </div>

          {/* Copy */}
          <div className="lg:pl-4">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#B46535] dark:text-[#D4895A]">
              <span className="inline-block h-px w-6 bg-[#B46535]" />
              Our Story
            </p>
            <h2 className="mt-5 font-serif text-4xl font-semibold leading-tight tracking-tight text-[#2B1E16] dark:text-[#F5EEE6] sm:text-5xl">
              Rooted in craft,
              <br />
              <span className="italic text-[#B46535] dark:text-[#D4895A]">poured with purpose.</span>
            </h2>
            <div className="mt-6 space-y-4 text-[0.98rem] leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">
              <p>
                Roast &amp; Ritual began with a simple belief: a great cup of coffee can slow the world down.
                We work directly with smallholder farmers across Ethiopia, Colombia, and Guatemala, building
                relationships that honor the people and places behind every bean.
              </p>
              <p>
                Our beans are roasted weekly in small batches right here in the neighborhood, then brewed with
                care by baristas who love the ritual as much as you do. No shortcuts, no noise — just honest
                coffee, made beautifully.
              </p>
            </div>

            <div className="mt-8 flex items-center gap-4 border-l-2 border-[#D4B89A] dark:border-[#4A3C31] pl-5">
              <p className="font-serif text-lg italic leading-relaxed text-[#5A4A3C] dark:text-[#D8CABB]">
                "We believe the best mornings start slow — with a warm cup and a moment that's yours."
              </p>
            </div>

            {/* Stats */}
            <div ref={sectionRef} className="mt-10 grid grid-cols-3 gap-6 border-t border-[#DCCEBB] dark:border-[#3A2F26] pt-8">
              <Stat value={100} suffix="%" label="Direct Trade" start={visible} />
              <StatText value="Weekly" label="Small-Batch Roasts" visible={visible} />
              <Stat value={3} suffix="" label="Local Origins" start={visible} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, suffix, label, start }: { value: number; suffix: string; label: string; start: boolean }) {
  const n = useCountUp(value, 1400, start);
  return (
    <div>
      <p className="font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6] sm:text-4xl">
        {n}
        <span className="text-[#B46535] dark:text-[#D4895A]">{suffix}</span>
      </p>
      <p className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-[#6F5B4B] dark:text-[#CFC0B0]">{label}</p>
    </div>
  );
}

function StatText({ value, label, visible }: { value: string; label: string; visible: boolean }) {
  return (
    <div className={`transition-all duration-700 ${visible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
      <p className="font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6] sm:text-4xl">
        {value}
      </p>
      <p className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-[#6F5B4B] dark:text-[#CFC0B0]">{label}</p>
    </div>
  );
}
