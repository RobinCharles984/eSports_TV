import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  BarChart2,
  Calendar,
  Clock,
  Crown,
  Gamepad2,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type {
  DivisionType,
  ManagerPlayer,
  MemberTrainingFrequency,
  TrainingSession,
} from '../../types/esports';

type TrainingsSubTab = 'history' | 'frequency';
type PeriodFilter = '7d' | '30d' | 'all';
type DivisionFilter = 'all' | DivisionType;

interface ComputedMemberFrequency {
  discord_id: string;
  full_name: string | null;
  display_nick: string;
  avatar_url: string | null;
  division: DivisionType | null;
  is_active: boolean;
  total_sessions: number;
  sessions_started: number;
  sessions_by_game: Record<string, number>;
  last_training_at: string | null;
}

function getSessionTimestamp(session: TrainingSession): number {
  const anchor = session.started_at || session.created_at;
  const ms = new Date(anchor).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function getSessionDurationMinutes(session: TrainingSession): number | null {
  const startStr = session.started_at || session.created_at;
  if (!session.ended_at) return null;

  const startMs = new Date(startStr).getTime();
  const endMs = new Date(session.ended_at).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return null;
  }

  return Math.max(1, Math.round((endMs - startMs) / 60000));
}

function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null) return 'Sem duração';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}min`;
}

function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Data indisponível';
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatShortTime(isoDate: string | null): string {
  if (!isoDate) return '--:--';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '--:--';
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return 'Nunca';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Nunca';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function getGameBadgeClass(game: string): string {
  if (game === 'Valorant') {
    return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
  }
  if (game === 'LoL') {
    return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
  }
  if (game === 'CS2') {
    return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
  }
  return 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300';
}

function getUniqueParticipants(session: TrainingSession): string[] {
  return Array.from(
    new Set([session.started_by, ...(session.participants ?? [])])
  ).filter(Boolean);
}

export function TrainingsHistoryManager() {
  const queryClient = useQueryClient();

  const [subTab, setSubTab] = useState<TrainingsSubTab>('history');
  const [gameFilter, setGameFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('30d');
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>('all');
  const [search, setSearch] = useState('');
  const [onlyWithTrainings, setOnlyWithTrainings] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: ['admin-training-history'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('training_sessions')
        .select('*')
        .eq('status', 'finished')
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) throw new Error(error.message);
      return (data ?? []) as TrainingSession[];
    },
  });

  const frequencyQuery = useQuery({
    queryKey: ['admin-training-frequency'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vw_member_training_frequency')
        .select('*')
        .order('total_sessions', { ascending: false });

      if (error) throw new Error(error.message);
      return (data ?? []) as MemberTrainingFrequency[];
    },
  });

  const playersQuery = useQuery({
    queryKey: ['manager-players'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vw_manager_players')
        .select('*');

      if (error) throw new Error(error.message);
      return (data ?? []) as ManagerPlayer[];
    },
  });

  const sessions = historyQuery.data ?? [];
  const baseFrequency = frequencyQuery.data ?? [];
  const players = playersQuery.data ?? [];

  const playerMap = useMemo(() => {
    const map = new Map<string, ManagerPlayer>();
    for (const p of players) {
      map.set(p.discord_id, p);
    }
    return map;
  }, [players]);

  // Modalidades dinâmicas (sempre exibe Valorant e LoL + qualquer jogo novo gravado pelo bot)
  const availableGames = useMemo(() => {
    const set = new Set<string>(['Valorant', 'LoL']);
    for (const s of sessions) {
      if (s.game) set.add(s.game);
    }
    return Array.from(set);
  }, [sessions]);

  // Sessões filtradas por período e modalidade
  const filteredSessions = useMemo(() => {
    const now = Date.now();
    const cutoff =
      periodFilter === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : periodFilter === '30d'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;

    return sessions.filter((s) => {
      if (gameFilter !== 'all' && s.game !== gameFilter) return false;
      if (cutoff > 0 && getSessionTimestamp(s) < cutoff) return false;
      return true;
    });
  }, [sessions, gameFilter, periodFilter]);

  // KPIs do recorte atual
  const summaryStats = useMemo(() => {
    const totalSessions = filteredSessions.length;
    if (totalSessions === 0) {
      return {
        totalSessions: 0,
        avgDurationMin: null as number | null,
        avgParticipants: 0,
        totalMatches: 0,
      };
    }

    let durationSum = 0;
    let durationCount = 0;
    let participantsSum = 0;
    let totalMatches = 0;

    for (const s of filteredSessions) {
      const mins = getSessionDurationMinutes(s);
      if (mins !== null) {
        durationSum += mins;
        durationCount += 1;
      }
      participantsSum += getUniqueParticipants(s).length;
      totalMatches += s.matches_recorded || 0;
    }

    return {
      totalSessions,
      avgDurationMin:
        durationCount > 0 ? Math.round(durationSum / durationCount) : null,
      avgParticipants: Number((participantsSum / totalSessions).toFixed(1)),
      totalMatches,
    };
  }, [filteredSessions]);

  // Frequência por membro respeitando período e modalidade selecionados
  const memberFrequencies = useMemo<ComputedMemberFrequency[]>(() => {
    // Se período = Tudo, usa direto a view agregada do PostgreSQL
    if (periodFilter === 'all') {
      return baseFrequency.map((member) => {
        const byGame = member.sessions_by_game ?? {};
        const scopedTotal =
          gameFilter === 'all'
            ? member.total_sessions
            : Number(byGame[gameFilter] ?? 0);

        const scopedByGame =
          gameFilter === 'all'
            ? byGame
            : scopedTotal > 0
              ? { [gameFilter]: scopedTotal }
              : {};

        return {
          ...member,
          total_sessions: scopedTotal,
          sessions_by_game: scopedByGame,
        };
      });
    }

    // Para 7d / 30d, agrega a partir das sessões filtradas mantendo todos os membros cadastrados
    const statsByMember = new Map<
      string,
      {
        total: number;
        started: number;
        byGame: Record<string, number>;
        lastAt: string | null;
      }
    >();

    for (const session of filteredSessions) {
      const participants = getUniqueParticipants(session);
      const sessionAnchor = session.started_at || session.created_at;

      for (const discordId of participants) {
        const current = statsByMember.get(discordId) ?? {
          total: 0,
          started: 0,
          byGame: {},
          lastAt: null,
        };

        current.total += 1;
        if (session.started_by === discordId) {
          current.started += 1;
        }
        current.byGame[session.game] = (current.byGame[session.game] ?? 0) + 1;

        if (
          !current.lastAt ||
          new Date(sessionAnchor).getTime() > new Date(current.lastAt).getTime()
        ) {
          current.lastAt = sessionAnchor;
        }

        statsByMember.set(discordId, current);
      }
    }

    const baseIds = new Set(baseFrequency.map((m) => m.discord_id));
    const list: ComputedMemberFrequency[] = baseFrequency.map((member) => {
      const computed = statsByMember.get(member.discord_id);
      return {
        discord_id: member.discord_id,
        full_name: member.full_name,
        display_nick: member.display_nick,
        avatar_url: member.avatar_url,
        division: member.division,
        is_active: member.is_active,
        total_sessions: computed?.total ?? 0,
        sessions_started: computed?.started ?? 0,
        sessions_by_game: computed?.byGame ?? {},
        last_training_at: computed?.lastAt ?? null,
      };
    });

    // Inclui eventual participante cujo discord_id ainda não veio na view
    for (const [discordId, computed] of statsByMember.entries()) {
      if (baseIds.has(discordId)) continue;
      const profile = playerMap.get(discordId);
      list.push({
        discord_id: discordId,
        full_name: profile?.full_name ?? null,
        display_nick:
          profile?.display_nick ||
          profile?.discord_nickname ||
          profile?.riot_id ||
          `ID ${discordId.slice(-4)}`,
        avatar_url: profile?.avatar_url ?? null,
        division: profile?.division ?? null,
        is_active: profile?.is_active ?? false,
        total_sessions: computed.total,
        sessions_started: computed.started,
        sessions_by_game: computed.byGame,
        last_training_at: computed.lastAt,
      });
    }

    return list;
  }, [periodFilter, baseFrequency, gameFilter, filteredSessions, playerMap]);

  const visibleFrequencies = useMemo(() => {
    const term = search.trim().toLowerCase();

    return memberFrequencies
      .filter((member) => {
        if (onlyWithTrainings && member.total_sessions === 0) return false;
        if (divisionFilter !== 'all' && member.division !== divisionFilter) {
          return false;
        }
        if (!term) return true;

        return [member.full_name, member.display_nick, member.discord_id]
          .filter(Boolean)
          .some((val) => val!.toLowerCase().includes(term));
      })
      .sort((a, b) => {
        if (b.total_sessions !== a.total_sessions) {
          return b.total_sessions - a.total_sessions;
        }
        return b.sessions_started - a.sessions_started;
      });
  }, [memberFrequencies, onlyWithTrainings, divisionFilter, search]);

  const maxMemberTrainings = useMemo(() => {
    return Math.max(1, ...visibleFrequencies.map((m) => m.total_sessions));
  }, [visibleFrequencies]);

  async function handleRefreshAll() {
    await Promise.all([historyQuery.refetch(), frequencyQuery.refetch()]);
  }

  async function handleDeleteSession(session: TrainingSession) {
    const confirmed = window.confirm(
      `Deseja remover este registro de treino de ${session.game} do histórico? As partidas individuais em "matches" não serão apagadas.`
    );
    if (!confirmed) return;

    setDeletingId(session.id);
    try {
      const { error } = await supabase
        .from('training_sessions')
        .delete()
        .eq('id', session.id);

      if (error) throw error;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-training-history'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-training-frequency'] }),
      ]);
    } finally {
      setDeletingId(null);
    }
  }

  const isLoading = historyQuery.isLoading || frequencyQuery.isLoading;
  const isFetching = historyQuery.isFetching || frequencyQuery.isFetching;
  const queryError = historyQuery.error || frequencyQuery.error;

  return (
    <section className="space-y-6">
      {/* Barra de controles: sub-abas + filtro de modalidade e período */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              subTab === 'history'
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Histórico de Treinos
            <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[11px] text-slate-200">
              {filteredSessions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('frequency')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              subTab === 'frequency'
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" />
            Frequência por Membro
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 outline-none focus:border-cyan-500"
          >
            <option value="all">Todas as modalidades</option>
            {availableGames.map((game) => (
              <option key={game} value={game}>
                {game}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            {(
              [
                { id: '7d', label: '7 dias' },
                { id: '30d', label: '30 dias' },
                { id: 'all', label: 'Tudo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriodFilter(opt.id)}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  periodFilter === opt.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            disabled={isFetching}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* KPIs do recorte */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Treinos Concluídos
          </p>
          <p className="font-display mt-1 text-3xl font-bold text-white">
            {summaryStats.totalSessions}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Duração Média
          </p>
          <p className="font-display mt-1 text-3xl font-bold text-cyan-300">
            {formatDurationMinutes(summaryStats.avgDurationMin)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Média de Presentes
          </p>
          <p className="font-display mt-1 text-3xl font-bold text-white">
            {summaryStats.avgParticipants}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Partidas Registradas
          </p>
          <p className="font-display mt-1 text-3xl font-bold text-emerald-300">
            {summaryStats.totalMatches}
          </p>
        </div>
      </div>

      {/* Estados de carregamento e erro */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Carregando histórico e frequência de treinos...</p>
        </div>
      ) : queryError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm font-medium text-rose-200">
            Erro ao carregar treinos:{' '}
            {queryError instanceof Error ? queryError.message : 'Falha desconhecida'}
          </p>
        </div>
      ) : subTab === 'history' ? (
        /* ================= SUB-ABA 1: HISTÓRICO DE TREINOS ================= */
        filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-300">
              Nenhum treino concluído encontrado para este filtro.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Quando um treino aberto com <code>/treino</code> for encerrado, ele aparecerá aqui com todos os participantes.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSessions.map((session) => {
              const participants = getUniqueParticipants(session);
              const starter = playerMap.get(session.started_by);
              const starterName =
                starter?.display_nick ||
                starter?.full_name ||
                starter?.discord_nickname ||
                starter?.riot_id ||
                `ID ${session.started_by}`;

              const startAnchor = session.started_at || session.created_at;
              const durationMin = getSessionDurationMinutes(session);

              return (
                <article
                  key={session.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-slate-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold tracking-wider uppercase ${getGameBadgeClass(
                            session.game
                          )}`}
                        >
                          <Gamepad2 className="h-3.5 w-3.5" />
                          {session.game}
                        </span>

                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-xs text-slate-300 capitalize">
                          <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                          {formatSessionDate(startAnchor)}
                        </span>

                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-xs text-slate-300">
                          <Clock className="h-3.5 w-3.5 text-cyan-400" />
                          {formatShortTime(startAnchor)} - {formatShortTime(session.ended_at)}{' '}
                          <span className="text-slate-500">
                            ({formatDurationMinutes(durationMin)})
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Crown className="h-3.5 w-3.5 text-amber-400" />
                          Iniciado por{' '}
                          <strong className="text-slate-200">{starterName}</strong>
                        </span>

                        <span>
                          <strong className="text-slate-200">{participants.length}</strong>{' '}
                          {participants.length === 1 ? 'presente' : 'presentes'}
                        </span>

                        <span>
                          <strong className="text-emerald-300">
                            {session.matches_recorded}
                          </strong>{' '}
                          {session.matches_recorded === 1
                            ? 'partida gravada'
                            : 'partidas gravadas'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={deletingId === session.id}
                      onClick={() => void handleDeleteSession(session)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
                      title="Remover registro de treino"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Presentes no treino */}
                  <div className="mt-4">
                    <p className="mb-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      <Users className="h-3.5 w-3.5 text-cyan-400" />
                      Presentes
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {participants.map((discordId) => {
                        const profile = playerMap.get(discordId);
                        const isHost = discordId === session.started_by;
                        const nick =
                          profile?.display_nick ||
                          profile?.discord_nickname ||
                          profile?.riot_id ||
                          `ID ${discordId.slice(-4)}`;

                        return (
                          <div
                            key={discordId}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 py-1.5 pr-3 pl-2"
                          >
                            <div className="h-7 w-7 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                              {profile?.avatar_url ? (
                                <img
                                  src={profile.avatar_url}
                                  alt={profile.full_name || nick}
                                  className="h-full w-full object-cover object-top"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center font-display text-[10px] font-bold text-slate-500 uppercase">
                                  {nick.slice(0, 2)}
                                </div>
                              )}
                            </div>

                            <div className="leading-tight">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-white">
                                  {nick}
                                </span>
                                {isHost && (
                                  <span className="rounded bg-amber-500/20 px-1 py-0.2 text-[9px] font-bold text-amber-300 uppercase">
                                    Host
                                  </span>
                                )}
                              </div>
                              {profile?.full_name && (
                                <p className="text-[10px] text-slate-400">
                                  {profile.full_name}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* ================= SUB-ABA 2: FREQUÊNCIA POR MEMBRO ================= */
        <div className="space-y-4">
          {/* Filtros específicos da tabela de membros */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar membro..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-500"
                />
              </div>

              <select
                value={divisionFilter}
                onChange={(e) => setDivisionFilter(e.target.value as DivisionFilter)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 outline-none focus:border-cyan-500"
              >
                <option value="all">Todas as divisões</option>
                <option value="masculino">Masculino</option>
                <option value="feminino">Feminino</option>
              </select>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={onlyWithTrainings}
                onChange={(e) => setOnlyWithTrainings(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
              Ocultar membros com 0 treinos no período
            </label>
          </div>

          {visibleFrequencies.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 py-14 text-center text-sm text-slate-400">
              Nenhum membro encontrado com os filtros aplicados.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/50">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Membro</th>
                    <th className="px-5 py-3.5">Total de Treinos</th>
                    <th className="px-5 py-3.5">Por Modalidade</th>
                    <th className="px-5 py-3.5 text-center">Iniciados</th>
                    <th className="px-5 py-3.5 text-right">Último Treino</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {visibleFrequencies.map((member, index) => {
                    const barPct = Math.round(
                      (member.total_sessions / maxMemberTrainings) * 100
                    );
                    const gameEntries = Object.entries(member.sessions_by_game).sort(
                      (a, b) => b[1] - a[1]
                    );

                    return (
                      <tr
                        key={member.discord_id}
                        className="transition hover:bg-slate-800/30"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="w-6 font-mono text-xs text-slate-500">
                              #{index + 1}
                            </span>

                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                              {member.avatar_url ? (
                                <img
                                  src={member.avatar_url}
                                  alt={member.full_name || member.display_nick}
                                  className="h-full w-full object-cover object-top"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center font-display text-xs font-bold text-slate-500 uppercase">
                                  {member.display_nick.slice(0, 2)}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-display truncate text-base font-bold text-white uppercase">
                                  {member.display_nick}
                                </p>
                                {member.division && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                      member.division === 'feminino'
                                        ? 'bg-fuchsia-500/20 text-fuchsia-300'
                                        : 'bg-cyan-500/20 text-cyan-300'
                                    }`}
                                  >
                                    {member.division === 'feminino' ? 'FEM' : 'MASC'}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs text-slate-400">
                                {member.full_name || 'Perfil sem nome cadastrado'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="font-display w-9 text-xl font-bold text-cyan-300">
                              {member.total_sessions}
                            </span>
                            <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-400"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          {gameEntries.length === 0 ? (
                            <span className="text-xs text-slate-500">-</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {gameEntries.map(([game, count]) => (
                                <span
                                  key={game}
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getGameBadgeClass(
                                    game
                                  )}`}
                                >
                                  {game}: {count}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-3.5 text-center">
                          <span className="font-mono text-sm text-slate-300">
                            {member.sessions_started}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 text-right text-xs text-slate-400">
                          {formatShortDate(member.last_training_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}