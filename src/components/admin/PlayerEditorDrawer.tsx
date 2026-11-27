import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadPlayerAvatar } from '../../lib/imageUpload';
import type {
  DivisionType,
  ManagerPlayer,
  PlayerProfileUpsert,
} from '../../types/esports';

interface PlayerEditorDrawerProps {
  player: ManagerPlayer | null;
  onClose: () => void;
  onSaved: () => void;
}

export function PlayerEditorDrawer({
  player,
  onClose,
  onSaved,
}: PlayerEditorDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [displayNick, setDisplayNick] = useState('');
  const [division, setDivision] = useState<DivisionType>('masculino');
  const [isActive, setIsActive] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!player) return;

    setFullName(player.full_name ?? '');
    setDisplayNick(player.display_nick ?? '');
    setDivision(player.division ?? 'masculino');
    setIsActive(player.is_pending ? true : player.is_active);
    setAvatarUrl(player.avatar_url);
    setSelectedFile(null);
    setPreviewUrl(player.avatar_url);
    setErrorMsg(null);
  }, [player]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!player) return null;

  const fallbackNick =
    player.discord_nickname || player.riot_id || player.steam_id || 'Jogador';
  const effectiveNick = displayNick.trim() || fallbackNick;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('A imagem deve ter no máximo 10 MB.');
      return;
    }

    setErrorMsg(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleRemovePhoto() {
    setSelectedFile(null);
    setAvatarUrl(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!player) return;

    if (!fullName.trim()) {
      setErrorMsg('Informe o nome completo do jogador.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      let finalAvatarUrl = avatarUrl;

      if (selectedFile) {
        finalAvatarUrl = await uploadPlayerAvatar(player.discord_id, selectedFile);
      }

      const payload: PlayerProfileUpsert = {
        discord_id: player.discord_id,
        full_name: fullName.trim(),
        display_nick: displayNick.trim() || null,
        avatar_url: finalAvatarUrl,
        division,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('player_profiles')
        .upsert(payload, { onConflict: 'discord_id' });

      if (error) {
        throw new Error(error.message);
      }

      onSaved();
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro inesperado ao salvar perfil.';
      setErrorMsg(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-[#0b1120] shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <span className="text-[11px] font-semibold tracking-widest text-cyan-400 uppercase">
              {player.is_pending ? 'Novo Jogador Linkado' : 'Editar Jogador'}
            </span>
            <h2 className="font-display text-xl font-bold text-white uppercase">
              {player.full_name || fallbackNick}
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

          {/* Dados vindos do bot (somente leitura) */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
            <div>
              <p className="text-slate-500 uppercase">Discord ID</p>
              <p className="mt-0.5 font-mono text-slate-200">{player.discord_id}</p>
            </div>
            <div>
              <p className="text-slate-500 uppercase">Partidas Registradas</p>
              <p className="mt-0.5 font-semibold text-cyan-300">{player.total_matches}</p>
            </div>
            <div>
              <p className="text-slate-500 uppercase">Nick Discord</p>
              <p className="mt-0.5 text-slate-200">{player.discord_nickname || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500 uppercase">Riot ID</p>
              <p className="mt-0.5 text-slate-200">{player.riot_id || '—'}</p>
            </div>
          </div>

          {/* Preview compacto de como aparece no telão */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-[#0d1629] to-slate-950 p-4">
            <p className="mb-3 text-[11px] font-semibold tracking-widest text-slate-400 uppercase">
              Preview no Telão
            </p>
            <div className="flex items-center gap-4">
              <div className="relative flex h-24 w-24 shrink-0 items-end justify-center overflow-hidden rounded-xl border border-cyan-500/30 bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.18),_transparent_70%)]">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Preview do jogador"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-600">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                      division === 'feminino'
                        ? 'bg-fuchsia-500/20 text-fuchsia-300'
                        : 'bg-cyan-500/20 text-cyan-300'
                    }`}
                  >
                    {division}
                  </span>
                  <span className="text-[10px] font-semibold tracking-wider text-amber-400 uppercase">
                    MVP Preview
                  </span>
                </div>
                <p className="font-display mt-1 truncate text-2xl font-bold text-white uppercase">
                  {effectiveNick}
                </p>
                <p className="truncate text-sm text-slate-400">
                  {fullName.trim() || 'Nome Completo do Jogador'}
                </p>
              </div>
            </div>
          </div>

          {/* Upload da foto */}
          <div>
            <label className="mb-2 block text-xs font-medium tracking-wider text-slate-300 uppercase">
              Foto do Jogador (PNG sem fundo ou JPG)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
              >
                <Upload className="h-4 w-4" />
                {previewUrl ? 'Trocar Foto' : 'Enviar Foto'}
              </button>

              {previewUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Convertida automaticamente para WebP mantendo transparência (PNG).
            </p>
          </div>

          {/* Nome completo */}
          <div>
            <label
              htmlFor="full_name"
              className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
            >
              Nome Completo *
            </label>
            <input
              id="full_name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex: Lucas Oliveira"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          {/* Nick de exibição */}
          <div>
            <label
              htmlFor="display_nick"
              className="mb-1.5 block text-xs font-medium tracking-wider text-slate-300 uppercase"
            >
              Nick no Telão (opcional)
            </label>
            <input
              id="display_nick"
              type="text"
              value={displayNick}
              onChange={(e) => setDisplayNick(e.target.value)}
              placeholder={`Fallback automático: ${fallbackNick}`}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Útil para exibir sem a #TAG (ex: colocar apenas &ldquo;Aspas&rdquo; em vez de &ldquo;Aspas#BR1&rdquo;).
            </p>
          </div>

          {/* Divisão */}
          <div>
            <span className="mb-2 block text-xs font-medium tracking-wider text-slate-300 uppercase">
              Divisão / Line-up *
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDivision('masculino')}
                className={`cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  division === 'masculino'
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                }`}
              >
                Masculino
              </button>
              <button
                type="button"
                onClick={() => setDivision('feminino')}
                className={`cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  division === 'feminino'
                    ? 'border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-300'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                }`}
              >
                Feminino (Inclusivo)
              </button>
            </div>
          </div>

          {/* Toggle Ativo no Telão */}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-white">Exibir no Telão</p>
              <p className="text-xs text-slate-400">
                Desative quando o jogador sair da organização (histórico de partidas é mantido).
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
                  Salvar Perfil
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}