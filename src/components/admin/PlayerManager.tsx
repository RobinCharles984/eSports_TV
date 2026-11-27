import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Edit3,
  Gamepad2,
  Loader2,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { DivisionType, ManagerPlayer } from '../../types/esports';
import { PlayerEditorDrawer } from './PlayerEditorDrawer';

type StatusFilter = 'pending' | 'active' | 'inactive' | 'all';
type DivisionFilter = 'all' | DivisionType;

export function PlayersManager() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>('all');
  const [search, setSearch] = useState('');
  const [editingPlayer, setEditingPlayer] = useState<ManagerPlayer | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const {
    data: players = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['manager-players'],
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from('vw_manager_players')
        .select('*')
        .order('is_pending', { ascending: false })
        .order('total_matches', { ascending: false });

      if (queryError) throw new Error(queryError.message);
      return (data ?? []) as ManagerPlayer[];
    },
  });

  const counts = useMemo(() => {
    const pending = players.filter((p) => p.is_pending).length;
    const active = players.filter((p) => !p.is_pending && p.is_active).length;
    const inactive = players.filter((p) => !p.is_pending && !p.is_active).length;
    return { pending, active, inactive, all: players.length };
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return players.filter((p) => {
      if (statusFilter === 'pending' && !p.is_pending) return false;
      if (statusFilter === 'active' && (p.is_pending || !p.is_active)) return false;
      if (statusFilter === 'inactive' && (p.is_pending || p.is_active)) return false;

      if (divisionFilter !== 'all' && p.division !== divisionFilter) return false;

      if (!term) return true;

      return [
        p.full_name,
        p.display_nick,
        p.discord_nickname,
        p.riot_id,
        p.discord_id,
      ]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term));
    });
  }, [players, statusFilter, divisionFilter, search]);

  async function handleQuickToggle(player: ManagerPlayer) {
    if (player.is_pending || !player.full_name || !player.division) {
      setEditingPlayer(player);
      return;
    }

    setTogglingId(player.discord_id);
    try {
      const { error: updateError } = await supabase
        .from('player_profiles')
        .update({
          is_active: !player.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq('discord_id', player.discord_id);

      if (updateError) throw updateError;
      await queryClient.invalidateQueries({ queryKey: ['manager-players'] });
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <section className="space-y-6">
      {/* Alerta de jogadores pendentes vindos do /link */}
      {counts.pending > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-200">
                {counts.pending === 1
                  ? '1 jogador novo deu /link no Discord e aguarda cadastro'
                  : `${counts.pending} jogadores novos deram /link no Discord e aguardam cadastro`}
              </p>
              <p className="text-xs text-amber-300/80">
                Defina nome, divisão e foto para que os treinos deles apareçam no telão.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            Ver Pendentes
          </button>
        </div>
      )}

      {/* Barra de filtros e busca */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'Todos', count: counts.all, icon: Users },
              { id: 'pending', label: 'Pendentes', count: counts.pending, icon: UserPlus },
              { id: 'active', label: 'Ativos', count: counts.active, icon: UserCheck },
              { id: 'inactive', label: 'Inativos', count: counts.inactive, icon: UserX },
            ] as const
          ).map(({ id, label, count, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === id
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[11px] text-slate-200">
                {count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value as DivisionFilter)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 outline-none focus:border-cyan-500"
          >
            <option value="all">Todas as divisões</option>
            <option value="masculino">Masculino</option>
            <option value="feminino">Feminino</option>
          </select>

          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome ou Riot ID..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-500"
            />
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
            title="Atualizar lista"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Estados de carregamento / erro / lista */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Carregando jogadores vinculados pelo bot...</p>
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm font-medium text-rose-200">
            Erro ao carregar jogadores: {error instanceof Error ? error.message : 'Falha desconhecida'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="cursor-pointer rounded-lg bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            Tentar novamente
          </button>
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-center text-sm text-slate-400">
          Nenhum jogador encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPlayers.map((player) => {
            const nick =
              player.display_nick ||
              player.discord_nickname ||
              player.riot_id ||
              'Sem nick';

            return (
              <article
                key={player.discord_id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition ${
                  player.is_pending
                    ? 'border-amber-500/35 bg-amber-500/5'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
                    {player.avatar_url ? (
                      <img
                        src={player.avatar_url}
                        alt={player.full_name || nick}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-slate-500 uppercase">
                        {nick.slice(0, 2)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {player.is_pending ? (
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                          Pendente
                        </span>
                      ) : player.is_active ? (
                        <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                          Ativo
                        </span>
                      ) : (
                        <span className="rounded-md bg-slate-700/70 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                          Inativo
                        </span>
                      )}

                      {player.division && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                            player.division === 'feminino'
                              ? 'bg-fuchsia-500/20 text-fuchsia-300'
                              : 'bg-cyan-500/20 text-cyan-300'
                          }`}
                        >
                          {player.division}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display mt-1.5 truncate text-lg font-bold text-white uppercase">
                      {nick}
                    </h3>
                    <p className="truncate text-xs text-slate-400">
                      {player.full_name || 'Nome real ainda não definido'}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-500">
                      Riot: {player.riot_id || '—'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Gamepad2 className="h-3.5 w-3.5 text-cyan-400" />
                    <strong className="text-slate-200">{player.total_matches}</strong> treinos
                  </span>

                  <div className="flex items-center gap-2">
                    {!player.is_pending && (
                      <button
                        type="button"
                        disabled={togglingId === player.discord_id}
                        onClick={() => handleQuickToggle(player)}
                        className="cursor-pointer rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
                      >
                        {togglingId === player.discord_id
                          ? '...'
                          : player.is_active
                            ? 'Desativar'
                            : 'Reativar'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setEditingPlayer(player)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {player.is_pending ? 'Configurar' : 'Editar'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PlayerEditorDrawer
        player={editingPlayer}
        onClose={() => setEditingPlayer(null)}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['manager-players'] });
        }}
      />
    </section>
  );
}