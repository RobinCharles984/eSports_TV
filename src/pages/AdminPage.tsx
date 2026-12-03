import { useState } from 'react';
import {
  Activity,
  BarChart3,
  LogOut,
  Monitor,
  Radio,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLiveSessions } from '../hooks/useLiveSessions';
import { LiveTrainingsManager } from '../components/admin/LiveTrainingsManager';
import { TrainingsHistoryManager } from '../components/admin/TrainingHistoryManager';
import { PerformanceManager } from '../components/admin/PerformanceManager';
import { PlayersManager } from '../components/admin/PlayerManager';
import { TournamentsManager } from '../components/admin/TournamentsManager';

type AdminTab = 'live' | 'trainings' | 'performance' | 'players' | 'tournaments';

export function AdminPage() {
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('live');

  const live = useLiveSessions();
  const activeSessionsCount = live.sessions.length;

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-wider text-white uppercase">
                Inatel eSports
              </h1>
              <p className="text-xs text-slate-400">
                Logado como <span className="text-slate-200">{user?.email}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
            >
              <Monitor className="h-4 w-4" />
              Abrir Telão
            </a>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6">
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'live'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="h-4 w-4" />
            Ao Vivo
            {activeSessionsCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                {activeSessionsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('trainings')}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'trainings'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="h-4 w-4" />
            Treinos
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('performance')}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'performance'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Desempenho
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('players')}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'players'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-4 w-4" />
            Jogadores
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tournaments')}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === 'tournaments'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="h-4 w-4" />
            Torneios
          </button>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {activeTab === 'live' && (
          <LiveTrainingsManager
            sessions={live.sessions}
            isLoading={live.isLoading}
            isError={live.isError}
            error={live.error}
            isFetching={live.isFetching}
            realtimeStatus={live.realtimeStatus}
            onRefresh={() => void live.refetch()}
          />
        )}

        {activeTab === 'trainings' && <TrainingsHistoryManager />}
        {activeTab === 'performance' && <PerformanceManager />}
        {activeTab === 'players' && <PlayersManager />}
        {activeTab === 'tournaments' && <TournamentsManager />}
      </main>
    </div>
  );
}