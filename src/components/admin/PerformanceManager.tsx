import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeftRight,
  BarChart3,
  Check,
  ChevronRight,
  Gamepad2,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getGamePerformanceModule } from '../../lib/gamePerformanceRegistry';
import type {
  DivisionType,
  PlayerPerformanceOverview,
} from '../../types/esports';
import { PlayerPerformanceDetail } from './PlayerPerformanceDetail';
import { PlayerComparisonView } from './PlayerComparisonView';

type DivisionFilter = 'all' | DivisionType;

function formatLastMatch(iso: string | null): string {
  if (!iso) return 'Sem partidas';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Sem partidas';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

function getCommonGames(
  a: PlayerPerformanceOverview,
  b: PlayerPerformanceOverview
): string[] {
  const setB = new Set(b.games_played);
  return a.games_played.filter((game) => setB.has(game));
}

export function PerformanceManager() {
  const [selectedPlayer, setSelectedPlayer] =
    useState<PlayerPerformanceOverview | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showComparisonView, setShowComparisonView] = useState(false);

  const [search, setSearch] = useState('');
  const [gameFilter, setGameFilter] = useState<string>('all');
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>('all');
  const [onlyWithMatches, setOnlyWithMatches] = useState(true);

  const overviewQuery = useQuery({
    queryKey: ['admin-performance-overview'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vw_player_performance_overview')
        .select('*')
        .order('total_matches', { ascending: false });

      if (error) throw new Error(error.message);

      return ((data ?? []) as PlayerPerformanceOverview[]).map((row) => ({
        ...row,
        total_matches: Number(row.total_matches ?? 0),
        overall_win_rate: Number(row.overall_win_rate ?? 0),
        games_played: Array.isArray(row.games_played) ? row.games_played : [],
      }));
    },
  });

  const players = overviewQuery.data ?? [];

  const availableGames = useMemo(() => {
    const set = new Set<string>(['Valorant', 'LoL']);
    for (const p of players) {
      for (const g of p.games_played) {
        if (g) set.add(g);
      }
    }
    return Array.from(set);
  }, [players]);

  const comparePlayers = useMemo(() => {
    return compareIds
      .map((id) => players.find((p) => p.discord_id === id))
      .filter((p): p is PlayerPerformanceOverview => Boolean(p));
  }, [compareIds, players]);

  const firstSelected = comparePlayers[0] ?? null;
  const secondSelected = comparePlayers[1] ?? null;

  const filteredPlayers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return players.filter((p) => {
      if (onlyWithMatches && p.total_matches === 0) return false;
      if (divisionFilter !== 'all' && p.division !== divisionFilter) {
        return false;
      }
      if (gameFilter !== 'all' && !p.games_played.includes(gameFilter)) {
        return false;
      }
      if (!term) return true;

      return [p.full_name, p.display_nick, p.riot_id, p.discord_id]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term));
    });
  }, [players, onlyWithMatches, divisionFilter, gameFilter, search]);

  function handleToggleCompareMode() {
    if (compareMode) {
      setCompareMode(false);
      setCompareIds([]);
      setShowComparisonView(false);
    } else {
      setCompareMode(true);
      setSelectedPlayer(null);
      setCompareIds([]);
    }
  }

  function handleCardClick(player: PlayerPerformanceOverview) {
    if (!compareMode) {
      setSelectedPlayer(player);
      return;
    }

    setCompareIds((prev) => {
      if (prev.includes(player.discord_id)) {
        return prev.filter((id) => id !== player.discord_id);
      }

      if (prev.length === 1 && firstSelected) {
        const common = getCommonGames(firstSelected, player);
        if (common.length === 0) {
          return prev;
        }
      }

      if (prev.length >= 2) {
        return [prev[0], player.discord_id];
      }

      return [...prev, player.discord_id];
    });
  }

  if (showComparisonView && firstSelected && secondSelected) {
    return (
      <PlayerComparisonView
        initialPlayerA={firstSelected}
        initialPlayerB={secondSelected}
        allPlayers={players.filter((p) => p.total_matches > 0)}
        initialGame={gameFilter}
        onBack={() => setShowComparisonView(false)}
      />
    );
  }

  if (selectedPlayer) {
    return (
      <PlayerPerformanceDetail
        player={selectedPlayer}
        initialGame={gameFilter}
        onBack={() => setSelectedPlayer(null)}
      />
    );
  }

  return (
    <section className="space-y-6">
      {/* Barra de filtros + botão de Modo Comparação */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jogador ou Riot ID..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-500"
            />
          </div>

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

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={onlyWithMatches}
              onChange={(e) => setOnlyWithMatches(e.target.checked)}
              className="h-4 w-4 accent-cyan-500"
            />
            Apenas com partidas
          </label>

          <button
            type="button"
            onClick={handleToggleCompareMode}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              compareMode
                ? 'border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-200'
                : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500 hover:text-slate-950'
            }`}
          >
            {compareMode ? (
              <>
                <X className="h-3.5 w-3.5" />
                Cancelar Comparação
              </>
            ) : (
              <>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Comparar Jogadores
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void overviewQuery.refetch()}
            disabled={overviewQuery.isFetching}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                overviewQuery.isFetching ? 'animate-spin' : ''
              }`}
            />
            Atualizar
          </button>
        </div>
      </div>

      {/* Barra ativa de seleção do Modo Comparação */}
      {compareMode && (
        <div className="flex flex-col gap-4 rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-cyan-500/10 via-slate-900/90 to-fuchsia-500/10 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-slate-950/80 px-3 py-2 text-xs">
              <span className="font-bold text-cyan-300 uppercase">A:</span>
              <span className="font-semibold text-white">
                {firstSelected ? firstSelected.display_nick : 'Selecione o 1º jogador'}
              </span>
              {firstSelected && (
                <button
                  type="button"
                  onClick={() =>
                    setCompareIds((prev) =>
                      prev.filter((id) => id !== firstSelected.discord_id)
                    )
                  }
                  className="cursor-pointer text-slate-400 hover:text-white"
                  aria-label="Remover Jogador A"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <span className="font-display text-sm font-bold text-slate-500">VS</span>

            <div className="flex items-center gap-2 rounded-xl border border-fuchsia-500/40 bg-slate-950/80 px-3 py-2 text-xs">
              <span className="font-bold text-fuchsia-300 uppercase">B:</span>
              <span className="font-semibold text-white">
                {secondSelected
                  ? secondSelected.display_nick
                  : 'Selecione o 2º jogador (mesma modalidade)'}
              </span>
              {secondSelected && (
                <button
                  type="button"
                  onClick={() =>
                    setCompareIds((prev) =>
                      prev.filter((id) => id !== secondSelected.discord_id)
                    )
                  }
                  className="cursor-pointer text-slate-400 hover:text-white"
                  aria-label="Remover Jogador B"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              disabled={!firstSelected || !secondSelected}
              onClick={() => setShowComparisonView(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Comparar Lado a Lado
            </button>
          </div>
        </div>
      )}

      {/* Grid de Jogadores */}
      {overviewQuery.isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Carregando desempenho dos jogadores...</p>
        </div>
      ) : overviewQuery.isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm text-rose-200">
            Erro ao carregar visão geral:{' '}
            {overviewQuery.error instanceof Error
              ? overviewQuery.error.message
              : 'Falha desconhecida'}
          </p>
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 py-16 text-center">
          <BarChart3 className="h-9 w-9 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            Nenhum jogador encontrado com os filtros selecionados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPlayers.map((player) => {
            const slotIndex = compareIds.indexOf(player.discord_id);
            const isSelectedA = slotIndex === 0;
            const isSelectedB = slotIndex === 1;
            const isSelected = isSelectedA || isSelectedB;

            const isIncompatible =
              compareMode &&
              !isSelected &&
              firstSelected !== null &&
              getCommonGames(firstSelected, player).length === 0;

            return (
              <button
                key={player.discord_id}
                type="button"
                disabled={isIncompatible}
                onClick={() => handleCardClick(player)}
                className={`group relative flex flex-col justify-between gap-4 rounded-2xl border p-4 text-left transition ${
                  isSelectedA
                    ? 'cursor-pointer border-cyan-400 bg-cyan-500/10 shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                    : isSelectedB
                      ? 'cursor-pointer border-fuchsia-400 bg-fuchsia-500/10 shadow-[0_0_24px_rgba(232,121,249,0.12)]'
                      : isIncompatible
                        ? 'cursor-not-allowed border-slate-800/60 bg-slate-900/25 opacity-45'
                        : 'cursor-pointer border-slate-800 bg-slate-900/60 hover:border-cyan-500/60 hover:bg-slate-900'
                }`}
              >
                {compareMode && isSelected && (
                  <span
                    className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                      isSelectedA
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-fuchsia-400 text-slate-950'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                    {isSelectedA ? 'Jogador A' : 'Jogador B'}
                  </span>
                )}

                <div className="flex items-start gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-700/90 bg-slate-950 transition group-hover:border-cyan-500/50">
                    {player.avatar_url ? (
                      <img
                        src={player.avatar_url}
                        alt={player.full_name || player.display_nick}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-slate-500 uppercase">
                        {player.display_nick.slice(0, 2)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 pr-14">
                    <div className="flex flex-wrap items-center gap-1.5">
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

                      {player.games_played.map((game) => {
                        const mod = getGamePerformanceModule(game);
                        return (
                          <span
                            key={game}
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${mod.badgeClass}`}
                          >
                            {game}
                          </span>
                        );
                      })}
                    </div>

                    <h3 className="font-display mt-1.5 truncate text-xl font-bold text-white uppercase group-hover:text-cyan-300">
                      {player.display_nick}
                    </h3>
                    <p className="truncate text-xs text-slate-400">
                      {player.full_name || 'Nome real ainda não configurado'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                  <div className="flex items-center gap-4 text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Gamepad2 className="h-3.5 w-3.5 text-cyan-400" />
                      <strong className="text-slate-200">{player.total_matches}</strong>{' '}
                      jogos
                    </span>
                    <span>
                      WR{' '}
                      <strong className="text-emerald-300">
                        {player.overall_win_rate}%
                      </strong>
                    </span>
                    <span className="hidden text-slate-500 sm:inline">
                      Último: {formatLastMatch(player.last_match_at)}
                    </span>
                  </div>

                  {compareMode ? (
                    <span className="text-[11px] font-semibold text-slate-400">
                      {isIncompatible
                        ? 'Sem modalidade em comum'
                        : isSelected
                          ? 'Selecionado'
                          : 'Selecionar'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-cyan-400 transition group-hover:translate-x-0.5">
                      Detalhes
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}