import { useMemo, useState } from 'react';
import { Search, X, Heart, Plus, SlidersHorizontal, Coffee, Ban } from 'lucide-react';
import type { MenuItem } from '../types';
import { useStore } from '../store';
import { formatPrice, defaultOptionsFor } from '../utils';

type FilterTag = 'Iced' | 'Hot' | 'Vegan' | 'Dairy-Free' | 'Gluten-Free' | 'Best Seller';
const FILTER_TAGS: FilterTag[] = ['Iced', 'Hot', 'Vegan', 'Dairy-Free', 'Gluten-Free', 'Best Seller'];

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'popularity';
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'popularity', label: 'Popularity' },
];

export function MenuSection() {
  const [categoryId, setCategoryId] = useState('all');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<FilterTag[]>([]);
  const [sort, setSort] = useState<SortKey>('featured');

  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const favorites = useStore((s) => s.favorites);
  const favoritesOnly = useStore((s) => s.favoritesOnly);
  const setFavoritesOnly = useStore((s) => s.setFavoritesOnly);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const openItemModal = useStore((s) => s.openItemModal);
  const addToCart = useStore((s) => s.addToCart);

  const categoryOptions = useMemo(() => {
    const options = [{ id: 'all', name: 'All' }];
    if (categories.length > 0) {
      for (const category of categories) {
        if (category.name && category.name.toLowerCase() !== 'all') {
          options.push({ id: category.id, name: category.name });
        }
      }
      return options;
    }
    const seen = new Set<string>();
    for (const product of products) {
      const name = product.category?.trim();
      if (!name || name.toLowerCase() === 'all' || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      options.push({ id: `name:${name}`, name });
    }
    return options;
  }, [categories, products]);

  const activeCategory = categoryOptions.find((c) => c.id === categoryId) ?? categoryOptions[0];
  const isFilteredCategory = activeCategory.id !== 'all';

  const toggleFilter = (f: FilterTag) => {
    setFilters((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  };

  const resetAll = () => {
    setCategoryId('all');
    setQuery('');
    setFilters([]);
    setSort('featured');
    setFavoritesOnly(false);
  };

  const filtered = useMemo(() => {
    let items: MenuItem[] = [...products];
    if (favoritesOnly) items = items.filter((i) => favorites.includes(i.id));
    if (activeCategory.id !== 'all') {
      const selectedId = activeCategory.id;
      const selectedName = activeCategory.name.trim().toLowerCase();
      items = items.filter(
        (i) =>
          (Boolean(i.categoryId) && i.categoryId === selectedId) ||
          i.category.trim().toLowerCase() === selectedName,
      );
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.tastingNotes.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q),
      );
    }
    if (filters.length > 0) {
      items = items.filter((i) => filters.every((f) => i.tags.includes(f)));
    }
    switch (sort) {
      case 'price-asc':
        items.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        items.sort((a, b) => b.price - a.price);
        break;
      case 'popularity':
        items.sort((a, b) => b.popularity - a.popularity);
        break;
      default:
        items.sort((a, b) => {
          const ab = a.tags.includes('Best Seller') ? 1 : 0;
          const bb = b.tags.includes('Best Seller') ? 1 : 0;
          if (bb !== ab) return bb - ab;
          return b.popularity - a.popularity;
        });
    }
    return items;
  }, [products, activeCategory, query, filters, sort, favoritesOnly, favorites]);

  const handleQuickAdd = (e: React.MouseEvent, item: MenuItem) => {
    e.stopPropagation();
    if (!item.inStock) return;
    addToCart(item, defaultOptionsFor(item), 1);
  };

  const handleFavorite = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    toggleFavorite(id);
  };

  return (
    <section id="menu" className="scroll-mt-24 bg-[#FAF6F0] dark:bg-[#141110] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#B46535] dark:text-[#D4895A]">
            <span className="inline-block h-px w-6 bg-[#B46535]" />
            The Menu
            <span className="inline-block h-px w-6 bg-[#B46535]" />
          </p>
          <h2 className="mt-5 font-serif text-4xl font-semibold tracking-tight text-[#2B1E16] dark:text-[#F5EEE6] sm:text-5xl">
            Crafted for every mood
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[0.98rem] leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">
            From bold espresso to slow-steeped cold brew, every cup is made with intention and the finest seasonal beans.
          </p>
        </div>

        {favoritesOnly && (
          <div className="mx-auto mt-8 flex max-w-lg items-center justify-between gap-4 rounded-xl border border-[#E8D7C8] dark:border-[#3A2F26] bg-[#F7F0E7] dark:bg-[#1E1916] px-4 py-3">
            <p className="flex items-center gap-2 text-sm text-[#2B1E16] dark:text-[#F5EEE6]">
              <Heart className="h-4 w-4 fill-[#B46535] text-[#B46535] dark:text-[#D4895A]" />
              Showing your saved favorites
            </p>
            <button
              onClick={() => setFavoritesOnly(false)}
              className="text-sm font-medium text-[#B46535] dark:text-[#D4895A] underline underline-offset-2 hover:text-[#9A5230] dark:hover:text-[#E09A6C]"
            >
              Show all
            </button>
          </div>
        )}

        <div className="mt-12 space-y-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7A6A] dark:text-[#A89888]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search drinks, flavors, notes..."
                className="w-full rounded-full border border-[#E0D3C3] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] py-3 pl-11 pr-10 text-sm text-[#2B1E16] dark:text-[#F5EEE6] placeholder:text-[#9A8C7C] dark:placeholder:text-[#8A7E72] transition focus:border-[#B46535] dark:focus:border-[#D4895A] focus:bg-white dark:focus:bg-[#1B1613]"
                aria-label="Search menu"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">
                <SlidersHorizontal className="h-4 w-4" />
                <span className="hidden sm:inline">Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="rounded-full border border-[#E0D3C3] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] px-3 py-2.5 text-sm text-[#2B1E16] dark:text-[#F5EEE6] focus:border-[#B46535] dark:focus:border-[#D4895A]"
                  aria-label="Sort menu"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              <span className="ml-auto text-sm text-[#8A7A6A] dark:text-[#A89888] md:ml-2">
                {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((c) => {
              const active = c.id === activeCategory.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                    active
                      ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0] shadow-sm'
                      : 'bg-[#F0E8DC] dark:bg-[#241D18] text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#E8DDD0] dark:hover:bg-[#2A221D] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A] dark:text-[#A89888]">Filter:</span>
            {FILTER_TAGS.map((f) => {
              const active = filters.includes(f);
              return (
                <button
                  key={f}
                  onClick={() => toggleFilter(f)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'border-[#B46535] dark:border-[#D4895A] bg-[#B46535]/10 text-[#B46535] dark:text-[#D4895A]'
                      : 'border-[#E0D3C3] dark:border-[#3A2F26] bg-transparent text-[#6F5B4B] dark:text-[#CFC0B0] hover:border-[#CDBBA6] dark:hover:border-[#5A4A3E] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]'
                  }`}
                >
                  {f}
                </button>
              );
            })}
            {(filters.length > 0 || query || isFilteredCategory || favoritesOnly) && (
              <button
                onClick={resetAll}
                className="ml-2 text-xs font-medium text-[#B46535] dark:text-[#D4895A] underline underline-offset-2 hover:text-[#9A5230] dark:hover:text-[#E09A6C]"
              >
                Reset all
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mx-auto mt-16 flex max-w-md flex-col items-center rounded-2xl border border-dashed border-[#DCCEBB] dark:border-[#3A2F26] bg-[#F7F2EA] dark:bg-[#1E1916] px-8 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EFE6D9] dark:bg-[#221C18] text-[#B46535] dark:text-[#D4895A]">
              <Coffee className="h-7 w-7" />
            </div>
            <h3 className="mt-5 font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Nothing matches</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">
              We couldn't find anything for that search. Try adjusting your filters or explore a different category.
            </p>
            <button
              onClick={resetAll}
              className="mt-6 rounded-full bg-[#2B1E16] dark:bg-[#B46535] px-6 py-2.5 text-sm font-medium text-[#FAF6F0] transition hover:bg-[#3A2A1F] dark:hover:bg-[#C9723F]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => (
              <MenuCard
                key={item.id}
                item={item}
                isFavorite={favorites.includes(item.id)}
                onOpen={() => { if (item.inStock) openItemModal(item); }}
                onQuickAdd={(e) => handleQuickAdd(e, item)}
                onFavorite={(e) => handleFavorite(e, item.id)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function MenuCard({
  item,
  isFavorite,
  onOpen,
  onQuickAdd,
  onFavorite,
}: {
  item: MenuItem;
  isFavorite: boolean;
  onOpen: () => void;
  onQuickAdd: (e: React.MouseEvent) => void;
  onFavorite: (e: React.MouseEvent) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const out = !item.inStock;
  return (
    <article
      onClick={onOpen}
      onKeyDown={(e) => { if (!out && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
      role="button"
      tabIndex={out ? -1 : 0}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] transition-all duration-300 ${
        out ? 'opacity-75' : 'cursor-pointer hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(43,30,22,0.09)]'
      } focus-visible:outline-[#B46535]`}
      aria-disabled={out}
    >
      <div className="relative aspect-[4/3.6] overflow-hidden bg-[#EDE3D6] dark:bg-[#2A221D]">
        {imgError ? (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EDE3D6] dark:from-[#2A221D] to-[#DDD0BE] dark:to-[#3A2F26]">
            <div className="text-center">
              <Coffee className="mx-auto h-10 w-10 text-[#B46535]/50 dark:text-[#D4895A]/50" />
              <p className="mt-2 font-serif text-sm text-[#8A7A6A] dark:text-[#A89888]">{item.name}</p>
            </div>
          </div>
        ) : (
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-transform duration-500 ${out ? 'grayscale-[30%]' : 'group-hover:scale-[1.04]'}`}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2B1E16]/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {out && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2B1E16]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FAF6F0] shadow-sm backdrop-blur">
              <Ban className="h-3 w-3" /> Out of Stock
            </span>
          )}
          {!out && item.tags.includes('Best Seller') && (
            <span className="rounded-full bg-[#FAF6F0]/95 dark:bg-[#141110]/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#2B1E16] dark:text-[#F5EEE6] shadow-sm backdrop-blur">
              Best Seller
            </span>
          )}
          {!out && item.isDrink && item.defaultTemp === 'Iced' && (
            <span className="rounded-full bg-[#DCEBEF]/95 dark:bg-[#15303A]/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#3E6B78] dark:text-[#8FC7D4] shadow-sm backdrop-blur">
              Iced
            </span>
          )}
        </div>

        <button
          onClick={onFavorite}
          aria-label={isFavorite ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`}
          aria-pressed={isFavorite}
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF6F0]/92 dark:bg-[#141110]/92 text-[#6F5B4B] dark:text-[#CFC0B0] shadow-sm backdrop-blur transition hover:scale-105 hover:text-[#B46535] dark:hover:text-[#D4895A]"
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#B46535] text-[#B46535] dark:text-[#D4895A]' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A08E7C] dark:text-[#B0A090]">{item.category}</p>
            <h3 className="mt-1 font-serif text-[1.2rem] font-semibold leading-snug text-[#2B1E16] dark:text-[#F5EEE6]">{item.name}</h3>
          </div>
          <p className="mt-1 shrink-0 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{formatPrice(item.price)}</p>
        </div>
        <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">{item.description}</p>
        <p className="mt-2 text-[11px] italic text-[#9A8776] dark:text-[#B0A090]">Notes: {item.tastingNotes}</p>

        <div className="mt-4 flex items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-1">
            {item.tags.filter((t) => ['Vegan', 'Dairy-Free', 'Gluten-Free'].includes(t)).slice(0, 2).map((t) => (
              <span key={t} className="rounded-full bg-[#EFE6D9] dark:bg-[#221C18] px-2 py-0.5 text-[10px] font-medium text-[#7A6858] dark:text-[#B9AA9A]">
                {t}
              </span>
            ))}
          </div>
          <button
            onClick={onQuickAdd}
            disabled={out}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D6C7B5] dark:border-[#4A3C31] bg-white dark:bg-[#1B1613] text-[#2B1E16] dark:text-[#F5EEE6] transition-all hover:border-[#B46535] dark:hover:border-[#D4895A] hover:bg-[#B46535] hover:text-white hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-[#1B1613] disabled:hover:text-[#2B1E16] dark:disabled:hover:text-[#F5EEE6] disabled:hover:border-[#D6C7B5] dark:disabled:hover:border-[#4A3C31]"
            aria-label={out ? `${item.name} is out of stock` : `Quick add ${item.name} to cart`}
            title={out ? 'Out of stock' : 'Quick add'}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
