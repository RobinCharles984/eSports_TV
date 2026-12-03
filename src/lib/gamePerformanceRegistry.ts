import type { MatchRecord } from '../types/esports';

export interface PerformanceMetricCard {
  key: string;
  label: string;
  value: string;
  helper?: string;
}

export interface UsageBreakdownItem {
  slot: string;
  average: number;
}

export interface UsageBreakdown {
  title: string;
  subtitle: string;
  sampleCount: number;
  items: UsageBreakdownItem[];
}

export interface CoreMatchStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kda: number;
  recentForm: Array<'W' | 'L'>;
}

export interface PickPoolEntry {
  name: string;
  matches: number;
  wins: number;
  winRate: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kda: number;
}

export interface TrendPoint {
  matchId: string;
  dateLabel: string;
  win: boolean;
  pickName: string | null;
  primaryValue: number;
  primaryLabel: string;
  kdaLabel: string;
}

export interface DynamicExtraMetric {
  key: string;
  label: string;
  displayValue: string;
  coverage: string;
  detailItems?: Array<{ name: string; value: string }>;
}

export interface GamePerformanceModule {
  game: string;
  label: string;
  badgeClass: string;
  accentText: string;
  pickKey: string | null;
  pickLabel: string;
  kdaAssistWeight: number;
  knownKeys: string[];
  buildMetricCards: (matches: MatchRecord[]) => PerformanceMetricCard[];
  buildUsageBreakdown: (matches: MatchRecord[]) => UsageBreakdown | null;
  computeScore: (matches: MatchRecord[], core: CoreMatchStats) => number;
  getMatchBadges: (stats: Record<string, unknown>) => string[];
  getTrendMetric: (stats: Record<string, unknown>) => {
    value: number;
    label: string;
  };
}

export function readNumber(
  stats: Record<string, unknown>,
  key: string
): number | null {
  const raw = stats[key];
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function readBoolean(
  stats: Record<string, unknown>,
  key: string
): boolean {
  const raw = stats[key];
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') return raw.toLowerCase() === 'true';
  return false;
}

export function readString(
  stats: Record<string, unknown>,
  key: string
): string | null {
  const raw = stats[key];
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function averageField(matches: MatchRecord[], key: string) {
  let sum = 0;
  let count = 0;

  for (const match of matches) {
    const val = readNumber(match.stats, key);
    if (val !== null) {
      sum += val;
      count += 1;
    }
  }

  return {
    average: count > 0 ? sum / count : null,
    count,
  };
}

function extractObjectBreakdown(
  matches: MatchRecord[],
  key: string,
  orderedSlots: string[],
  title: string,
  subtitle: string
): UsageBreakdown | null {
  const sums = new Map<string, number>();
  let sampleCount = 0;

  for (const match of matches) {
    const raw = match.stats[key];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;

    const record = raw as Record<string, unknown>;
    let hasValidSlot = false;

    for (const [slot, value] of Object.entries(record)) {
      const num = Number(value);
      if (!Number.isFinite(num)) continue;
      sums.set(slot, (sums.get(slot) ?? 0) + num);
      hasValidSlot = true;
    }

    if (hasValidSlot) sampleCount += 1;
  }

  if (sampleCount === 0) return null;

  const extraSlots = Array.from(sums.keys()).filter(
    (slot) => !orderedSlots.includes(slot)
  );
  const allSlots = [...orderedSlots.filter((s) => sums.has(s)), ...extraSlots];

  return {
    title,
    subtitle,
    sampleCount,
    items: allSlots.map((slot) => ({
      slot,
      average: Number(((sums.get(slot) ?? 0) / sampleCount).toFixed(1)),
    })),
  };
}

function formatCoverage(count: number, total: number): string | undefined {
  if (count === 0) return 'Sem registros';
  if (count === total) return undefined;
  return `em ${count}/${total} jogos`;
}

function formatCompactNumber(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(Math.round(value));
}

export function humanizeStatKey(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const valorantModule: GamePerformanceModule = {
  game: 'Valorant',
  label: 'Valorant',
  badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  accentText: 'text-rose-400',
  pickKey: 'agent',
  pickLabel: 'Agente',
  kdaAssistWeight: 0.5,
  knownKeys: [
    'agent',
    'kills',
    'deaths',
    'assists',
    'combatScore',
    'hsPercentage',
    'damageDealt',
    'adr',
    'abilities',
    'win',
  ],
  buildMetricCards: (matches) => {
    const total = matches.length;
    const acs = averageField(matches, 'combatScore');
    const hs = averageField(matches, 'hsPercentage');
    const adr = averageField(matches, 'adr');
    const dmg = averageField(matches, 'damageDealt');

    return [
      {
        key: 'acs',
        label: 'ACS Médio',
        value: acs.average !== null ? String(Math.round(acs.average)) : '-',
        helper: formatCoverage(acs.count, total),
      },
      {
        key: 'hs',
        label: 'Headshot %',
        value: hs.average !== null ? `${hs.average.toFixed(1)}%` : '-',
        helper: formatCoverage(hs.count, total),
      },
      {
        key: 'adr',
        label: 'ADR Médio',
        value: adr.average !== null ? String(Math.round(adr.average)) : '-',
        helper: formatCoverage(adr.count, total),
      },
      {
        key: 'damage',
        label: 'Dano Médio',
        value: dmg.average !== null ? formatCompactNumber(dmg.average) : '-',
        helper: formatCoverage(dmg.count, total),
      },
    ];
  },
  buildUsageBreakdown: (matches) =>
    extractObjectBreakdown(
      matches,
      'abilities',
      ['C', 'Q', 'E', 'X'],
      'Uso de Habilidades',
      'Média de casts por partida'
    ),
  computeScore: (matches, core) => {
    const acs = averageField(matches, 'combatScore').average ?? 0;
    const hs = averageField(matches, 'hsPercentage').average ?? 0;
    const rawScore =
      acs * 0.55 + core.kda * 25 + (core.winRate / 100) * 40 + hs * 0.4;
    return Number(rawScore.toFixed(1));
  },
  getMatchBadges: (stats) => {
    const badges: string[] = [];
    const acs = readNumber(stats, 'combatScore');
    const hs = readNumber(stats, 'hsPercentage');
    const adr = readNumber(stats, 'adr');
    if (acs !== null) badges.push(`ACS ${Math.round(acs)}`);
    if (hs !== null) badges.push(`HS ${hs}%`);
    if (adr !== null) badges.push(`ADR ${Math.round(adr)}`);
    return badges;
  },
  getTrendMetric: (stats) => {
    const acs = readNumber(stats, 'combatScore');
    if (acs !== null) return { value: Math.round(acs), label: 'ACS' };
    const k = readNumber(stats, 'kills') ?? 0;
    return { value: k, label: 'Abates' };
  },
};

const lolModule: GamePerformanceModule = {
  game: 'LoL',
  label: 'League of Legends',
  badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  accentText: 'text-sky-400',
  pickKey: 'champion',
  pickLabel: 'Campeão',
  kdaAssistWeight: 1,
  knownKeys: [
    'champion',
    'kills',
    'deaths',
    'assists',
    'farm',
    'damageDealt',
    'visionScore',
    'spells',
    'win',
  ],
  buildMetricCards: (matches) => {
    const total = matches.length;
    const farm = averageField(matches, 'farm');
    const dmg = averageField(matches, 'damageDealt');
    const vision = averageField(matches, 'visionScore');

    return [
      {
        key: 'farm',
        label: 'Farm Médio (CS)',
        value: farm.average !== null ? `${Math.round(farm.average)} CS` : '-',
        helper: formatCoverage(farm.count, total),
      },
      {
        key: 'damage',
        label: 'Dano Médio',
        value: dmg.average !== null ? formatCompactNumber(dmg.average) : '-',
        helper: formatCoverage(dmg.count, total),
      },
      {
        key: 'vision',
        label: 'Placar de Visão',
        value: vision.average !== null ? vision.average.toFixed(1) : '-',
        helper: formatCoverage(vision.count, total),
      },
      {
        key: 'kp_ratio',
        label: 'Participação K+A',
        value:
          total > 0
            ? (
                matches.reduce(
                  (acc, m) =>
                    acc +
                    (readNumber(m.stats, 'kills') ?? 0) +
                    (readNumber(m.stats, 'assists') ?? 0),
                  0
                ) / total
              ).toFixed(1)
            : '-',
        helper: 'Média por jogo',
      },
    ];
  },
  buildUsageBreakdown: (matches) =>
    extractObjectBreakdown(
      matches,
      'spells',
      ['Q', 'W', 'E', 'R'],
      'Uso de Magias',
      'Média de ativações por partida'
    ),
  computeScore: (matches, core) => {
    const farm = averageField(matches, 'farm').average ?? 0;
    const vision = averageField(matches, 'visionScore').average ?? 0;
    const dmg = averageField(matches, 'damageDealt').average ?? 0;
    const rawScore =
      core.kda * 22 +
      (farm / 10) * 1.2 +
      (core.winRate / 100) * 35 +
      Math.min(vision * 0.6, 30) +
      Math.min(dmg / 1500, 25);
    return Number(rawScore.toFixed(1));
  },
  getMatchBadges: (stats) => {
    const badges: string[] = [];
    const farm = readNumber(stats, 'farm');
    const dmg = readNumber(stats, 'damageDealt');
    const vision = readNumber(stats, 'visionScore');
    if (farm !== null) badges.push(`${Math.round(farm)} CS`);
    if (dmg !== null) badges.push(`Dano ${formatCompactNumber(dmg)}`);
    if (vision !== null) badges.push(`Visão ${vision}`);
    return badges;
  },
  getTrendMetric: (stats) => {
    const k = readNumber(stats, 'kills') ?? 0;
    const d = readNumber(stats, 'deaths') ?? 0;
    const a = readNumber(stats, 'assists') ?? 0;
    return {
      value: Number(((k + a) / Math.max(1, d)).toFixed(2)),
      label: 'KDA',
    };
  },
};

function createGenericModule(game: string): GamePerformanceModule {
  const isCs = game.toUpperCase() === 'CS2';
  return {
    game,
    label: game,
    badgeClass: isCs
      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
      : 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
    accentText: isCs ? 'text-amber-400' : 'text-indigo-400',
    pickKey: 'hero',
    pickLabel: 'Personagem / Mapa',
    kdaAssistWeight: 1,
    knownKeys: ['kills', 'deaths', 'assists', 'win'],
    buildMetricCards: (matches) => {
      const dmg = averageField(matches, 'damageDealt');
      const adr = averageField(matches, 'adr');
      const cards: PerformanceMetricCard[] = [];

      if (adr.count > 0 && adr.average !== null) {
        cards.push({
          key: 'adr',
          label: 'ADR Médio',
          value: String(Math.round(adr.average)),
          helper: formatCoverage(adr.count, matches.length),
        });
      }
      if (dmg.count > 0 && dmg.average !== null) {
        cards.push({
          key: 'damage',
          label: 'Dano Médio',
          value: formatCompactNumber(dmg.average),
          helper: formatCoverage(dmg.count, matches.length),
        });
      }
      return cards;
    },
    buildUsageBreakdown: () => null,
    computeScore: (_matches, core) =>
      Number((core.kda * 30 + (core.winRate / 100) * 40).toFixed(1)),
    getMatchBadges: (stats) => {
      const badges: string[] = [];
      const adr = readNumber(stats, 'adr');
      const map = readString(stats, 'map');
      if (map) badges.push(map);
      if (adr !== null) badges.push(`ADR ${Math.round(adr)}`);
      return badges;
    },
    getTrendMetric: (stats) => {
      const k = readNumber(stats, 'kills') ?? 0;
      const d = readNumber(stats, 'deaths') ?? 0;
      const a = readNumber(stats, 'assists') ?? 0;
      return {
        value: Number(((k + a) / Math.max(1, d)).toFixed(2)),
        label: 'KDA',
      };
    },
  };
}

const REGISTRY: Record<string, GamePerformanceModule> = {
  Valorant: valorantModule,
  LoL: lolModule,
};

export function getGamePerformanceModule(game: string): GamePerformanceModule {
  return REGISTRY[game] ?? createGenericModule(game);
}

export function computeCoreStats(
  matches: MatchRecord[],
  assistWeight: number
): CoreMatchStats {
  const total = matches.length;
  if (total === 0) {
    return {
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      avgKills: 0,
      avgDeaths: 0,
      avgAssists: 0,
      kda: 0,
      recentForm: [],
    };
  }

  let wins = 0;
  let totalKills = 0;
  let totalDeaths = 0;
  let totalAssists = 0;

  for (const m of matches) {
    if (readBoolean(m.stats, 'win')) wins += 1;
    totalKills += readNumber(m.stats, 'kills') ?? 0;
    totalDeaths += readNumber(m.stats, 'deaths') ?? 0;
    totalAssists += readNumber(m.stats, 'assists') ?? 0;
  }

  const kda =
    (totalKills + totalAssists * assistWeight) / Math.max(1, totalDeaths);

  return {
    matchesPlayed: total,
    wins,
    losses: total - wins,
    winRate: Number(((wins / total) * 100).toFixed(1)),
    avgKills: Number((totalKills / total).toFixed(1)),
    avgDeaths: Number((totalDeaths / total).toFixed(1)),
    avgAssists: Number((totalAssists / total).toFixed(1)),
    kda: Number(kda.toFixed(2)),
    recentForm: matches
      .slice(0, 10)
      .map((m) => (readBoolean(m.stats, 'win') ? 'W' : 'L')),
  };
}

export function computePickPool(
  matches: MatchRecord[],
  pickKey: string | null,
  assistWeight: number
): PickPoolEntry[] {
  if (!pickKey) return [];

  const buckets = new Map<
    string,
    { matches: number; wins: number; kills: number; deaths: number; assists: number }
  >();

  for (const m of matches) {
    const pick =
      readString(m.stats, pickKey) ||
      readString(m.stats, 'agent') ||
      readString(m.stats, 'champion') ||
      readString(m.stats, 'operator') ||
      readString(m.stats, 'map');

    if (!pick) continue;

    const current = buckets.get(pick) ?? {
      matches: 0,
      wins: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
    };

    current.matches += 1;
    if (readBoolean(m.stats, 'win')) current.wins += 1;
    current.kills += readNumber(m.stats, 'kills') ?? 0;
    current.deaths += readNumber(m.stats, 'deaths') ?? 0;
    current.assists += readNumber(m.stats, 'assists') ?? 0;

    buckets.set(pick, current);
  }

  return Array.from(buckets.entries())
    .map(([name, b]) => ({
      name,
      matches: b.matches,
      wins: b.wins,
      winRate: Number(((b.wins / b.matches) * 100).toFixed(1)),
      avgKills: Number((b.kills / b.matches).toFixed(1)),
      avgDeaths: Number((b.deaths / b.matches).toFixed(1)),
      avgAssists: Number((b.assists / b.matches).toFixed(1)),
      kda: Number(
        ((b.kills + b.assists * assistWeight) / Math.max(1, b.deaths)).toFixed(2)
      ),
    }))
    .sort((a, b) => b.matches - a.matches || b.winRate - a.winRate);
}

export function computeTrendPoints(
  matches: MatchRecord[],
  mod: GamePerformanceModule
): TrendPoint[] {
  // Últimas 12 partidas em ordem cronológica (esquerda -> direita)
  return matches
    .slice(0, 12)
    .reverse()
    .map((m) => {
      const metric = mod.getTrendMetric(m.stats);
      const k = readNumber(m.stats, 'kills') ?? 0;
      const d = readNumber(m.stats, 'deaths') ?? 0;
      const a = readNumber(m.stats, 'assists') ?? 0;
      const pick = mod.pickKey ? readString(m.stats, mod.pickKey) : null;
      const date = new Date(m.created_at);
      const dateLabel = Number.isNaN(date.getTime())
        ? ''
        : new Intl.DateTimeFormat('pt-BR', {
            day: '2-digit',
            month: '2-digit',
          }).format(date);

      return {
        matchId: m.id,
        dateLabel,
        win: readBoolean(m.stats, 'win'),
        pickName: pick,
        primaryValue: metric.value,
        primaryLabel: metric.label,
        kdaLabel: `${k}/${d}/${a}`,
      };
    });
}

/**
 * Leitor automático de campos extras salvos em matches.stats.
 * Garante que novas features adicionadas no bot do Discord apareçam aqui sem retrabalho.
 */
export function extractDynamicExtras(
  matches: MatchRecord[],
  knownKeys: string[]
): DynamicExtraMetric[] {
  if (matches.length === 0) return [];

  const knownSet = new Set(knownKeys);
  const discoveredKeys = new Set<string>();

  for (const m of matches) {
    for (const key of Object.keys(m.stats ?? {})) {
      if (!knownSet.has(key)) discoveredKeys.add(key);
    }
  }

  const extras: DynamicExtraMetric[] = [];
  const total = matches.length;

  for (const key of Array.from(discoveredKeys).sort()) {
    const values = matches
      .map((m) => m.stats?.[key])
      .filter((v) => v !== null && v !== undefined && v !== '');

    if (values.length === 0) continue;

    const coverage = `${values.length}/${total} jogos`;
    const sample = values[0];

    if (typeof sample === 'number') {
      const nums = values.filter((v): v is number => typeof v === 'number');
      if (nums.length === 0) continue;
      const avg = nums.reduce((acc, n) => acc + n, 0) / nums.length;
      const isPercent = /pct|percent|rate/i.test(key);
      const formatted = isPercent
        ? `${avg.toFixed(1)}%`
        : avg >= 1000
          ? formatCompactNumber(avg)
          : Number.isInteger(avg)
            ? String(avg)
            : avg.toFixed(1);

      extras.push({
        key,
        label: humanizeStatKey(key),
        displayValue: formatted,
        coverage,
      });
    } else if (typeof sample === 'boolean') {
      const bools = values.filter((v): v is boolean => typeof v === 'boolean');
      const trueCount = bools.filter(Boolean).length;
      const pct = ((trueCount / bools.length) * 100).toFixed(0);
      extras.push({
        key,
        label: humanizeStatKey(key),
        displayValue: `${pct}%`,
        coverage,
      });
    } else if (typeof sample === 'string') {
      const counts = new Map<string, number>();
      for (const v of values) {
        if (typeof v !== 'string') continue;
        counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
      if (sorted.length === 0) continue;

      extras.push({
        key,
        label: humanizeStatKey(key),
        displayValue: sorted[0][0],
        coverage,
        detailItems: sorted.slice(0, 3).map(([name, count]) => ({
          name,
          value: `${count}x`,
        })),
      });
    } else if (Array.isArray(sample)) {
      const counts = new Map<string, number>();
      for (const arr of values) {
        if (!Array.isArray(arr)) continue;
        for (const item of arr) {
          if (typeof item === 'string' && item.trim()) {
            counts.set(item.trim(), (counts.get(item.trim()) ?? 0) + 1);
          }
        }
      }
      const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
      if (sorted.length === 0) continue;

      extras.push({
        key,
        label: humanizeStatKey(key),
        displayValue: sorted[0][0],
        coverage,
        detailItems: sorted.slice(0, 4).map(([name, count]) => ({
          name,
          value: `${count}x`,
        })),
      });
    } else if (typeof sample === 'object') {
      const sums = new Map<string, number>();
      let objCount = 0;

      for (const obj of values) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) continue;
        let valid = false;
        for (const [subKey, subVal] of Object.entries(
          obj as Record<string, unknown>
        )) {
          const num = Number(subVal);
          if (!Number.isFinite(num)) continue;
          sums.set(subKey, (sums.get(subKey) ?? 0) + num);
          valid = true;
        }
        if (valid) objCount += 1;
      }

      if (objCount === 0) continue;

      const items = Array.from(sums.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, sum]) => ({
          name: humanizeStatKey(name),
          value: (sum / objCount).toFixed(1),
        }));

      extras.push({
        key,
        label: humanizeStatKey(key),
        displayValue: `${items.length} indicadores`,
        coverage,
        detailItems: items,
      });
    }
  }

  return extras;
}

export interface ComparisonMetricRow {
  key: string;
  label: string;
  valueA: number | null;
  valueB: number | null;
  formattedA: string;
  formattedB: string;
  deltaLabel: string | null;
  winner: 'A' | 'B' | 'tie' | null;
  lowerIsBetter?: boolean;
  group: 'core' | 'game' | 'dynamic';
  helper?: string;
}

function createComparisonRow(params: {
  key: string;
  label: string;
  valueA: number | null;
  valueB: number | null;
  format: (value: number) => string;
  formatDelta?: (diff: number) => string;
  lowerIsBetter?: boolean;
  group: 'core' | 'game' | 'dynamic';
  helper?: string;
}): ComparisonMetricRow {
  const {
    key,
    label,
    valueA,
    valueB,
    format,
    formatDelta,
    lowerIsBetter = false,
    group,
    helper,
  } = params;

  const formattedA = valueA !== null ? format(valueA) : '-';
  const formattedB = valueB !== null ? format(valueB) : '-';

  if (valueA === null || valueB === null) {
    return {
      key,
      label,
      valueA,
      valueB,
      formattedA,
      formattedB,
      deltaLabel: null,
      winner: null,
      lowerIsBetter,
      group,
      helper,
    };
  }

  const diff = Number((valueA - valueB).toFixed(2));
  const absDiff = Math.abs(diff);

  let winner: 'A' | 'B' | 'tie' = 'tie';
  if (absDiff > 0.001) {
    if (lowerIsBetter) {
      winner = valueA < valueB ? 'A' : 'B';
    } else {
      winner = valueA > valueB ? 'A' : 'B';
    }
  }

  const deltaLabel =
    absDiff <= 0.001
      ? 'Empate'
      : formatDelta
        ? formatDelta(absDiff)
        : `+${absDiff.toFixed(1)}`;

  return {
    key,
    label,
    valueA,
    valueB,
    formattedA,
    formattedB,
    deltaLabel,
    winner,
    lowerIsBetter,
    group,
    helper,
  };
}

export function buildComparisonMetrics(
  game: string,
  matchesA: MatchRecord[],
  matchesB: MatchRecord[],
  coreA: CoreMatchStats,
  coreB: CoreMatchStats,
  scoreA: number,
  scoreB: number
): ComparisonMetricRow[] {
  const mod = getGamePerformanceModule(game);

  const rows: ComparisonMetricRow[] = [
    createComparisonRow({
      key: 'mvp_score',
      label: 'MVP Score',
      valueA: matchesA.length > 0 ? scoreA : null,
      valueB: matchesB.length > 0 ? scoreB : null,
      format: (v) => v.toFixed(1),
      formatDelta: (d) => `${d.toFixed(1)} pts`,
      group: 'core',
    }),
    createComparisonRow({
      key: 'win_rate',
      label: 'Win Rate',
      valueA: matchesA.length > 0 ? coreA.winRate : null,
      valueB: matchesB.length > 0 ? coreB.winRate : null,
      format: (v) => `${v.toFixed(1)}%`,
      formatDelta: (d) => `${d.toFixed(1)} pp`,
      group: 'core',
    }),
    createComparisonRow({
      key: 'kda',
      label: 'KDA Ratio',
      valueA: matchesA.length > 0 ? coreA.kda : null,
      valueB: matchesB.length > 0 ? coreB.kda : null,
      format: (v) => v.toFixed(2),
      formatDelta: (d) => `${d.toFixed(2)}`,
      group: 'core',
    }),
    createComparisonRow({
      key: 'avg_kills',
      label: 'Abates / Jogo',
      valueA: matchesA.length > 0 ? coreA.avgKills : null,
      valueB: matchesB.length > 0 ? coreB.avgKills : null,
      format: (v) => v.toFixed(1),
      formatDelta: (d) => `${d.toFixed(1)}`,
      group: 'core',
    }),
    createComparisonRow({
      key: 'avg_deaths',
      label: 'Mortes / Jogo',
      valueA: matchesA.length > 0 ? coreA.avgDeaths : null,
      valueB: matchesB.length > 0 ? coreB.avgDeaths : null,
      format: (v) => v.toFixed(1),
      formatDelta: (d) => `-${d.toFixed(1)}`,
      lowerIsBetter: true,
      group: 'core',
      helper: 'Menor e melhor',
    }),
    createComparisonRow({
      key: 'avg_assists',
      label: 'Assistências / Jogo',
      valueA: matchesA.length > 0 ? coreA.avgAssists : null,
      valueB: matchesB.length > 0 ? coreB.avgAssists : null,
      format: (v) => v.toFixed(1),
      formatDelta: (d) => `${d.toFixed(1)}`,
      group: 'core',
    }),
  ];

  // Métricas específicas da modalidade
  if (game === 'Valorant') {
    const acsA = averageField(matchesA, 'combatScore');
    const acsB = averageField(matchesB, 'combatScore');
    const hsA = averageField(matchesA, 'hsPercentage');
    const hsB = averageField(matchesB, 'hsPercentage');
    const adrA = averageField(matchesA, 'adr');
    const adrB = averageField(matchesB, 'adr');
    const dmgA = averageField(matchesA, 'damageDealt');
    const dmgB = averageField(matchesB, 'damageDealt');

    rows.push(
      createComparisonRow({
        key: 'acs',
        label: 'ACS Médio',
        valueA: acsA.average,
        valueB: acsB.average,
        format: (v) => String(Math.round(v)),
        formatDelta: (d) => `${Math.round(d)} ACS`,
        group: 'game',
      }),
      createComparisonRow({
        key: 'hs',
        label: 'Headshot %',
        valueA: hsA.average,
        valueB: hsB.average,
        format: (v) => `${v.toFixed(1)}%`,
        formatDelta: (d) => `${d.toFixed(1)} pp`,
        group: 'game',
      }),
      createComparisonRow({
        key: 'adr',
        label: 'ADR Médio',
        valueA: adrA.average,
        valueB: adrB.average,
        format: (v) => String(Math.round(v)),
        formatDelta: (d) => `${Math.round(d)} ADR`,
        group: 'game',
      }),
      createComparisonRow({
        key: 'damage',
        label: 'Dano Médio',
        valueA: dmgA.average,
        valueB: dmgB.average,
        format: (v) => formatCompactNumber(v),
        formatDelta: (d) => formatCompactNumber(d),
        group: 'game',
      })
    );
  } else if (game === 'LoL') {
    const farmA = averageField(matchesA, 'farm');
    const farmB = averageField(matchesB, 'farm');
    const dmgA = averageField(matchesA, 'damageDealt');
    const dmgB = averageField(matchesB, 'damageDealt');
    const visA = averageField(matchesA, 'visionScore');
    const visB = averageField(matchesB, 'visionScore');

    rows.push(
      createComparisonRow({
        key: 'farm',
        label: 'Farm Médio (CS)',
        valueA: farmA.average,
        valueB: farmB.average,
        format: (v) => `${Math.round(v)} CS`,
        formatDelta: (d) => `${Math.round(d)} CS`,
        group: 'game',
      }),
      createComparisonRow({
        key: 'damage',
        label: 'Dano Médio',
        valueA: dmgA.average,
        valueB: dmgB.average,
        format: (v) => formatCompactNumber(v),
        formatDelta: (d) => formatCompactNumber(d),
        group: 'game',
      }),
      createComparisonRow({
        key: 'vision',
        label: 'Placar de Visão',
        valueA: visA.average,
        valueB: visB.average,
        format: (v) => v.toFixed(1),
        formatDelta: (d) => `${d.toFixed(1)}`,
        group: 'game',
      })
    );
  } else {
    const adrA = averageField(matchesA, 'adr');
    const adrB = averageField(matchesB, 'adr');
    const dmgA = averageField(matchesA, 'damageDealt');
    const dmgB = averageField(matchesB, 'damageDealt');

    if (adrA.count > 0 || adrB.count > 0) {
      rows.push(
        createComparisonRow({
          key: 'adr',
          label: 'ADR Médio',
          valueA: adrA.average,
          valueB: adrB.average,
          format: (v) => String(Math.round(v)),
          formatDelta: (d) => `${Math.round(d)}`,
          group: 'game',
        })
      );
    }

    if (dmgA.count > 0 || dmgB.count > 0) {
      rows.push(
        createComparisonRow({
          key: 'damage',
          label: 'Dano Médio',
          valueA: dmgA.average,
          valueB: dmgB.average,
          format: (v) => formatCompactNumber(v),
          formatDelta: (d) => formatCompactNumber(d),
          group: 'game',
        })
      );
    }
  }

  // Comparação automática de campos numéricos novos adicionados pelo bot
  const knownSet = new Set(mod.knownKeys);
  const dynamicKeys = new Set<string>();

  for (const m of [...matchesA, ...matchesB]) {
    for (const [key, val] of Object.entries(m.stats ?? {})) {
      if (!knownSet.has(key) && typeof val === 'number' && Number.isFinite(val)) {
        dynamicKeys.add(key);
      }
    }
  }

  for (const key of Array.from(dynamicKeys).sort()) {
    const statA = averageField(matchesA, key);
    const statB = averageField(matchesB, key);
    if (statA.count === 0 && statB.count === 0) continue;

    const isPercent = /pct|percent|rate/i.test(key);
    rows.push(
      createComparisonRow({
        key: `dyn_${key}`,
        label: humanizeStatKey(key),
        valueA: statA.average,
        valueB: statB.average,
        format: (v) =>
          isPercent
            ? `${v.toFixed(1)}%`
            : v >= 1000
              ? formatCompactNumber(v)
              : v.toFixed(1),
        formatDelta: (d) =>
          isPercent
            ? `${d.toFixed(1)} pp`
            : d >= 1000
              ? formatCompactNumber(d)
              : d.toFixed(1),
        group: 'dynamic',
      })
    );
  }

  return rows;
}