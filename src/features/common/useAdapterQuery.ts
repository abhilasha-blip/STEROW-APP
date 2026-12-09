import { useQuery } from '@tanstack/react-query';

export type Adapter<T> = { data: T; isLoading: boolean; error: Error | null; refetch: () => void };

/**
 * One data source of the loyalty / dealer screens behind a query. `read` is the feature's single source
 * function (`<feature>Source.read`): until it is wired to the backend it returns the empty value, so
 * every section stays hidden. QA scenarios (src/dev, __DEV__ only) seed the same key with fixtures;
 * tests spy on the source.
 */
export function useAdapterQuery<T>(key: readonly unknown[], empty: T, read: () => Promise<T>, enabled = true): Adapter<T> {
  const q = useQuery<T, Error>({ queryKey: key, queryFn: read, enabled });
  return {
    data: q.data ?? empty,
    isLoading: enabled && q.isPending && q.fetchStatus !== 'idle',
    error: q.data === undefined ? q.error : null,
    refetch: () => {
      q.refetch();
    },
  };
}
