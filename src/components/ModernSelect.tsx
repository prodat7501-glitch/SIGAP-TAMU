'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface ModernSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  keywords?: string;
  disabled?: boolean;
}

interface ModernSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: ModernSelectOption[];
  placeholder?: string;
  allowEmptySelection?: boolean;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptySearchText?: string;
  leftIcon?: ReactNode;
  size?: 'sm' | 'md';
  ariaLabel?: string;
  className?: string;
}

export function ModernSelect({
  id,
  value,
  onChange,
  options,
  placeholder = '-- Pilih --',
  allowEmptySelection = true,
  required = false,
  disabled = false,
  searchable,
  searchPlaceholder = 'Ketik untuk mencari pilihan...',
  emptySearchText = 'Pilihan tidak ditemukan.',
  leftIcon,
  size = 'md',
  ariaLabel,
  className = '',
}: ModernSelectProps) {
  const generatedId = useId();
  const controlId = id || `modern-select-${generatedId}`;
  const listboxId = `${controlId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const isSearchable =
    typeof searchable === 'boolean' ? searchable : options.length > 7;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.description || ''} ${
        opt.badge || ''
      } ${opt.keywords || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, searchTerm]);

  const checkPlacement = () => {
    if (!containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUpward(spaceBelow < 280 && spaceAbove > spaceBelow);
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleResizeOrScroll = () => {
      checkPlacement();
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResizeOrScroll);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResizeOrScroll);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setSearchTerm('');
      setHighlightedIndex(-1);
      return;
    }

    checkPlacement();

    const currentIdx = filteredOptions.findIndex((opt) => opt.value === value);
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);

    if (
      isSearchable &&
      typeof window !== 'undefined' &&
      window.innerWidth >= 768
    ) {
      const t = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(t);
    }
  }, [open, isSearchable, value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || highlightedIndex < 0 || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (disabled) return;

    if (!open) {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'Enter' ||
        e.key === ' '
      ) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (e.key === 'Tab') {
      setOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) =>
        prev <= 0 ? filteredOptions.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      if (filteredOptions.length > 0) setHighlightedIndex(0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        setHighlightedIndex(filteredOptions.length - 1);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target && !target.disabled) {
        handleSelect(target.value);
      }
    }
  };

  const triggerText = selectedOption
    ? selectedOption.description
      ? `${selectedOption.label} — ${selectedOption.description}`
      : selectedOption.label
    : placeholder;

  const isSmall = size === 'sm';

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${className}`}
      onKeyDown={handleKeyDown}
    >
      {/* Hidden validation input agar atribut required HTML form tetap berfungsi mulus */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          onInvalid={(e) => {
            e.preventDefault();
            triggerRef.current?.focus();
            setOpen(true);
          }}
          className="sr-only pointer-events-none"
        />
      )}

      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-required={required}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2.5 text-left rounded-lg border bg-white transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
          isSmall
            ? 'min-h-[38px] px-3 py-2 text-xs'
            : 'min-h-[44px] px-3.5 py-2.5 text-[15px]'
        } ${
          open
            ? 'border-[#7F1D1D] ring-[3px] ring-[#7F1D1D]/12 shadow-sm'
            : 'border-[#D6D3D1] hover:border-[#A8A29E] shadow-[0_1px_2px_rgba(28,25,23,0.04)]'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0 flex-1">
          {leftIcon && (
            <span className="shrink-0 flex items-center justify-center text-[#78716C]">
              {leftIcon}
            </span>
          )}
          <span
            className={`truncate ${
              selectedOption
                ? 'text-[#1C1917] font-medium'
                : 'text-[#78716C] font-normal'
            }`}
          >
            {triggerText}
          </span>
        </span>

        <span
          className={`shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md transition-colors ${
            open
              ? 'bg-[#FDF2F2] text-[#7F1D1D]'
              : 'bg-[#FAF9F6] text-[#78716C]'
          }`}
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
            strokeWidth={2}
          />
        </span>
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className={`absolute left-0 right-0 z-50 rounded-xl border border-[#D6D3D1] bg-white shadow-[0_16px_38px_-10px_rgba(28,25,23,0.22),0_4px_14px_-4px_rgba(127,29,29,0.10)] overflow-hidden sigap-dropdown-in ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {isSearchable && (
            <div className="p-2 border-b border-[#E7E5E4] bg-[#FAF9F6]">
              <div className="relative flex items-center">
                <Search
                  className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setHighlightedIndex(0);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-[#D6D3D1] bg-white pl-8 pr-7 py-1.5 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#7F1D1D] focus:ring-2 focus:ring-[#7F1D1D]/12"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setHighlightedIndex(0);
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>
          )}

          <div
            ref={listRef}
            className="max-h-64 overflow-y-auto p-1.5 space-y-0.5 sigap-scrollbar"
          >
            {allowEmptySelection && !searchTerm && placeholder && (
              <button
                type="button"
                role="option"
                aria-selected={value === ''}
                onClick={() => handleSelect('')}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                  isSmall ? 'text-xs' : 'text-[13.5px]'
                } ${
                  value === ''
                    ? 'bg-[#FAF9F6] text-[#57534E] font-medium'
                    : 'text-[#78716C] hover:bg-[#FAF9F6]'
                }`}
              >
                <span>{placeholder}</span>
                {value === '' && (
                  <Check className="w-3.5 h-3.5 text-[#78716C]" strokeWidth={2} />
                )}
              </button>
            )}

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-5 text-center text-xs text-[#78716C]">
                {emptySearchText}
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;

                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    data-option-index={idx}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => {
                      if (!opt.disabled) handleSelect(opt.value);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-[#FDF2F2] text-[#7F1D1D] ring-1 ring-[#F8D7DA]'
                        : isHighlighted
                          ? 'bg-[#FAF9F6] text-[#1C1917]'
                          : 'text-[#292524] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`leading-snug ${
                            isSmall ? 'text-xs' : 'text-[13.5px]'
                          } ${
                            isSelected
                              ? 'font-bold text-[#7F1D1D]'
                              : 'font-semibold text-[#1C1917]'
                          }`}
                        >
                          {opt.label}
                        </span>
                        {opt.badge && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#7F1D1D]">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.description && (
                        <p
                          className={`mt-0.5 leading-snug ${
                            isSmall ? 'text-[11px]' : 'text-xs'
                          } ${
                            isSelected ? 'text-[#991B1B]' : 'text-[#57534E]'
                          }`}
                        >
                          {opt.description}
                        </p>
                      )}
                    </div>

                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[#7F1D1D] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
