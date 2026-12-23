import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CloudUpload, Loader2, RefreshCw, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { FeedVideo, Visibility } from '../lib/types';
import { formatBytes, formatDuration } from '../lib/format';
import { probeVideo, isVideoFile, MAX_VIDEO_BYTES, MAX_IMAGE_BYTES, type VideoMeta } from '../lib/videoMeta';
import { signUpload, uploadSigned } from '../lib/uploader';
import { useToast } from '../components/Toast';

type Stage = 'pick' | 'probing' | 'ready' | 'uploading' | 'processing' | 'done';

const STEPS = [
  { key: 'upload', label: 'upload.stepUpload' },
  { key: 'process', label: 'upload.stepProcess' },
  { key: 'publish', label: 'upload.stepPublish' },
] as const;

function uploadMuxDirect(uploadUrl: string, file: File, onProgress: (ratio: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', uploadUrl);
    request.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error('Mux upload failed with status ' + request.status));
    };
    request.onerror = () => reject(new Error('Network error while uploading to Mux.'));
    request.onabort = () => reject(new Error('Mux upload was interrupted.'));
    request.send(file);
  });
}

export default function UploadPage() {
  const { t, lang: uiLang } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const draftKey = 'nexa-upload-draft:' + (user?.id || 'guest');
  const [draft] = useState(() => {
    try { return JSON.parse(localStorage.getItem(draftKey) || 'null') as { caption?: string; lang?: 'ar' | 'en'; visibility?: Visibility } | null; }
    catch { return null; }
  });

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [stage, setStage] = useState<Stage>('pick');
  const [progress, setProgress] = useState(0);
  const [caption, setCaption] = useState(draft?.caption || '');
  const [lang, setLang] = useState<'ar' | 'en'>(draft?.lang === 'en' ? 'en' : 'ar');
  const [visibility, setVisibility] = useState<Visibility>(draft?.visibility || 'public');
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<FeedVideo | null>(null);
  const [dragging, setDragging] = useState(false);
  const [muxConfigured, setMuxConfigured] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ configured: boolean }>('/mux-upload')
      .then((result) => { if (active) setMuxConfigured(result.configured); })
      .catch(() => { if (active) setMuxConfigured(false); });
    return () => { active = false; };
  }, []);

  const reset = useCallback(() => {
    setFile(null);
    setMeta(null);
    setPreviewUrl(null);
    setPosterUrl(null);
    setPosterFile(null);
    setStage('pick');
    setProgress(0);
    setCaption('');
    setError(null);
    setPublished(null);
    try { localStorage.removeItem(draftKey); } catch { /* storage may be unavailable */ }
  }, [draftKey]);

  const handleFile = useCallback(
    async (selected: File) => {
      setError(null);
      if (!isVideoFile(selected)) {
        setError(t('upload.invalidType'));
        return;
      }
      if (selected.size > MAX_VIDEO_BYTES) {
        setError(t('upload.fileTooLarge'));
        return;
      }
      setFile(selected);
      setStage('probing');
      setPreviewUrl(URL.createObjectURL(selected));
      try {
        const info = await probeVideo(selected);
        setMeta(info);
        if (info.poster) {
          const generatedCover = new File([info.poster], 'poster.jpg', { type: info.poster.type || 'image/jpeg' });
          setPosterFile(generatedCover);
          setPosterUrl(URL.createObjectURL(generatedCover));
        }
        setStage('ready');
      } catch {
        setError(t('upload.invalidType'));
        setStage('pick');
      }
    },
    [t],
  );

  const publish = async () => {
    if (!file || !meta) return;
    if (!user) {
      navigate('/login');
      return;
    }
    setStage('uploading');
    setProgress(0);
    setError(null);
    let muxVideoId: string | null = null;
    try {
      const muxStatus = await api<{ configured: boolean }>('/mux-upload').catch(() => ({ configured: false }));
      setMuxConfigured(muxStatus.configured);
      if (visibility !== 'public' && !muxStatus.configured) {
        setStage('ready');
        setError(uiLang === 'ar'
          ? 'الفيديوهات الخاصة وللمتابعين تتطلب إعداد Mux للتشغيل الآمن. اختر عام أو أكمل إعداد Mux أولاً.'
          : 'Followers-only and private videos require Mux signed playback. Choose Public or configure Mux first.');
        return;
      }
      if (muxStatus.configured) {
        const mux = await api<{ videoId: string; uploadUrl: string }>('/mux-upload', {
          method: 'POST',
          body: {
            caption,
            lang,
            visibility,
            duration_sec: Math.round(meta.duration * 10) / 10,
            width: meta.width,
            height: meta.height,
            size_bytes: file.size,
          },
        });
        muxVideoId = mux.videoId;
        await uploadMuxDirect(mux.uploadUrl, file, (ratio) => setProgress(Math.round(ratio * 82)));

        const selectedPoster = posterFile || (meta.poster ? new File([meta.poster], 'poster.jpg', { type: 'image/jpeg' }) : null);
        if (selectedPoster && visibility === 'public') {
          setProgress(88);
          const posterSign = await signUpload('image', selectedPoster);
          await uploadSigned(posterSign, selectedPoster, selectedPoster.type || 'image/jpeg');
          await api('/mux-upload', {
            method: 'POST',
            body: { action: 'poster', videoId: mux.videoId, posterPath: posterSign.path },
          });
        }

        setProgress(100);
        setStage('processing');
        setPublished({ id: mux.videoId, status: 'processing', poster_url: posterUrl } as FeedVideo);
        setStage('done');
        try { localStorage.removeItem(draftKey); } catch { /* storage may be unavailable */ }
        push(t('upload.processingQueued'), 'success');
        return;
      }

      const videoSign = await signUpload('video', file, visibility);
      await uploadSigned(videoSign, file, file.type, setProgress);

      let posterPath: string | null = null;
      const selectedPoster = posterFile || (meta.poster ? new File([meta.poster], 'poster.jpg', { type: 'image/jpeg' }) : null);
      if (selectedPoster) {
        const posterSign = await signUpload('image', selectedPoster);
        await uploadSigned(posterSign, selectedPoster, selectedPoster.type || 'image/jpeg');
        posterPath = posterSign.path;
      }

      setStage('processing');
      const res = await api<{ video: FeedVideo; processing: { status: string; reason?: string } }>('/videos', {
        method: 'POST',
        body: {
          storage_path: videoSign.path,
          poster_path: posterPath,
          caption,
          lang,
          visibility,
          duration_sec: Math.round(meta.duration * 10) / 10,
          width: meta.width,
          height: meta.height,
          size_bytes: file.size,
        },
      });

      if (res.processing.status !== 'ready') {
        setStage('ready');
        setError(res.processing.reason === 'caption_rejected' ? t('upload.rejected') : t('upload.uploadFailed'));
        return;
      }
      setPublished(res.video);
      setStage('done');
      try { localStorage.removeItem(draftKey); } catch { /* storage may be unavailable */ }
      push(t('upload.published'), 'success');
    } catch (err: unknown) {
      if (muxVideoId) {
        await api('/mux-upload', {
          method: 'POST',
          body: { action: 'failed', videoId: muxVideoId, reason: err instanceof Error ? err.message : 'Upload failed' },
        }).catch(() => undefined);
      }
      setStage('ready');
      setError(err instanceof Error ? err.message : t('upload.uploadFailed'));
    }
  };

  const hashtags = caption.match(/#[\p{L}\p{N}_]+/gu) || [];

  useEffect(() => {
    if (stage === 'done' || stage === 'uploading' || stage === 'processing') return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ caption, lang, visibility, updatedAt: Date.now() }));
    } catch {
      // Drafts are best-effort when browser storage is unavailable.
    }
  }, [draftKey, caption, lang, visibility, stage]);


  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-5 lg:pb-10">
      <h1 className="text-xl font-bold sm:text-2xl">{t('upload.title')}</h1>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-zinc-400">{t('upload.subtitle')}</p>

      <div className="mt-5 flex items-center gap-2">
        {STEPS.map((step, index) => {
          const stageIndex =
            stage === 'pick' || stage === 'probing' ? 0 : stage === 'uploading' ? 0 : stage === 'processing' ? 1 : stage === 'done' ? 3 : 1;
          const done = stageIndex > index;
          const activeStep = stageIndex === index;
          return (
            <div key={step.key} className="flex flex-1 items-center gap-2">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition ${
                  done
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : activeStep
                      ? 'bg-gradient-to-br from-brand-pink to-brand-violet text-white'
                      : 'bg-white/5 text-zinc-500'
                }`}
              >
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span className={`hidden text-xs font-semibold sm:block ${activeStep ? 'text-white' : 'text-zinc-500'}`}>
                {t(step.label as Parameters<typeof t>[0])}
              </span>
              {index < STEPS.length - 1 && <span className="h-px flex-1 bg-white/10" />}
            </div>
          );
        })}
      </div>

      {stage === 'done' && published ? (
        <div className="card mt-6 gold-hairline p-8 text-center animate-pop">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15">
            <Check className="size-7 text-emerald-300" />
          </div>
          <h2 className="mt-4 text-xl font-bold">{published.status === 'processing' ? t('upload.processingTitle') : t('upload.successTitle')}</h2>
          <p className="mt-2 text-sm text-zinc-400">{published.status === 'processing' ? t('upload.processingMuxDesc') : t('upload.successDesc')}</p>
          {published.poster_url && (
            <img
              src={published.poster_url}
              alt=""
              className="mx-auto mt-5 h-56 rounded-2xl object-cover"
            />
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to={published.status === 'processing' ? '/studio' : '/v/' + published.id} className="btn btn-primary">
              {published.status === 'processing' ? t('studio.title') : t('upload.viewVideo')}
            </Link>
            <button type="button" className="btn btn-ghost" onClick={reset}>
              {t('upload.uploadAnother')}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFile(dropped);
              }}
              className={`gold-hairline relative flex min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-white/[0.02] p-6 text-center transition ${
                dragging ? 'border-brand-pink/70 bg-brand-pink/5' : 'border-white/10'
              }`}
            >
              {previewUrl && file ? (
                <>
                  <video
                    src={previewUrl}
                    poster={posterUrl || undefined}
                    controls
                    muted
                    playsInline
                    className="max-h-[420px] w-auto rounded-xl"
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] text-zinc-400">
                    <span>{formatDuration(meta?.duration)}</span>
                    <span>
                      {meta?.width}×{meta?.height}
                    </span>
                    <span>{formatBytes(file.size)}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <input
                      ref={posterInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(event) => {
                        const selected = event.target.files?.[0];
                        if (selected && selected.type.startsWith('image/') && selected.size <= MAX_IMAGE_BYTES) {
                          setPosterFile(selected);
                          setPosterUrl(URL.createObjectURL(selected));
                        } else if (selected) {
                          setError(t('upload.invalidType'));
                        }
                        event.target.value = '';
                      }}
                    />
                    <button type="button" onClick={() => posterInputRef.current?.click()} className="btn btn-ghost px-3 py-1.5 text-xs">
                      {t('upload.chooseCover')}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={reset}
                    className="btn btn-ghost mt-3 px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className="size-3.5" />
                    {t('upload.replaceFile')}
                  </button>
                </>
              ) : (
                <>
                  <div className="gold-hairline mx-auto flex size-16 items-center justify-center rounded-2xl bg-white/[0.03]">
                    {stage === 'probing' ? (
                      <Loader2 className="size-7 animate-spin text-brand-pink" />
                    ) : (
                      <CloudUpload className="size-7 text-gold-300" />
                    )}
                  </div>
                  <p className="mt-4 text-sm font-semibold text-zinc-200">
                    {stage === 'probing' ? t('upload.extracting') : t('upload.dropHint')}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">{t('upload.fileRules')}</p>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="btn btn-gold mt-4"
                  >
                    {t('upload.orBrowse')}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="btn btn-ghost mt-2 px-4 py-2 text-xs"
              >
                {t('upload.recordVideo')}
              </button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                className="hidden"
                onChange={(event) => {
                  const selected = event.target.files?.[0];
                  if (selected) handleFile(selected);
                  event.target.value = '';
                }}
              />
              <input
                ref={inputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mov"
                className="hidden"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) handleFile(selected);
                  e.target.value = '';
                }}
              />
            </div>

            {stage === 'uploading' && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-400">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin" />
                    {t('upload.uploading')}
                  </span>
                  <span className="font-semibold text-white">{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-pink via-brand-violet to-brand-amber transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {stage === 'processing' && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-zinc-300">
                <Loader2 className="size-4 animate-spin text-brand-pink" />
                <span>{t('upload.processingDesc')}</span>
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                <span>{error}</span>
                <button type="button" onClick={() => setError(null)}>
                  <X className="size-4" />
                </button>
              </div>
            )}
          </div>

          <div className="card h-fit space-y-4 p-4">
            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <span>{t('upload.caption')}</span>
                <span className="text-zinc-600">{caption.length}/300</span>
              </label>
              <textarea
                className="field min-h-[104px] resize-none"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={t('upload.captionPlaceholder')}
                maxLength={300}
              />
              <p className="mt-1 text-[11px] text-zinc-600">{t('upload.captionHint')}</p>
              {hashtags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {hashtags.map((h) => (
                    <span key={h} className="rounded-full bg-brand-pink/15 px-2 py-0.5 text-[11px] font-semibold text-gold-200">
                      {h}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('upload.languageLabel')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['ar', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                      lang === l
                        ? 'border-brand-pink/60 bg-brand-pink/10 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400'
                    }`}
                  >
                    {l === 'ar' ? t('common.arabic') : t('common.english')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('upload.visibilityLabel')}
              </label>
              <select
                className="field"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as Visibility)}
              >
                <option value="public">{t('common.public')}</option>
                <option value="followers" disabled={!muxConfigured}>{t('common.followersOnly')}</option>
                <option value="private" disabled={!muxConfigured}>{t('common.private')}</option>
              </select>
              {!muxConfigured && (
                <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                  {uiLang === 'ar'
                    ? 'النشر للمُتابعين أو بشكل خاص يتطلب إعداد Mux بمفاتيح التشغيل الموقّع.'
                    : 'Followers-only and private publishing requires Mux signed-playback credentials.'}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={publish}
              disabled={!file || !meta || stage === 'uploading' || stage === 'processing'}
              className="btn btn-primary w-full py-3"
            >
              {(stage === 'uploading' || stage === 'processing') && <Loader2 className="size-4 animate-spin" />}
              {stage === 'processing'
                ? t('upload.publishing')
                : stage === 'uploading'
                  ? t('upload.uploading')
                  : t('upload.publish')}
            </button>

            {!user && <p className="text-center text-[11px] text-gold-300">{t('upload.needAuth')}</p>}
          </div>
        </div>
      )}

    </div>
  );
}
