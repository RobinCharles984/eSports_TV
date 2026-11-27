import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  Clock,
  Edit3,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Trophy,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Tournament } from '../../types/esports';
import { TournamentEditorDrawer } from './TournamentEditorDrawer';

type TournamentFilter = 'all' | 'live' | 'inactive';

function isExpired(t: Tournament): boolean {
  if (!t.expires_at) return false;
  return new Date(t.expires_at).getTime() < Date.now();
}

function isLive(t: Tournament): boolean {
  return t.is_active && !isExpired(t);
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function TournamentsManager() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<TournamentFilter>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTournament, setEditingTournament] = useState<Tournament | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const {
    data: tournaments = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['manager-tournaments'],
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from('tournaments')
        .select('*')
        .order('priority', { ascending: false })
        .order('event_date', { ascending: true });

      if (queryError) throw new Error(queryError.message);
      return (data ?? []) as Tournament[];
    },
  });

  const counts = useMemo(() => {
    const live = tournaments.filter(isLive).length;
    const inactive = tournaments.length - live;
    return { all: tournaments.length, live, inactive };
  }, [tournaments]);

  const filtered = useMemo(() => {
    return tournaments.filter((t) => {
      if (filter === 'live') return isLive(t);
      if (filter === 'inactive') return !isLive(t);
      return true;
    });
  }, [tournaments, filter]);

  function openNewDrawer() {
    setEditingTournament(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(t: Tournament) {
    setEditingTournament(t);
    setDrawerOpen(true);
  }

  async function handleToggleActive(t: Tournament) {
    setBusyId(t.id);
    try {
      const { error: updateError } = await supabase
        .from('tournaments')
        .update({ is_active: !t.is_active })
        .eq('id', t.id);

      if (updateError) throw updateError;
      await queryClient.invalidateQueries({ queryKey: ['manager-tournaments'] });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(t: Tournament) {
    const confirmed = window.confirm(
      `Tem certeza que deseja excluir o anúncio "${t.title}"?`
    );
    if (!confirmed) return;

    setBusyId(t.id);
    try {
      const { error: deleteError } = await supabase
        .from('tournaments')
        .delete()
        .eq('id', t.id);

      if (deleteError) throw deleteError;
      await queryClient.invalidateQueries({ queryKey: ['manager-tournaments'] });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-6">
      {/* Barra superior de ações e filtros */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'Todos', count: counts.all },
              { id: 'live', label: 'No Ar', count: counts.live },
              { id: 'inactive', label: 'Pausados / Expirados', count: counts.inactive },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                filter === tab.id
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {tab.label}
              <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[11px] text-slate-200">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Atualizar
          </button>

          <button
            type="button"
            onClick={openNewDrawer}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Novo Torneio
          </button>
        </div>
      </div>

      {/* Conteúdo */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          <p className="text-sm">Carregando anúncios de torneios...</p>
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-rose-400" />
          <p className="text-sm text-rose-200">
            Erro ao carregar torneios: {error instanceof Error ? error.message : 'Falha desconhecida'}
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 py-16 text-center">
          <Trophy className="h-10 w-10 text-slate-600" />
          <div>
            <p className="text-sm font-medium text-slate-300">
              Nenhum torneio cadastrado neste filtro.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Crie o primeiro anúncio para aparecer no telão com banner e QR Code.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewDrawer}
            className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950"
          >
            <Plus className="h-4 w-4" />
            Cadastrar Torneio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filtered.map((t) => {
            const expired = isExpired(t);
            const live = isLive(t);

            return (
              <article
                key={t.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 transition hover:border-slate-700"
              >
                <div className="relative h-44 w-full bg-slate-950">
                  <img
                    src={t.banner_url}
                    alt={t.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1120] via-transparent to-black/40" />

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {live ? (
                      <span className="rounded-md bg-emerald-500/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-950 uppercase">
                        No Ar
                      </span>
                    ) : expired ? (
                      <span className="rounded-md bg-amber-500/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-950 uppercase">
                        Expirado
                      </span>
                    ) : (
                      <span className="rounded-md bg-slate-800/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                        Pausado
                      </span>
                    )}

                    {t.game && (
                      <span className="rounded-md bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase backdrop-blur-xs">
                        {t.game}
                      </span>
                    )}
                  </div>

                  {t.qr_target_url && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                      <QrCode className="h-3 w-3" />
                      QR Ativo
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white uppercase">
                      {t.title}
                    </h3>
                    {t.subtitle && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                        {t.subtitle}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                        {formatDateTime(t.event_date)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-cyan-400" />
                        {t.display_duration_sec}s no telão
                      </span>
                      <span className="text-slate-500">Prioridade: {t.priority}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleToggleActive(t)}
                      className="cursor-pointer rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
                    >
                      {busyId === t.id ? '...' : t.is_active ? 'Pausar' : 'Ativar'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleDelete(t)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                        title="Excluir torneio"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditDrawer(t)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TournamentEditorDrawer
        open={drawerOpen}
        tournament={editingTournament}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['manager-tournaments'] });
        }}
      />
    </section>
  );
}