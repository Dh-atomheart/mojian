export const isTauri = typeof window !== 'undefined' && !!window.__TAURI__;

export function sanitizeName(name, fallback = '诗笺') {
  const cleaned = String(name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const i = result.indexOf(',');
      resolve(i >= 0 ? result.slice(i + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('读取图片数据失败'));
    reader.readAsDataURL(blob);
  });
}

function browserDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}

export async function saveImageBlob(blob, suggested, format) {
  if (isTauri) {
    const dataB64 = await blobToBase64(blob);
    return window.__TAURI__.core.invoke('save_image', { dataB64, suggested, format });
  }
  browserDownload(blob, suggested);
  return 'download';
}

export async function pickFolder() {
  if (isTauri) {
    return window.__TAURI__.core.invoke('pick_folder');
  }
  return '__browser__';
}

export async function saveToFolder(folder, name, blob) {
  if (isTauri) {
    const dataB64 = await blobToBase64(blob);
    return window.__TAURI__.core.invoke('save_to_folder', { folder, name, dataB64 });
  }
  browserDownload(blob, name);
  return name;
}

export async function revealFile(path) {
  if (!isTauri || !path || path === 'download') return false;
  try {
    await window.__TAURI__.core.invoke('reveal_in_explorer', { path });
    return true;
  } catch {
    return false;
  }
}
