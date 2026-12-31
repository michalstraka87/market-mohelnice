'use client'

import type { ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { CATEGORIES } from '@/lib/constants'
import { PRICE_FILTERS, parsePriceFilter } from '@/lib/price-filter'
import {
  DEFAULT_LISTING_SORT,
  LISTING_SORTS,
  SORT_PARAM,
  parseListingSort,
  type ListingSortId,
} from '@/lib/listing-sort'

interface CategoryFilterProps {
  activeCategory?: string
  activePrice?: string
  activeSort?: ListingSortId
}

interface FilterSelectProps {
  id: string
  label: string
  value: string
  active: boolean
  onChange: (value: string) => void
  children: ReactNode
  className?: string
}

function FilterSelect({ id, label, value, active, onChange, children, className }: FilterSelectProps) {
  return (
    <label
      htmlFor={id}
      className={`relative flex min-w-0 flex-col gap-0.5 rounded-xl border bg-white px-2.5 py-1.5 shadow-sm ${
        active
          ? 'border-[#DA251D] text-[#DA251D]'
          : 'border-gray-200 text-gray-800'
      } ${className ?? ''}`}
    >
      <span className={`text-[10px] font-medium leading-none ${active ? 'text-[#DA251D]' : 'text-gray-500'}`}>
        {label}
      </span>
      <select
        id={id}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={`w-full min-w-0 appearance-none bg-transparent pr-4 text-xs font-medium outline-none sm:text-sm ${
          active ? 'text-[#DA251D]' : 'text-gray-800'
        }`}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-2 bottom-2 text-[10px] ${
          active ? 'text-[#DA251D]' : 'text-gray-400'
        }`}
      >
        ▾
      </span>
    </label>
  )
}

export default function CategoryFilter({ activeCategory, activePrice, activeSort }: CategoryFilterProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedPrice = parsePriceFilter(activePrice)
  const selectedSort = parseListingSort(activeSort ?? searchParams.get(SORT_PARAM) ?? undefined)
  const hasActiveFilters = Boolean(
    activeCategory || selectedPrice || searchParams.get('q')
  )
  const hasNonDefaultSort = selectedSort !== DEFAULT_LISTING_SORT
  const categoryValue = activeCategory ?? ''
  const knownCategory = CATEGORIES.some(category => category.id === categoryValue)

  const pushParams = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams.toString())
    mutate(params)
    const query = params.toString()
    router.push(query ? `/?${query}` : '/')
  }

  const handleCategory = (categoryId: string) => {
    pushParams(params => {
      if (categoryId) params.set('kategorie', categoryId)
      else params.delete('kategorie')
    })
  }

  const handlePrice = (priceId: string) => {
    pushParams(params => {
      if (priceId) params.set('cena', priceId)
      else params.delete('cena')
    })
  }

  const handleSort = (sortId: string) => {
    const nextSort = parseListingSort(sortId)
    pushParams(params => {
      if (nextSort === DEFAULT_LISTING_SORT) params.delete(SORT_PARAM)
      else params.set(SORT_PARAM, nextSort)
    })
  }

  const handleClear = () => {
    pushParams(params => {
      params.delete('kategorie')
      params.delete('cena')
      params.delete('q')
      if (hasNonDefaultSort) params.delete(SORT_PARAM)
    })
  }

  return (
    <div className="mb-4 space-y-2">
      <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3 md:gap-2">
        <FilterSelect
          id="filter-kategorie"
          label="Kategorie"
          value={categoryValue}
          active={Boolean(activeCategory)}
          onChange={handleCategory}
        >
          <option value="">Vše</option>
          {CATEGORIES.map(category => (
            <option key={category.id} value={category.id}>
              {category.icon} {category.label}
            </option>
          ))}
          {categoryValue && !knownCategory && (
            <option value={categoryValue}>{categoryValue}</option>
          )}
        </FilterSelect>

        <FilterSelect
          id="filter-cena"
          label="Cena"
          value={selectedPrice ?? ''}
          active={Boolean(selectedPrice)}
          onChange={handlePrice}
        >
          <option value="">Vše</option>
          {PRICE_FILTERS.map(filter => (
            <option key={filter.id} value={filter.id}>
              {filter.label}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect
          id="filter-razeni"
          label="Řadit"
          value={selectedSort}
          active={hasNonDefaultSort}
          onChange={handleSort}
          className="col-span-2 md:col-span-1"
        >
          {LISTING_SORTS.map(sort => (
            <option key={sort.id} value={sort.id}>
              {sort.label}
            </option>
          ))}
        </FilterSelect>
      </div>

      {(hasActiveFilters || hasNonDefaultSort) && (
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
