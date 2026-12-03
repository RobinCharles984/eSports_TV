import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calendar,
  Crosshair,
  Flame,
  Gamepad2,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Swords,
  TrendingUp,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  computeCoreStats,
  computePickPool,
  computeTrendPoints,
  extractDynamicExtras,
  getGamePerformanceModule,
  humanizeStatKey,
  readBoolean,
  readNumber,
  readString,
} from '../../lib/gamePerformanceRegistry';
import type {
  MatchRecord,
  PlayerPerformanceOverview,
} from '../../types/esports';

type PeriodFilter = '7d' | '30d' | 'all';

interface PlayerPerformanceDetailProps {
  player: PlayerPerformanceOverview;
  initialGame?: string;
  onBack: () => void;
}

function formatMatchDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function PlayerPerformanceDetail({
  player,
  initialGame,
  onBack,
}: PlayerPerformanceDetailProps) {
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [selectedGame, setSelectedGame] = useState<string>(
    initialGame && initialGame !== 'all'
      ? initialGame
      : player.games_played[0] ?? 'Valorant'
  );

  const matchesQuery = useQuery({
    queryKey: ['admin-player-matches', player.discord_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('matches')
        .select('id, game, status, stats, created_at, player_id')
        .eq('player_id', player.discord_id)
        .order('created_at', { ascending: false })
        .limit(300);

      if (error) throw new Error(error.message);

      return ((data ?? []) as MatchRecord[]).filter(
        (m) => (m.status ?? 'finished') === 'finished'
      );
    },
  });

  const allMatches = matchesQuery.data ?? [];

  // Modalidades que esse jogador possui partidas registradas
  const playerGames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of allMatches) {
      counts.set(m.game, (counts.get(m.game) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([game, count]) => ({ game, count }));
  }, [allMatches]);

  useEffect(() => {
    if (playerGames.length === 0) return;
    const exists = playerGames.some((g) => g.game === selectedGame);
    if (!exists) {
      setSelectedGame(playerGames[0].game);
    }
  }, [playerGames, selectedGame]);

  const gameMatches = useMemo(() => {
    const now = Date.now();
    const cutoff =
      period === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : period === '30d'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;

    return allMatches.filter((m) => {
      if (m.game !== selectedGame) return false;
      if (cutoff > 0 && new Date(m.created_at).getTime() < cutoff) return false;
      return true;
    });
  }, [allMatches, selectedGame, period]);

  const gameModule = useMemo(
    () => getGamePerformanceModule(selectedGame),
    [selectedGame]
  );

  const coreStats = useMemo(
    () => computeCoreStats(gameMatches, gameModule.kdaAssistWeight),
    [gameMatches, gameModule]
  );

  const mvpScore = useMemo(
    () => gameModule.computeScore(gameMatches, coreStats),
    [gameModule, gameMatches, coreStats]
  );

  const metricCards = useMemo(
    () => gameModule.buildMetricCards(gameMatches),
    [gameModule, gameMatches]
  );

  const usageBreakdown = useMemo(
    () => gameModule.buildUsageBreakdown(gameMatches),
    [gameModule, gameMatches]
  );

  const pickPool = useMemo(
    () => computePickPool(gameMatches, gameModule.pickKey, gameModule.kdaAssistWeight),
    [gameMatches, gameModule]
  );

  const trendPoints = useMemo(
    () => computeTrendPoints(gameMatches, gameModule),
    [gameMatches, gameModule]
  );

  const dynamicExtras = useMemo(
    () => extractDynamicExtras(gameMatches, gameModule.knownKeys),
    [gameMatches, gameModule]
  );

  const maxTrendValue = useMemo(
    () => Math.max(1, ...trendPoints.map((pt) => pt.primaryValue)),
    [trendPoints]
  );

  const maxUsageValue = useMemo(() => {
    if (!usageBreakdown) return 1;
    return Math.max(1, ...usageBreakdown.items.map((item) => item.average));
  }, [usageBreakdown]);

  return (
    <section className="space-y-6">
      {/* Voltar + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para todos os jogadores
        </button>

        <button
          type="button"
          onClick={() => void matchesQuery.refetch()}
          disabled={matchesQuery.isFetching}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${matchesQuery.isFetching ? 'animate-spin' : ''}`}
          />
          Atualizar partidas
        </button>
      </div>

      {/* Cabeçalho do Perfil do Jogador */}
      <header className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-[#0c1426] to-slate-950 p-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-5">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-cyan-500/35 bg-slate-950 shadow-xl">
            {player.avatar_url ? (
              <img
                src={player.avatar_url}
                alt={player.full_name || player.display_nick}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-display text-3xl font-bold text-slate-500 uppercase">
                {player.display_nick.slice(0, 2)}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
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
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                  player.is_active
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-700/70 text-slate-300'
                }`}
              >
                {player.is_active ? 'Ativo no Telão' : 'Oculto no Telão'}
              </span>
            </div>

            <h2 className="font-display mt-1.5 truncate text-3xl font-bold text-white uppercase sm:text-4xl">
              {player.display_nick}
            </h2>
            <p className="text-sm text-slate-300">
              {player.full_name || 'Nome real não cadastrado'}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              {player.riot_id && <span>Riot: {player.riot_id}</span>}
              {player.steam_id && <span>Steam: {player.steam_id}</span>}
              <span>Total geral: {allMatches.length} partidas</span>
            </div>
          </div>
        </div>

        {/* Seletor de Modalidade e Período */}
        <div className="flex flex-col items-start gap-3 lg:items-end">
          {playerGames.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {playerGames.map(({ game, count }) => {
                const mod = getGamePerformanceModule(game);
                const active = selectedGame === game;
                return (
                  <button
                    key={game}
                    type="button"
                    onClick={() => setSelectedGame(game)}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold tracking-wider uppercase transition ${
                      active
                        ? mod.badgeClass
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {game === 'Valorant' ? (
                      <Crosshair className="h-3.5 w-3.5" />
                    ) : game === 'LoL' ? (
                      <Swords className="h-3.5 w-3.5" />
                    ) : (
                      <Gamepad2 className="h-3.5 w-3.5" />
                    )}
                    {game}
                    <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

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
                onClick={() => setPeriod(opt.id)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === opt.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Corpo com métricas */}
      {matchesQuery.isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Calculando estatísticas detalhadas do jogador...</p>
        </div>
      ) : matchesQuery.isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm text-rose-200">
            Erro ao buscar partidas:{' '}
            {matchesQuery.error instanceof Error
              ? matchesQuery.error.message
              : 'Falha desconhecida'}
          </p>
        </div>
      ) : gameMatches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-300">
            Nenhuma partida de {selectedGame} encontrada neste período.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Experimente mudar o filtro de período para &ldquo;Tudo&rdquo; ou selecionar outra modalidade.
          </p>
        </div>
      ) : (
        <>
          {/* Linha 1: KPIs Universais + Forma Recente */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                MVP Score
              </p>
              <p className="font-display mt-1 text-3xl font-bold text-amber-300">
                {mvpScore}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {coreStats.matchesPlayed}{' '}
                {coreStats.matchesPlayed === 1 ? 'partida' : 'partidas'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Win Rate
              </p>
              <p className="font-display mt-1 text-3xl font-bold text-emerald-300">
                {coreStats.winRate}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {coreStats.wins}V / {coreStats.losses}D
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Frag Médio (K/D/A)
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-white sm:text-3xl">
                <span className="text-emerald-400">{coreStats.avgKills}</span>
                <span className="mx-1 text-slate-600">/</span>
                <span className="text-rose-400">{coreStats.avgDeaths}</span>
                <span className="mx-1 text-slate-600">/</span>
                <span className="text-sky-400">{coreStats.avgAssists}</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Média por partida</p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                KDA Ratio
              </p>
              <p className="font-display mt-1 text-3xl font-bold text-cyan-300">
                {coreStats.kda.toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {selectedGame === 'Valorant' ? 'Assist peso 0.5' : 'Assist peso 1.0'}
              </p>
            </div>

            <div className="col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-1">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                Últimas Partidas
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {coreStats.recentForm.map((result, idx) => (
                  <span
                    key={idx}
                    className={`flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold ${
                      result === 'W'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {result === 'W' ? 'V' : 'D'}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Linha 2: Métricas Específicas da Modalidade */}
          {metricCards.length > 0 && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {metricCards.map((card) => (
                <div
                  key={card.key}
                  className="rounded-2xl border border-slate-800/90 bg-slate-900/45 p-4"
                >
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    {card.label}
                  </p>
                  <p className="font-display mt-1 text-3xl font-bold text-white">
                    {card.value}
                  </p>
                  {card.helper && (
                    <p className="mt-1 text-[11px] text-slate-500">{card.helper}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Linha 3: Pool de Agentes/Campeões + Evolução e Uso de Habilidades */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Pool de Picks */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 xl:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                  <Award className="h-4 w-4 text-cyan-400" />
                  Pool de {gameModule.pickLabel}s
                </h3>
                <span className="text-xs text-slate-500">
                  {pickPool.length} utilizados
                </span>
              </div>

              {pickPool.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  Sem dados de {gameModule.pickLabel.toLowerCase()} registrados nesta modalidade.
                </p>
              ) : (
                <div className="space-y-3">
                  {pickPool.slice(0, 6).map((pick) => (
                    <div
                      key={pick.name}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-display text-base font-bold text-white uppercase">
                            {pick.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {pick.matches}{' '}
                            {pick.matches === 1 ? 'jogo' : 'jogos'} ({pick.wins}V /{' '}
                            {pick.matches - pick.wins}D)
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="font-mono text-sm font-semibold text-slate-200">
                            {pick.avgKills}/{pick.avgDeaths}/{pick.avgAssists}
                          </p>
                          <p className="text-[11px] text-cyan-300">
                            KDA {pick.kda.toFixed(2)} • WR {pick.winRate}%
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            pick.winRate >= 50 ? 'bg-emerald-400' : 'bg-rose-400'
                          }`}
                          style={{ width: `${Math.min(100, pick.winRate)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Coluna Direita: Evolução Recente + Uso de Habilidades/Magias */}
            <div className="space-y-6 xl:col-span-6">
              {/* Gráfico compacto de evolução */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                    <TrendingUp className="h-4 w-4 text-cyan-400" />
                    Evolução Recente ({trendPoints[0]?.primaryLabel ?? 'Impacto'})
                  </h3>
                  <span className="text-xs text-slate-500">
                    Últimas {trendPoints.length} partidas
                  </span>
                </div>

                <div className="flex h-44 items-end gap-2 pt-4">
                  {trendPoints.map((pt) => {
                    const heightPct = Math.max(
                      14,
                      Math.round((pt.primaryValue / maxTrendValue) * 100)
                    );
                    return (
                      <div
                        key={pt.matchId}
                        className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                        title={`${pt.dateLabel} • ${pt.pickName ?? selectedGame} • ${pt.kdaLabel} • ${pt.primaryLabel}: ${pt.primaryValue}`}
                      >
                        <span className="font-mono text-[10px] text-slate-400">
                          {pt.primaryValue}
                        </span>
                        <div
                          className={`w-full max-w-10 rounded-t-lg transition-all ${
                            pt.win
                              ? 'bg-gradient-to-t from-emerald-500/80 to-cyan-400/90'
                              : 'bg-gradient-to-t from-rose-500/75 to-amber-400/75'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[10px] text-slate-500">
                          {pt.dateLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-end gap-4 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                    Vitória
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" />
                    Derrota
                  </span>
                </div>
              </div>

              {/* Habilidades / Magias (quando disponível) */}
              {usageBreakdown && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                        <Layers className="h-4 w-4 text-cyan-400" />
                        {usageBreakdown.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {usageBreakdown.subtitle} ({usageBreakdown.sampleCount}/
                        {gameMatches.length} jogos com telemetria)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {usageBreakdown.items.map((item) => {
                      const pct = Math.round((item.average / maxUsageValue) * 100);
                      return (
                        <div
                          key={item.slot}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-display text-xs font-bold text-cyan-300 uppercase">
                              {item.slot}
                            </span>
                            <span className="font-display text-xl font-bold text-white">
                              {item.average}
                            </span>
                          </div>
                          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-cyan-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Linha 4: Leitor Dinâmico de Novas Métricas Adicionadas no Bot */}
          {dynamicExtras.length > 0 && (
            <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                    <Sparkles className="h-4 w-4 text-cyan-400" />
                    Métricas Adicionais do Bot (Detecção Automática)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Campos extras detectados em <code>matches.stats</code> que crescem automaticamente conforme o bot recebe novas features.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {dynamicExtras.map((extra) => (
                  <div
                    key={extra.key}
                    className="rounded-xl border border-slate-800 bg-slate-950/75 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                        {extra.label}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-500">
                        {extra.coverage}
                      </span>
                    </div>
                    <p className="font-display mt-1 truncate text-2xl font-bold text-cyan-300">
                      {extra.displayValue}
                    </p>
                    {extra.detailItems && extra.detailItems.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {extra.detailItems.map((item) => (
                          <span
                            key={item.name}
                            className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            {item.name}: <strong>{item.value}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Linha 5: Histórico Detalhado das Partidas */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h3 className="font-display inline-flex items-center gap-2 text-base font-bold text-white uppercase">
                <Calendar className="h-4 w-4 text-cyan-400" />
                Histórico de Partidas ({selectedGame})
              </h3>
              <span className="text-xs text-slate-500">
                Mostrando até 30 partidas mais recentes
              </span>
            </div>

            <div className="divide-y divide-slate-800/80">
              {gameMatches.slice(0, 30).map((match) => {
                const win = readBoolean(match.stats, 'win');
                const k = readNumber(match.stats, 'kills') ?? 0;
                const d = readNumber(match.stats, 'deaths') ?? 0;
                const a = readNumber(match.stats, 'assists') ?? 0;
                const pick = gameModule.pickKey
                  ? readString(match.stats, gameModule.pickKey)
                  : null;
                const badges = gameModule.getMatchBadges(match.stats);

                // Exibe também eventuais campos primitivos novos nessa linha
                const extraInlineBadges = Object.entries(match.stats)
                  .filter(
                    ([key, val]) =>
                      !gameModule.knownKeys.includes(key) &&
                      (typeof val === 'string' || typeof val === 'number')
                  )
                  .slice(0, 3)
                  .map(([key, val]) => `${humanizeStatKey(key)}: ${val}`);

                return (
                  <div
                    key={match.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-slate-800/25"
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`w-20 rounded-lg border px-2.5 py-1 text-center text-[11px] font-bold tracking-wider uppercase ${
                          win
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {win ? 'Vitória' : 'Derrota'}
                      </span>

                      <div>
                        <p className="font-display text-base font-bold text-white uppercase">
                          {pick || selectedGame}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatMatchDateTime(match.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {badges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1 font-mono text-xs text-slate-300"
                        >
                          {badge}
                        </span>
                      ))}
                      {extraInlineBadges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs text-cyan-200"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>

                    <div className="text-right font-display text-xl font-bold">
                      <span className="text-emerald-400">{k}</span>
                      <span className="mx-1 text-slate-600">/</span>
                      <span className="text-rose-400">{d}</span>
                      <span className="mx-1 text-slate-600">/</span>
                      <span className="text-sky-400">{a}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}