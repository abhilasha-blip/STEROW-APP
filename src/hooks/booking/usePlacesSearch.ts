import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { placesService, type PlaceDetails, type PlaceSuggestion } from '@/services/placesService';

/** Typing pause before a Places request (exported for tests). */
export const DEBOUNCE_MS = 300;

/** Places autocomplete for one address field: debounced, one session token per search (reset after a pick). */
export function usePlacesSearch() {
  const [input, setInput] = useState('');
  const [debounced, setDebounced] = useState('');
  const token = useRef(placesService.newSessionToken());
  useEffect(() => {
    const id = setTimeout(() => setDebounced(input), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [input]);
  const suggestions = useQuery<PlaceSuggestion[]>({
    queryKey: ['places', 'autocomplete', debounced, token.current],
    queryFn: () => placesService.autocomplete(debounced, token.current),
    enabled: placesService.available() && debounced.trim().length >= 3,
    staleTime: 60_000,
  });
  const pick = async (s: PlaceSuggestion): Promise<PlaceDetails> => {
    const details = await placesService.details(s.placeId, token.current);
    token.current = placesService.newSessionToken();
    setInput('');
    setDebounced('');
    return details;
  };
  return { available: placesService.available(), input, setInput, suggestions: suggestions.data ?? [], loading: suggestions.isFetching, pick };
}
