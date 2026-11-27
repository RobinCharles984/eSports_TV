import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Image as ImageIcon,
  Loader2,
  QrCode,
  Upload,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '../../lib/supabase';
import { uploadTournamentBanner } from '../../lib/imageUpload';
import type { Tournament, TournamentInput } from '../../types/esports';

interface TournamentEditorDrawerProps {
  open: boolean;
  tournament: Tournament | null;
  onClose: () => void;
  onSaved: () => void;
}

const GAME_OPTIONS = ['Valorant', 'LoL', 'CS2', 'Overwatch', 'Rainbow Six', 'Geral'];

function toDateTimeLocalValue(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocalValue(localValue: string): string | null {
  if (!localValue.trim()) return null;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function formatPreviewDate(localValue: string): string {
  if (!localValue) return 'Data a definir';
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return 'Data a definir';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function TournamentEditorDrawer({
  open,
  tournament,
  onClose,
  onSaved,
}: TournamentEditorDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [game, setGame] = useState('Valorant');
  const [eventDate, setEventDate] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qrTargetUrl, setQrTargetUrl] = useState('');
  const [qrLabel, setQrLabel] = useState('Inscreva-se');
  const [durationSec, setDurationSec] = useState(10);
  const [priority, setPriority] = useState(0);
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    if (tournament) {
      setTitle(tournament.title);
      setGame(tournament.game ?? 'Geral');
      setEventDate(toDateTimeLocalValue(tournament.event_date));
      setSubtitle(tournament.subtitle ?? '');
      setBannerUrl(tournament.banner_url);
      setPreviewUrl(tournament.banner_url);
      setQrTargetUrl(tournament.qr_target_url ?? '');
      setQrLabel(tournament.qr_label ?? 'Inscreva-se');
      setDurationSec(tournament.display_duration_sec ?? 10);
      setPriority(tournament.priority ?? 0);
      setExpiresAt(toDateTimeLocalValue(tournament.expires_at));
      setIsActive(tournament.is_active);
    } else {
      setTitle('');
      setGame('Valorant');
      setEventDate('');
      setSubtitle('');
      setBannerUrl('');
      setPreviewUrl(null);
      setQrTargetUrl('');
      setQrLabel('Inscreva-se');
      setDurationSec(10);
      setPriority(0);
      setExpiresAt('');
      setIsActive(true);
    }

    setSelectedFile(null);
    setErrorMsg(null);
  }, [open, tournament]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!open) return null;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('O banner deve ter no máximo 15 MB.');
      return;
    }

    setErrorMsg(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim()) {
      setErrorMsg('Informe o título do torneio ou anúncio.');
      return;
    }

    const eventDateIso = fromDateTimeLocalValue(eventDate);
    if (!eventDateIso) {
      setErrorMsg('Informe a data e o horário do evento.');
      return;
    }

    if (!selectedFile && !bannerUrl) {
      setErrorMsg('Envie uma imagem de banner para exibir no telão.');
      return;
    }

    const trimmedQr = qrTargetUrl.trim();
    if (trimmedQr && !/^https?:\/\//i.test(trimmedQr)) {
      setErrorMsg('O link do QR Code deve começar com http:// ou https://');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      let finalBannerUrl = bannerUrl;

      if (selectedFile) {
        const fileId = tournament?.id ?? crypto.randomUUID();
        finalBannerUrl = await uploadTournamentBanner(fileId, selectedFile);
      }

      const payload: TournamentInput = {
        title: title.trim(),
        game: game || 'Geral',
        event_date: eventDateIso,
        subtitle: subtitle.trim() || null,
        banner_url: finalBannerUrl,
        qr_target_url: trimmedQr || null,
        qr_label: qrLabel.trim() || 'Inscreva-se',
        display_duration_sec: Math.max(5, Math.min(60, Number(durationSec) || 10)),
        priority: Number(priority) || 0,
        is_active: isActive,
        expires_at: fromDateTimeLocalValue(expiresAt),
      };

      if (tournament) {
        const { error } = await supabase
          .from('tournaments')
          .update(payload)
          .eq('id', tournament.id);

        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('tournaments').insert(payload);
        if (error) throw new Error(error.message);
      }

      onSaved();
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro inesperado ao salvar torneio.';
      setErrorMsg(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#0b1120] shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <span className="text-[11px] font-semibold tracking-widest text-cyan-400 uppercase">
              {tournament ? 'Editar Anúncio' : 'Novo Anúncio de Torneio'}
            </span>
            <h2 className="font-display text-xl font-bold text-white uppercase">
              {tournament ? tournament.title : 'Cadastrar Torneio'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Mini-preview ao vivo do slide com QR Code escaneável */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
            <div className="relative flex min-h-48 items-end justify-between gap-4 p-5">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview do banner"
                  className="absolute inset-0 h-full w-full object-cover opacity-45"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-950 text-slate-700">
                  <ImageIcon className="h-12 w-12" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#060913]/95 via-[#060913]/75 to-[#060913]/40" />

              <div className="relative z-10 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                    {game}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                    <Calendar className="h-3 w-3" />
                    {formatPreviewDate(eventDate)}
                  </span>
                </div>
                <p className="font-display mt-2 truncate text-2xl font-bold text-white uppercase">
                  {title.trim() || 'Nome do Próximo Torneio'}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                  {subtitle.trim() || 'Subtítulo, premiação ou detalhes rápidos do evento.'}
                </p>
              </div>

              {qrTargetUrl.trim() && (
                <div className="relative z-10 flex shrink-0 flex-col items-center rounded-xl bg-white p-2.5 text-slate-950 shadow-xl">
                  <QRCodeSVG value={qrTargetUrl.trim()} size={88} level="M" />
                  <span className="mt-1.5 max-w-[92px] truncate text-[10px] font-bold tracking-wide uppercase">
                    {qrLabel.trim() || 'Inscreva-se'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Upload do banner */}
          <div>
            <label className="mb-2 block text-xs font-medium tracking-wider text-slate-300 uppercase">
              Banner do Torneio (16:9 recomendado) *
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
              >
                <Upload className="h-4 w-4" />
                {previewUrl ? 'Trocar Banner' : 'Enviar Banner'}
              </button>
              <span className="text-xs text-slate-500">
                Redimensionado automaticamente para até 1920px em WebP.
              </span>
            </div>
          </div>

          {/* Título e Modalidade */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="t_title"
                className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
              >
                Título do Torneio *
              </label>
              <input
                id="t_title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Copa Inatel Valorant 2026"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label
                htmlFor="t_game"
                className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
              >
                Modalidade
              </label>
              <select
                id="t_game"
                value={game}
                onChange={(e) => setGame(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
              >
                {GAME_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Subtítulo */}
          <div>
            <label
              htmlFor="t_subtitle"
              className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
            >
              Subtítulo / Chamada (opcional)
            </label>
            <input
              id="t_subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Ex: Inscrições abertas até sexta • Presencial no Lab eSports"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500"
            />
          </div>

          {/* Datas */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="t_event_date"
                className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
              >
                Data e Hora do Evento *
              </label>
              <input
                id="t_event_date"
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label
                htmlFor="t_expires_at"
                className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
              >
                Sair do Telão em (opcional)
              </label>
              <input
                id="t_expires_at"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Se preenchido, o telão oculta este slide automaticamente após essa data.
              </p>
            </div>
          </div>

          {/* QR Code */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
              <QrCode className="h-4 w-4" />
              QR Code Dinâmico (opcional)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="t_qr_url"
                  className="mb-1 block text-[11px] text-slate-400 uppercase"
                >
                  Link de destino (Forms, Battlefy, Discord...)
                </label>
                <input
                  id="t_qr_url"
                  type="url"
                  value={qrTargetUrl}
                  onChange={(e) => setQrTargetUrl(e.target.value)}
                  placeholder="https://forms.gle/..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label
                  htmlFor="t_qr_label"
                  className="mb-1 block text-[11px] text-slate-400 uppercase"
                >
                  Texto abaixo do QR
                </label>
                <input
                  id="t_qr_label"
                  type="text"
                  value={qrLabel}
                  onChange={(e) => setQrLabel(e.target.value)}
                  placeholder="Inscreva-se"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Aponte a câmera do celular no preview acima para testar o redirecionamento antes de publicar.
            </p>
          </div>

          {/* Duração e Prioridade */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="t_duration"
                className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
              >
                Tempo no Telão (segundos)
              </label>
              <input
                id="t_duration"
                type="number"
                min={5}
                max={60}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label
                htmlFor="t_priority"
                className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
              >
                Prioridade (maior aparece antes)
              </label>
              <input
                id="t_priority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Ativo */}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-white">Anúncio Ativo no Telão</p>
              <p className="text-xs text-slate-400">
                Desative para pausar a exibição sem apagar o torneio cadastrado.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-5 w-5 accent-cyan-500"
            />
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  {tournament ? 'Salvar Alterações' : 'Publicar Torneio'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}