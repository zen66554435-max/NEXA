import { api } from './api';
import supabase from './supabase';

export type SignedUpload = {
  path: string;
  token: string;
  url: string;
  kind: 'video' | 'image';
  maxBytes: number;
};

export async function signUpload(kind: 'video' | 'image', file: File, visibility?: 'public' | 'followers' | 'private'): Promise<SignedUpload> {
  return api<SignedUpload>('/upload', {
    method: 'POST',
    body: {
      kind,
      fileName: file.name,
      contentType: file.type,
      sizeBytes: file.size,
      ...(kind === 'video' && visibility ? { visibility } : {}),
    },
  });
}

/**
 * Streams the file straight into Supabase Storage through the pre-signed URL.
 * The binary never passes through the API function, so uploads are not limited
 * by the serverless body cap and we get real network progress. Falls back to the
 * storage client's signed-URL upload when the raw URL is not exposed.
 */
export async function uploadSigned(
  sign: SignedUpload,
  file: Blob,
  contentType: string,
  onProgress?: (pct: number) => void,
): Promise<void> {
  if (sign.url) {
    return putWithProgress(sign.url, file, contentType, onProgress);
  }
  onProgress?.(20);
  const { error } = await supabase.storage.from('media').uploadToSignedUrl(sign.path, sign.token, file);
  if (error) throw new Error(error.message);
  onProgress?.(100);
}

export function putWithProgress(url: string, file: Blob, contentType: string, onProgress?: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.setRequestHeader('Content-Type', contentType || 'application/octet-stream');
    xhr.setRequestHeader('Cache-Control', 'max-age=3600');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`upload_failed_${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('upload_network_error'));
    xhr.onabort = () => reject(new Error('upload_aborted'));
    xhr.send(file);
  });
}
