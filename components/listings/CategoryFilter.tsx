'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { CATEGORIES } from '@/lib/constants'
import { PRICE_FILTERS, parsePriceFilter } from '@/lib/price-filter'

interface CategoryFilterProps {
  activeCategory?: string
  activePrice?: string
}

const CHIP_BASE =
  'flex items-center gap-1 rounded-full font-medium transition-all duration-150 whitespace-nowrap border ' +
  'px-2.5 py-1 text-xs sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm'

function chipClass(isActive: boolean): string {
  return `${CHIP_BASE} ${
    isActive
      ? 'brand-fill text-white border-transparent shadow-sm'
      : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
  }`
}

export default function CategoryFilter({ activeCategory, activePrice }: CategoryFilterProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedPrice = parsePriceFilter(activePrice)
  const hasActiveFilters = Boolean(
    activeCategory || selectedPrice || searchParams.get('q')
  )

  const pushParams = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams.toString())
    mutate(params)
    const query = params.toString()
    router.push(query ? `/?${query}` : '/')
  }

  const handleCategory = (categoryId: string | null) => {
    pushParams(params => {
      if (categoryId) params.set('kategorie', categoryId)
      else params.delete('kategorie')
    })
  }

  const handlePrice = (priceId: string | null) => {
    pushParams(params => {
      if (priceId) params.set('cena', priceId)
      else params.delete('cena')
    })
  }

  const handleClear = () => {
    pushParams(params => {
      params.delete('kategorie')
      params.delete('cena')
      params.delete('q')
    })
  }

  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => handleCategory(null)}
          aria-pressed={!activeCategory}
          className={chipClass(!activeCategory)}
        >
          Vše
        </button>

        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategory(cat.id)}
              aria-pressed={isActive}
              className={chipClass(isActive)}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <span className="text-xs sm:text-sm font-medium text-gray-500 mr-0.5">Cena:</span>
        <button
          type="button"
          onClick={() => handlePrice(null)}
          aria-pressed={!selectedPrice}
          className={chipClass(!selectedPrice)}
        >
          Vše
        </button>
        {PRICE_FILTERS.map((filter) => {
          const isActive = selectedPrice === filter.id
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => handlePrice(filter.id)}
              aria-pressed={isActive}
              className={chipClass(isActive)}
            >
              {filter.label}
            </button>
          )
        })}
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={handleClear}
          className="text-xs sm:text-sm text-gray-500 underline underline-offset-2 hover:text-gray-800"
        >
          Zrušit filtry
        </button>
      )}
    </div>
  )
}
