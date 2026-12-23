export type VideoMeta = {
  duration: number;
  width: number;
  height: number;
  poster: Blob | null;
};

export const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v', 'video/mov'];

export function isVideoFile(file: File): boolean {
  return ACCEPTED_VIDEO_TYPES.includes(file.type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
}

/**
 * Reads real metadata (duration / dimensions) from the browser's media stack and
 * captures a poster frame on a canvas. This is the client half of the NEXA
 * processing pipeline: no metadata is ever faked, the numbers come from the file.
 */
export async function probeVideo(file: File): Promise<VideoMeta> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('metadata_timeout')), 20000);
      const done = () => {
        window.clearTimeout(timer);
        resolve();
      };
      if (video.readyState >= 1 && video.videoWidth) return done();
      video.onloadedmetadata = done;
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('unreadable_video'));
      };
    });

    const duration = isFinite(video.duration) ? video.duration : 0;
    const width = video.videoWidth || 0;
    const height = video.videoHeight || 0;
    let poster: Blob | null = null;

    try {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 9000);
        video.onseeked = () => {
          window.clearTimeout(timer);
          resolve();
        };
        video.currentTime = Math.min(1.5, Math.max(0.15, duration / 2 || 0.5));
      });
      const scale = Math.min(1, 720 / Math.max(1, width));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        poster = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
      }
    } catch {
      poster = null;
    }

    return { duration, width, height, poster };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
