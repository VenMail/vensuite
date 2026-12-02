const MIME_TYPES = {
  'application/x-compressed': 'zip', 'application/x-zip-compressed': 'zip', 'application/zip': 'zip',
  'application/x-rar-compressed': 'rar', 'application/vnd.rar': 'rar',
  'application/x-7z-compressed': '7z', 'application/gzip': 'gz',
  'application/pdf': 'pdf', 'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt', 'text/csv': 'csv',
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp',
  'video/mp4': 'mp4', 'audio/mpeg': 'mp3',
};

/** A short, display-only file type; never use this inference for authorization. */
export function displayFileType(file) {
  if (file?.is_folder) return 'folder';
  const raw = String(file?.file_type || '').trim().toLowerCase().split(';')[0];
  if (/^[a-z0-9]{1,10}$/.test(raw)) return raw;
  for (const name of [file?.file_name, file?.title]) {
    const match = String(name || '').match(/\.([a-z0-9]{1,10})$/i);
    if (match) return match[1].toLowerCase();
  }
  return MIME_TYPES[raw] || MIME_TYPES[String(file?.mime_type || '').toLowerCase().split(';')[0]] || '';
}
