import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Ban,
  Clock,
  Crown,
  Gamepad2,
  Loader2,
  Radio,
  RefreshCw,
  StopCircle,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { ManagerPlayer, TrainingSession } from '../../types/esports';
import type { RealtimeStatus } from '../../hooks/useLiveSessions';

interface LiveTrainingsManagerProps {
  sessions: TrainingSession[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isFetching: boolean;
  realtimeStatus: RealtimeStatus;
  onRefresh: () => void;
}

function formatElapsed(isoAnchor: string, nowMs: number): string {
  const startMs = new Date(isoAnchor).getTime();
  if (Number.isNaN(startMs)) return '00:00';

  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

function formatShortTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '--:--';
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getGameBadgeClass(game: string): string {
  if (game === 'Valorant') {
    return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
  }
  if (game === 'LoL') {
    return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
  }
  return 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300';
}

export function LiveTrainingsManager({
  sessions,
  isLoading,
  isError,
  error,
  isFetching,
  realtimeStatus,
  onRefresh,
}: LiveTrainingsManagerProps) {
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Reaproveita o cache de jogadores do Painel Manager para exibir nome e foto
  const { data: players = [] } = useQuery({
    queryKey: ['manager-players'],
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from('vw_manager_players')
        .select('*');

      if (queryError) throw new Error(queryError.message);
      return (data ?? []) as ManagerPlayer[];
    },
  });

  const playerMap = useMemo(() => {
    const map = new Map<string, ManagerPlayer>();
    for (const p of players) {
      map.set(p.discord_id, p);
    }
    return map;
  }, [players]);

  // Cronômetro de 1s ativo apenas enquanto houver treinos abertos
  useEffect(() => {
    if (sessions.length === 0) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessions.length]);

  const liveCount = sessions.filter((s) => s.status === 'live').length;
  const openCount = sessions.filter((s) => s.status === 'open').length;

  async function handleForceStatus(
    session: TrainingSession,
    nextStatus: 'finished' | 'cancelled'
  ) {
    const actionLabel =
      nextStatus === 'finished'
        ? 'encerrar este treino manualmente (ele irá para o histórico)'
        : 'cancelar este lobby (ele não contará na frequência)';

    const confirmed = window.confirm(
      `Deseja ${actionLabel}? Use esta opção se o bot reiniciou ou travou durante o treino de ${session.game}.`
    );
    if (!confirmed) return;

    setBusyId(session.id);
    setActionError(null);

    try {
      const { error: updateError } = await supabase
        .from('training_sessions')
        .update({
          status: nextStatus,
          ended_at: new Date().toISOString(),
        })
        .eq('id', session.id);

      if (updateError) throw new Error(updateError.message);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-live-sessions'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-training-history'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-training-frequency'] }),
      ]);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Erro ao atualizar status do treino.'
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-6">
      {/* Cabeçalho de status do Realtime e contadores */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-xs">
            {realtimeStatus === 'subscribed' ? (
              <>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </span>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-semibold text-emerald-300">
                  Realtime conectado
                </span>
              </>
            ) : realtimeStatus === 'error' ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-semibold text-amber-300">
                  Reconectando (polling 30s)
                </span>
              </>
            ) : (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                <span className="font-medium text-slate-300">
                  Conectando Realtime...
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300">
              {liveCount} em andamento
            </span>
            <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-300">
              {openCount} aguardando lobby
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isFetching}
          className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {actionError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Conteúdo principal */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Buscando treinos ativos no momento...</p>
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm font-medium text-rose-200">
            Erro ao carregar sessões ao vivo:{' '}
            {error?.message || 'Falha desconhecida'}
          </p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-20 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-slate-500">
            <Radio className="h-7 w-7" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-200 uppercase">
              Nenhum treino rolando agora
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-400">
              Assim que alguém abrir um lobby com <code>/treino</code> no Discord, a sessão aparece aqui automaticamente em tempo real com a lista de participantes.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {sessions.map((session) => {
            const isLive = session.status === 'live';
            const starter = playerMap.get(session.started_by);
            const starterLabel =
              starter?.display_nick ||
              starter?.full_name ||
              starter?.discord_nickname ||
              starter?.riot_id ||
              `ID ${session.started_by}`;

            // Garante iniciador primeiro e remove duplicatas
            const uniqueParticipantIds = Array.from(
              new Set([session.started_by, ...(session.participants ?? [])])
            ).filter(Boolean);

            const timerAnchor =
              isLive && session.started_at
                ? session.started_at
                : session.created_at;

            return (
              <article
                key={session.id}
                className={`flex flex-col justify-between gap-5 rounded-2xl border p-5 transition ${
                  isLive
                    ? 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/8 via-slate-900/80 to-slate-950'
                    : 'border-amber-500/35 bg-gradient-to-br from-amber-500/8 via-slate-900/80 to-slate-950'
                }`}
              >
                {/* Topo do Card */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                          Ao Vivo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                          <span className="h-2 w-2 rounded-full bg-amber-400" />
                          Aguardando Lobby
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase ${getGameBadgeClass(
                          session.game
                        )}`}
                      >
                        <Gamepad2 className="h-3.5 w-3.5" />
                        {session.game}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Crown className="h-3.5 w-3.5 text-amber-400" />
                        Iniciado por{' '}
                        <strong className="text-slate-200">{starterLabel}</strong>
                      </span>
                      <span>
                        {isLive && session.started_at
                          ? `Início às ${formatShortTime(session.started_at)}`
                          : `Aberto às ${formatShortTime(session.created_at)}`}
                      </span>
                    </div>
                  </div>

                  {/* Cronômetro */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-2 text-right">
                    <p className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      <Clock className="h-3 w-3" />
                      {isLive ? 'Tempo de Treino' : 'Tempo no Lobby'}
                    </p>
                    <p
                      className={`font-display text-2xl font-bold tracking-wider ${
                        isLive ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {formatElapsed(timerAnchor, nowMs)}
                    </p>
                  </div>
                </div>

                {/* Lista de Participantes */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase">
                      <Users className="h-3.5 w-3.5 text-cyan-400" />
                      Presentes no Treino ({uniqueParticipantIds.length})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {uniqueParticipantIds.map((discordId) => {
                      const profile = playerMap.get(discordId);
                      const isHost = discordId === session.started_by;
                      const nick =
                        profile?.display_nick ||
                        profile?.discord_nickname ||
                        profile?.riot_id ||
                        `Discord ${discordId.slice(-4)}`;

                      return (
                        <div
                          key={discordId}
                          className="flex items-center gap-3 rounded-xl border border-slate-800/90 bg-slate-950/70 px-3 py-2"
                        >
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                            {profile?.avatar_url ? (
                              <img
                                src={profile.avatar_url}
                                alt={profile.full_name || nick}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-display text-xs font-bold text-slate-500 uppercase">
                                {nick.slice(0, 2)}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-white">
                                {nick}
                              </p>
                              {isHost && (
                                <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-300 uppercase">
                                  Host
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-slate-400">
                              {profile?.full_name || 'Perfil ainda não configurado'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ações administrativas de segurança */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3.5">
                  <span className="font-mono text-[11px] text-slate-500">
                    Sessão #{session.id.slice(0, 8)}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === session.id}
                      onClick={() => handleForceStatus(session, 'cancelled')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Cancelar
                    </button>

                    {isLive && (
                      <button
                        type="button"
                        disabled={busyId === session.id}
                        onClick={() => handleForceStatus(session, 'finished')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-50"
                      >
                        <StopCircle className="h-3.5 w-3.5" />
                        Encerrar Treino
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}