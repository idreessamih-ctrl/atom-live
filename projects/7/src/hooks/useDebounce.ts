/**
 * Debounce Hook
 * @description Custom hook for debouncing values (useful for search inputs)
 * @performance Optimizes performance by reducing API calls
 */

import { useEffect, useState } from 'react';

interface UseDebounceReturn<T> {
  readonly debouncedValue: T;
  readonly isDebouncing: boolean;
}

export function useDebounce<T>(value: T, delay: number = 300): UseDebounceReturn<T> {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  const [isDebouncing, setIsDebouncing] = useState(false);

  useEffect(() => {
    setIsDebouncing(true);

    const timer = setTimeout(() => {
      setDebouncedValue(value);
      setIsDebouncing(false);
    }, delay);

    return () => {
      clearTimeout(timer);
      setIsDebouncing(false);
    };
  }, [value, delay]);

  return { debouncedValue, isDebouncing };
}