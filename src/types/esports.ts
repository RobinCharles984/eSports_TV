export type GameType = 'Valorant' | 'LoL';
export type PeriodType = 'week' | 'month';
export type DivisionType = 'masculino' | 'feminino';
export type LeaderboardDivision = DivisionType | 'geral';

/** Retorno da RPC public.get_esports_leaderboard */
export interface LeaderboardEntry {
  rank_position: number;
  discord_id: string;
  full_name: string;
  display_nick: string;
  avatar_url: string | null;
  division: DivisionType;
  matches_played: number;
  wins: number;
  win_rate: number;
  avg_kills: number;
  avg_deaths: number;
  avg_assists: number;
  kda: number;
  avg_acs: number;
  avg_hs: number;
  avg_adr: number;
  avg_farm: number;
  avg_vision: number;
  avg_damage: number;
  main_pick: string | null;
  mvp_score: number;
}

/** Retorno da View public.vw_manager_players */
export interface ManagerPlayer {
  discord_id: string;
  discord_nickname: string | null;
  riot_id: string | null;
  steam_id: string | null;
  linked_at: string;
  full_name: string | null;
  display_nick: string | null;
  avatar_url: string | null;
  division: DivisionType | null;
  is_active: boolean;
  is_pending: boolean;
  total_matches: number;
}

/** Payload de upsert na tabela public.player_profiles */
export interface PlayerProfileUpsert {
  discord_id: string;
  full_name: string;
  display_nick: string | null;
  avatar_url: string | null;
  division: DivisionType;
  is_active: boolean;
  updated_at?: string;
}

/** Registro da tabela public.tournaments */
export interface Tournament {
  id: string;
  title: string;
  game: string | null;
  event_date: string;
  subtitle: string | null;
  banner_url: string;
  qr_target_url: string | null;
  qr_label: string | null;
  display_duration_sec: number;
  priority: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export type TournamentInput = Omit<Tournament, 'id' | 'created_at'>;