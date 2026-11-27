import { supabase } from './supabase';
import type {
  GameType,
  LeaderboardDivision,
  LeaderboardEntry,
  PeriodType,
  Tournament,
} from '../types/esports';
import type { DisplaySlide } from '../types/display';

const ACTIVE_GAMES: GameType[] = ['Valorant', 'LoL'];
const PERIODS: PeriodType[] = ['week', 'month'];
const DIVISIONS: LeaderboardDivision[] = ['masculino', 'feminino', 'geral'];

const SLIDE_DURATIONS = {
  mvpWeek: 8,
  mvpMonth: 9,
  ranking: 9,
  tournamentFallback: 10,
} as const;

function normalizeEntry(row: Record<string, unknown>): LeaderboardEntry {
  return {
    rank_position: Number(row.rank_position ?? 0),
    discord_id: String(row.discord_id ?? ''),
    full_name: String(row.full_name ?? ''),
    display_nick: String(row.display_nick ?? ''),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    division: (row.division === 'feminino' ? 'feminino' : 'masculino'),
    matches_played: Number(row.matches_played ?? 0),
    wins: Number(row.wins ?? 0),
    win_rate: Number(row.win_rate ?? 0),
    avg_kills: Number(row.avg_kills ?? 0),
    avg_deaths: Number(row.avg_deaths ?? 0),
    avg_assists: Number(row.avg_assists ?? 0),
    kda: Number(row.kda ?? 0),
    avg_acs: Number(row.avg_acs ?? 0),
    avg_hs: Number(row.avg_hs ?? 0),
    avg_adr: Number(row.avg_adr ?? 0),
    avg_farm: Number(row.avg_farm ?? 0),
    avg_vision: Number(row.avg_vision ?? 0),
    avg_damage: Number(row.avg_damage ?? 0),
    main_pick: row.main_pick ? String(row.main_pick) : null,
    mvp_score: Number(row.mvp_score ?? 0),
  };
}

async function fetchLeaderboard(
  game: GameType,
  period: PeriodType,
  division: LeaderboardDivision
): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase.rpc('get_esports_leaderboard', {
    p_game: game,
    p_period: period,
    p_division: division,
    p_limit: 5,
  });

  if (error) {
    throw new Error(`RPC ${game}/${period}/${division}: ${error.message}`);
  }

  return ((data ?? []) as Record<string, unknown>[]).map(normalizeEntry);
}

async function fetchActiveTournaments(): Promise<Tournament[]> {
  const { data, error } = await supabase
    .from('tournaments')
    .select('*')
    .eq('is_active', true)
    .order('priority', { ascending: false })
    .order('event_date', { ascending: true });

  if (error) {
    throw new Error(`Torneios: ${error.message}`);
  }

  const now = Date.now();
  return ((data ?? []) as Tournament[]).filter((t) => {
    if (!t.expires_at) return true;
    const expiresTime = new Date(t.expires_at).getTime();
    return Number.isNaN(expiresTime) || expiresTime > now;
  });
}

export async function fetchDisplayPlaylist(): Promise<DisplaySlide[]> {
  type BucketKey = `${GameType}:${PeriodType}:${LeaderboardDivision}`;

  const leaderboardRequests: Array<{
    key: BucketKey;
    promise: Promise<LeaderboardEntry[]>;
  }> = [];

  for (const game of ACTIVE_GAMES) {
    for (const period of PERIODS) {
      for (const division of DIVISIONS) {
        leaderboardRequests.push({
          key: `${game}:${period}:${division}`,
          promise: fetchLeaderboard(game, period, division),
        });
      }
    }
  }

  const [leaderboardResults, tournaments] = await Promise.all([
    Promise.all(
      leaderboardRequests.map(async (req) => ({
        key: req.key,
        entries: await req.promise,
      }))
    ),
    fetchActiveTournaments(),
  ]);

  const bucketMap = new Map<BucketKey, LeaderboardEntry[]>();
  for (const result of leaderboardResults) {
    bucketMap.set(result.key, result.entries);
  }

  const slides: DisplaySlide[] = [];

  // Ordem por modalidade:
  // MVPs Semana (Masc -> Fem -> Geral) -> Rankings Semana (Masc -> Fem -> Geral)
  // MVPs Mês (Masc -> Fem -> Geral) -> Rankings Mês (Masc -> Fem -> Geral)
  for (const game of ACTIVE_GAMES) {
    for (const period of PERIODS) {
      for (const division of DIVISIONS) {
        const entries = bucketMap.get(`${game}:${period}:${division}`) ?? [];
        if (entries.length === 0) continue;

        slides.push({
          id: `mvp-${game}-${period}-${division}`,
          type: 'mvp',
          game,
          period,
          division,
          player: entries[0],
          durationSec:
            period === 'week' ? SLIDE_DURATIONS.mvpWeek : SLIDE_DURATIONS.mvpMonth,
        });
      }

      for (const division of DIVISIONS) {
        const entries = bucketMap.get(`${game}:${period}:${division}`) ?? [];
        if (entries.length === 0) continue;

        slides.push({
          id: `ranking-${game}-${period}-${division}`,
          type: 'ranking',
          game,
          period,
          division,
          entries,
          durationSec: SLIDE_DURATIONS.ranking,
        });
      }
    }
  }

  // Anúncios de torneios ao final de cada ciclo
  for (const tournament of tournaments) {
    slides.push({
      id: `tournament-${tournament.id}`,
      type: 'tournament',
      tournament,
      durationSec:
        tournament.display_duration_sec || SLIDE_DURATIONS.tournamentFallback,
    });
  }

  return slides;
}

export function getSlideImageUrls(slide: DisplaySlide | undefined): string[] {
  if (!slide) return [];

  if (slide.type === 'mvp') {
    return slide.player.avatar_url ? [slide.player.avatar_url] : [];
  }

  if (slide.type === 'ranking') {
    return slide.entries
      .map((entry) => entry.avatar_url)
      .filter((url): url is string => Boolean(url));
  }

  return slide.tournament.banner_url ? [slide.tournament.banner_url] : [];
}