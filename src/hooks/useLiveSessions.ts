import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { TrainingSession } from '../types/esports';

export type RealtimeStatus = 'connecting' | 'subscribed' | 'error';

export function useLiveSessions() {
  const queryClient = useQueryClient();
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>('connecting');

  const query = useQuery({
    queryKey: ['admin-live-sessions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('training_sessions')
        .select('*')
        .in('status', ['open', 'live'])
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return (data ?? []) as TrainingSession[];
    },
    refetchInterval: 30000,
  });

  useEffect(() => {
    const channel = supabase
      .channel('admin-training-sessions-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'training_sessions',
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ['admin-live-sessions'],
          });
          void queryClient.invalidateQueries({
            queryKey: ['admin-training-history'],
          });
          void queryClient.invalidateQueries({
            queryKey: ['admin-training-frequency'],
          });
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('subscribed');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('error');
        } else {
          setRealtimeStatus('connecting');
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return {
    sessions: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isFetching: query.isFetching,
    refetch: query.refetch,
    realtimeStatus,
  };
}