import { defineStore } from "pinia";
import { toRaw } from "vue";
import axios from "axios";
import { useAuthStore } from "./auth";
import type { DocumentFormat, LoadDocumentOptions, LoadDocumentResult, FileData } from "@/types";
import { v4 as uuidv4 } from "uuid";
import { DEFAULT_BLANK_DOCUMENT_TEMPLATE } from "@/assets/doc-data";
import { DEFAULT_WORKBOOK_DATA } from "@/assets/default-workbook-data";
import { convertFileForEditor } from "@/utils/fileConverter";

const API_BASE_URI = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
const FILES_ENDPOINT = `${API_BASE_URI}/app-files`;
const FOLDERS_ENDPOINT = `${API_BASE_URI}/app-files/folders`;
const UPLOAD_BASE = `${API_BASE_URI}/app-files/upload`;
const UPLOAD_INIT = `${UPLOAD_BASE}/initiate`;
const UPLOAD_CHUNK = `${UPLOAD_BASE}/chunk`;
const UPLOAD_COMPLETE = `${UPLOAD_BASE}/complete`;

// Extract base URL for constructing full URLs from relative paths
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const SHARE_BASE_URL = import.meta.env.VITE_SHARE_BASE_URL || "https://venia.cloud";

const BASE_URL = API_BASE_URL.replace('/api/v1', '');

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const SYNC_INTERVAL = 30 * 1000; // 30 seconds
const MAX_RETRIES = 3;

// Keep writes to the same file ordered, including background retries. A stale
// queued copy must never reach the server after a newer foreground save.
const documentSaveTails = new Map<string, Promise<unknown>>();
function serializeDocumentSave<T>(id: string, task: () => Promise<T>): Promise<T> {
  const previous = documentSaveTails.get(id) ?? Promise.resolve();
  const result = previous.catch(() => undefined).then(task);
  documentSaveTails.set(id, result);
  void result.finally(() => {
    if (documentSaveTails.get(id) === result) documentSaveTails.delete(id);
  }).catch(() => undefined);
  return result;
}

export const useFileStore = defineStore("files", {
  state: () => ({
    allFiles: [] as FileData[],
    recentFiles: [] as FileData[],
    cachedDocuments: new Map<string, { data: FileData; timestamp: number }>(),
    pendingChanges: new Map<string, { data: FileData; attempts: number }>(),
    syncStatus: new Map<string, 'pending' | 'syncing' | 'failed' | 'synced'>(),
    isOnline: navigator.onLine,
    isSyncing: false,
    lastError: null as string | null,
    trashItems: [] as FileData[],
    isLoadingTrash: false,
    trashError: null as string | null,
  }),

  actions: {
    /** Normalize/derive file_type safely from API data */
    normalizeFileType(file_type?: any, file_name?: string | null): string | undefined {
      const raw = typeof file_type === 'string' ? file_type : (file_type?.toString?.() ?? '')
      let ft = (raw || '').trim().toLowerCase()
      if (!ft || ft === '0' || ft === 'null' || ft === 'undefined') {
        const ext = (file_name || '').split('.').pop()?.toLowerCase() || ''
        if (ext) {
          // Map common aliases
          if (['doc', 'docx'].includes(ext)) return 'docx'
          if (['xls', 'xlsx'].includes(ext)) return 'xlsx'
          if (['ppt', 'pptx'].includes(ext)) return 'pptx'
          return ext
        }
        return undefined
      }
      // Map numeric codes if any future variants appear
      if (ft === '1') return 'docx'
      if (ft === '2') return 'xlsx'
      if (ft === '3') return 'pptx'
      if (ft === '165') return 'story'
      if (ft === 'story') return 'story'
      return ft
    },

    /** Normalize boolean-like payloads coming from API/local cache */
    normalizeBooleanFlag(value: unknown, defaultValue = false): boolean {
      if (typeof value === 'boolean') return value
      if (typeof value === 'number') return value !== 0
      if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase()
        if (!normalized.length) return defaultValue
        if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
        if (['0', 'false', 'no', 'off'].includes(normalized)) return false
        return defaultValue
      }
      return defaultValue
    },

    async ensureDocument(options: LoadDocumentOptions = {}): Promise<LoadDocumentResult<FileData>> {
      const {
        id,
        fileType,
        title,
        template,
        initialContent,
        createIfMissing = true,
      } = options;

      const effectiveType = fileType ?? template?.format ?? "docx";
      let document: FileData | null = null;
      let created = false;
      let markClean = false;

      if (id) {
        document = await this.loadDocument(id, effectiveType as string);
        if (document) {
          return {
            document,
            created: false,
            format: template?.format ?? this.inferDocumentFormat(document.file_type),
            markClean: true,
          };
        }
      }

      if (!createIfMissing) {
        return {
          document: null,
          created: false,
          format: template?.format ?? this.inferDocumentFormat(effectiveType),
        };
      }

      const resolvedTitle = title ?? template?.title ?? "New Document";
      const newDoc = await this.createNewDocument(effectiveType as string, resolvedTitle);
      document = newDoc;
      created = true;

      const templateContent = template?.content ?? initialContent;
      if (templateContent !== undefined) {
        // JSON-in-content policy: when template is tiptap, content contains JSON string
        const updatedDoc: FileData = {
          ...newDoc,
          title: resolvedTitle,
          content: templateContent as string,
        } as FileData;
        try {
          const result = await this.saveDocument(updatedDoc);
          document = result.document;
          markClean = true;
        } catch {
          document = updatedDoc;
          markClean = false;
        }
      }

      return {
        document,
        created,
        format: template?.format ?? this.inferDocumentFormat(document?.file_type ?? effectiveType),
        markClean,
      };
    },

    /** Ensure is_folder is a boolean and file_type is normalized */
    normalizeDocumentShape(doc: any): FileData {
      const normalizedType = this.normalizeFileType(doc?.file_type, doc?.file_name)
      const isFolder = this.normalizeBooleanFlag(doc?.is_folder, false)
      const normalizedContent = this.normalizeContentPayload(doc?.content ?? doc?.contents, normalizedType)
      const publicUrlRaw = doc?.file_public_url || (doc as any)?.public_url
      const fileUrl = doc?.file_url ? this.constructFullUrl(doc.file_url) : undefined
      const publicUrl = publicUrlRaw ? this.constructFullUrl(publicUrlRaw) : undefined
      return {
        ...doc,
        id: doc.id,
        file_type: normalizedType,
        is_folder: isFolder,
        content: normalizedContent,
        file_url: fileUrl,
        file_public_url: publicUrl,
        title: this.computeTitle(doc),
      } as FileData
    },

    normalizeContentPayload(raw: unknown, fileType?: string | null): string {
      if (raw === undefined || raw === null || raw === '') {
        return this.getDefaultContent(fileType);
      }
      if (typeof raw === 'string') {
        return raw;
      }
      try {
        return JSON.stringify(raw);
      } catch {
        return this.getDefaultContent(fileType);
      }
    },
    inferDocumentFormat(fileType?: string | null): DocumentFormat {
      const normalized = (fileType || "").toString().trim().toLowerCase();
      if (["xlsx", "xls", "sheet", "spreadsheet"].includes(normalized)) return "vtable";
      if (["html", "htm", "umodoc"].includes(normalized)) return "umodoc";
      return "tiptap";
    },
    /** Derive a human title from server data safely */
    computeTitle(serverData: any): string {
      const rawTitle = serverData?.title
      if (rawTitle && typeof rawTitle === 'string' && rawTitle.trim().length) return rawTitle
      // Try to extract from content JSON (e.g., spreadsheets store name inside JSON)
      const rawContent = serverData?.content || serverData?.contents
      if (rawContent && typeof rawContent === 'string') {
        try {
          const parsed = JSON.parse(rawContent)
          if (parsed && typeof parsed === 'object' && typeof parsed.name === 'string' && parsed.name.trim().length) {
            return parsed.name
          }
        } catch { }
      }
      // Fallback to file_name without extension
      const fileName = serverData?.file_name
      if (fileName && typeof fileName === 'string') {
        const noExt = fileName.replace(/\.[^/.]+$/, '')
        if (noExt.trim().length) return noExt
      }
      return 'Untitled'
    },
    /** Construct full URL from relative path */
    constructFullUrl(filePath: string): string {
      if (!filePath) return '';

      const PROXY_ORIGIN = SHARE_BASE_URL;
      // Special case: backend sometimes returns relative API paths like /app-files/:id/download.
      // Those must be prefixed with API_BASE_URI (which includes /api/v1), not BASE_URL.
      const apiRelative = filePath.startsWith('/app-files/') || filePath.startsWith('app-files/')
      if (apiRelative) {
        const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`
        return `${API_BASE_URI}${normalized}`
      }
      const isDev = (() => {
        try {
          return (import.meta as any)?.env?.DEV === true
        } catch {
          return false
        }
      })()
      const mediaDebugEnabled = (() => {
        try {
          return localStorage.getItem('media_debug') === '1' || localStorage.getItem('MEDIA_DEBUG') === '1'
        } catch {
          return false
        }
      })()

      // If it's already a full URL, return as is
      if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
        try {
          const u = new URL(filePath)
          const isVenmailHost = /(^|\.)venmail\.io$/i.test(u.hostname)
          const isStoragePath = u.pathname.startsWith('/storage/')

          if (isStoragePath || isVenmailHost) {
            const decodedPath = decodeURI(u.pathname)
            const encodedPath = encodeURI(decodedPath)

            // In dev, prefer same-origin /storage to avoid cross-origin image loads.
            if (isDev && encodedPath.startsWith('/storage/')) {
              const rewritten = `${encodedPath}${u.search}${u.hash}`
              if (mediaDebugEnabled) {
                console.info('[media_debug] constructFullUrl rewrite (absolute->dev-proxy)', { input: filePath, rewritten })
              }
              return rewritten
            }

            const rewritten = `${PROXY_ORIGIN}${encodedPath}${u.search}${u.hash}`
            if (mediaDebugEnabled) {
              console.info('[media_debug] constructFullUrl rewrite (absolute)', { input: filePath, rewritten })
            }
            return rewritten
          }

          return filePath;
        } catch {
          return filePath;
        }
      }

      // Ensure relative storage paths are also served via proxy to avoid hotlinking/CORS issues
      const relativeIsStoragePath = filePath.startsWith('/storage/') || filePath.startsWith('storage/')
      if (relativeIsStoragePath) {
        const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`
        const decodedPath = decodeURI(normalized)
        const encodedPath = encodeURI(decodedPath)

        // In dev, prefer same-origin /storage to avoid cross-origin image loads.
        const rewritten = isDev ? `${encodedPath}` : `${PROXY_ORIGIN}${encodedPath}`
        if (mediaDebugEnabled) {
          console.info('[media_debug] constructFullUrl rewrite (relative)', { input: filePath, rewritten })
        }
        return rewritten
      }

      // If it's a relative path, prepend the base URL
      if (filePath.startsWith('/')) {
        return `${BASE_URL}${filePath}`;
      }

      // If it doesn't start with /, add it
      return `${BASE_URL}/${filePath}`;
    },

    /** Process uploaded file data from API response */
    processUploadedFile(responseData: any): FileData {
      const publicUrlRaw = responseData.file_public_url || responseData.public_url
      const file: FileData = {
        id: responseData.id,
        title: responseData.title || responseData.file_name?.replace(/\.[^/.]+$/, "") || 'Untitled',
        file_name: responseData.file_name,
        file_type: this.normalizeFileType(responseData.file_type, responseData.file_name),
        file_size: responseData.file_size,
        file_url: this.constructFullUrl(responseData.file_url),
        file_public_url: publicUrlRaw ? this.constructFullUrl(publicUrlRaw) : undefined,
        download_url: responseData.id ? `${FILES_ENDPOINT}/${responseData.id}/download` : undefined,
        folder_id: responseData.folder_id,
        is_folder: this.normalizeBooleanFlag(responseData.is_folder, false),
        is_template: responseData.is_template || false,
        employee_id: responseData.employee_id,
        content: responseData.content || responseData.contents || '',
        created_at: responseData.created_at,
        updated_at: responseData.updated_at,
        last_viewed: new Date(),
        isNew: false,
        isDirty: false,
        url: !!responseData.file_url, // Convert to boolean - true if URL exists
        thumbnail_url: responseData.thumbnail_url || undefined,
      };

      return file;
    },

    prepareTrashItem(raw: any): FileData {
      const normalized = this.normalizeDocumentShape(raw);
      normalized.title = this.computeTitle(raw);
      normalized.file_url = raw.file_url ? this.constructFullUrl(raw.file_url) : undefined;
      const publicUrlRaw = raw.file_public_url || (raw as any)?.public_url;
      normalized.file_public_url = publicUrlRaw ? this.constructFullUrl(publicUrlRaw) : undefined;
      normalized.file_size = raw.file_size;
      normalized.mime_type = raw.mime_type;
      normalized.source = raw.source;
      normalized.deleted_at = raw.deleted_at || raw.updated_at;
      normalized.created_at = raw.created_at;
      normalized.updated_at = raw.updated_at;
      normalized.url = !!raw.file_url;
      normalized.isNew = false;
      normalized.isDirty = false;
      return normalized;
    },

    /**
     * Convert an uploaded file (DOCX/XLSX) into app content usable by editors.
     * Fully client-side:
     *  - DOCX → HTML via Mammoth (mammoth.browser, exposed as window.mammoth)
     *  - XLSX → VTable workbook JSON via ExcelJS
     *
     * The source binary is downloaded from the file's /download endpoint or a direct URL,
     * then parsed and saved back via saveToAPI. No backend /app-files/convert calls.
     */
    async convertUploadedFile(options: { appFileId?: string; url?: string; target?: 'docx' | 'xlsx' }): Promise<FileData | null> {
      // Helper: load binary as ArrayBuffer from id or URL
      const loadArrayBuffer = async (): Promise<{ buf: ArrayBuffer; meta?: FileData } | null> => {
        try {
          if (options.appFileId) {
            const meta = await this.loadFromAPI(options.appFileId);
            if (!meta) return null;
            const downloadUrl = `${FILES_ENDPOINT}/${meta.id}/download`;
            const buf = await axios.get(downloadUrl, {
              responseType: 'arraybuffer',
              headers: { Authorization: `Bearer ${this.getToken()}` },
            }).then(r => r.data as ArrayBuffer);
            return { buf, meta };
          }
          if (options.url) {
            const url = options.url;
            const config: any = { responseType: 'arraybuffer' as const };
            try {
              const token = this.getToken();
              const isAbsolute = /^https?:\/\//i.test(url);
              const apiDownloadPrefix = `${FILES_ENDPOINT}/`;
              const isApiDownload = isAbsolute && url.startsWith(apiDownloadPrefix);
              const isRelativeApiDownload = !isAbsolute && url.startsWith('/app-files/');
              // Only attach Authorization when calling the protected /app-files download endpoints,
              // never for public storage URLs like file_public_url to avoid unnecessary CORS preflights.
              if (token && (isApiDownload || isRelativeApiDownload)) {
                config.headers = { Authorization: `Bearer ${token}` };
              }
            } catch { }
            const buf = await axios.get(url, config).then(r => r.data as ArrayBuffer);
            return { buf };
          }
        } catch (e) {
          console.warn('Failed to load source binary for conversion', e);
        }
        return null;
      };

      // Client-side conversion
      try {
        const loaded = await loadArrayBuffer();
        if (loaded?.buf) {
          const meta = loaded.meta || (options.appFileId ? await this.loadFromAPI(options.appFileId) : null);
          const lowerName = (meta?.file_name || '').toLowerCase();
          const target = (options.target || (lowerName.endsWith('.docx') ? 'docx' : lowerName.endsWith('.xlsx') ? 'xlsx' : undefined)) as ('docx' | 'xlsx' | undefined);

          if (target === 'docx') {
            // @ts-ignore mammoth is loaded globally in main.ts
            const result = await (window as any).mammoth?.convertToHtml({ arrayBuffer: loaded.buf });
            const html: string = result?.value || '';
            if (html && (html.length > 0)) {
              const base: FileData = meta || ({
                id: options.appFileId,
                file_type: 'docx',
                file_name: 'document.docx',
                title: 'Document',
                is_folder: false,
              } as unknown as FileData);
              const saved = await this.saveToAPI({ ...base, content: html, file_type: 'docx', is_folder: false } as FileData);
              if (saved) return saved;
            }
          } else if (target === 'xlsx') {
            try {
              const ExcelJS = await import('exceljs');
              const wb = new ExcelJS.Workbook();
              await wb.xlsx.load(loaded.buf);
              const sheetDefs = wb.worksheets.map((ws: any, idx: number) => {
                const data: any[][] = [];
                const formulas: Record<string, string> = {};
                ws.eachRow((row: any) => {
                  const rowData: any[] = [];
                  row.eachCell({ includeEmpty: true }, (cell: any) => {
                    const f = cell.formula || cell.sharedFormula;
                    if (f) {
                      formulas[cell.address] = f.startsWith('=') ? f : `=${f}`;
                      rowData.push(cell.result ?? '');
                    } else {
                      rowData.push(cell.value ?? '');
                    }
                  });
                  data.push(rowData);
                });
                return {
                  sheetKey: ws.name,
                  sheetTitle: ws.name,
                  columnCount: ws.columnCount || 26,
                  rowCount: (ws.rowCount || 0) + 100,
                  data,
                  ...(Object.keys(formulas).length ? { formulas } : {}),
                  active: idx === 0,
                };
              });
              const vtableConfig = {
                sheets: sheetDefs,
                showFormulaBar: true,
                showSheetTab: true,
                defaultRowHeight: 25,
                defaultColWidth: 100,
              };
              const name = meta?.file_name || 'workbook.xlsx';
              const docTitle = meta?.title || wb.worksheets[0]?.name || 'Sheet';
              const base: FileData = meta || ({
                id: options.appFileId,
                file_type: 'xlsx',
                file_name: name,
                title: docTitle,
                is_folder: false,
              } as unknown as FileData);
              const saved = await this.saveToAPI({ ...base, content: JSON.stringify(vtableConfig), file_type: 'xlsx', is_folder: false } as FileData);
              if (saved) return saved;
            } catch (xlsxErr) {
              console.warn('Client-side XLSX conversion (exceljs) failed:', xlsxErr);
            }
          }
        }
      } catch (clientErr) {
        console.warn('Client-side conversion failed:', clientErr);
      }
      return null;
    },

    async convertAttachmentClientSide(meta: FileData, ext: string): Promise<FileData | null> {
      if (!meta.id) {
        return null;
      }

      const normalizedExt = (ext || '').toLowerCase();
      const convertibleDocExts = ['docx', 'pdf', 'html', 'htm'];
      const convertibleSheetExts = ['xlsx', 'xls', 'csv'];

      if (!convertibleDocExts.includes(normalizedExt) && !convertibleSheetExts.includes(normalizedExt)) {
        return null;
      }

      try {
        const downloadUrl = `${FILES_ENDPOINT}/${meta.id}/download`;
        const buf = await axios.get(downloadUrl, {
          responseType: 'arraybuffer',
          headers: { Authorization: `Bearer ${this.getToken()}` },
        }).then(r => r.data as ArrayBuffer);

        let mime = 'application/octet-stream';
        if (normalizedExt === 'docx') mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        else if (normalizedExt === 'pdf') mime = 'application/pdf';
        else if (normalizedExt === 'html' || normalizedExt === 'htm') mime = 'text/html';
        else if (normalizedExt === 'xlsx') mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        else if (normalizedExt === 'xls') mime = 'application/vnd.ms-excel';
        else if (normalizedExt === 'csv') mime = 'text/csv';

        const originalName = typeof meta.file_name === 'string' && meta.file_name.trim().length
          ? meta.file_name
          : (meta.title || `attachment.${normalizedExt || 'bin'}`);
        const baseTitle = originalName.replace(/\.[^/.]+$/, '') || 'Attachment';

        const blob = new Blob([buf], { type: mime });
        const browserFile = new File([blob], originalName, { type: mime });

        const conversion = await convertFileForEditor(browserFile);
        const targetType = conversion.fileType;

        let content: string;
        if (targetType === 'docx') {
          content = typeof conversion.content === 'string'
            ? conversion.content
            : JSON.stringify(conversion.content);
        } else {
          content = typeof conversion.content === 'string'
            ? conversion.content
            : JSON.stringify(conversion.content as any);
        }

        const payload: any = {
          title: baseTitle,
          file_name: `${baseTitle}.${targetType}`,
          file_type: targetType,
          is_folder: false,
          content,
          folder_id: meta.folder_id || null,
        };

        const saved = await this.saveToAPI(payload as FileData);
        return saved;
      } catch (e) {
        console.error('Client-side attachment conversion failed', e);
        return null;
      }
    },

    /** Simple upload (legacy). Prefer uploadChunked for large files. Optionally accepts folderId */
    async uploadFile(file: File, onProgress?: (progress: number) => void, folderId?: string | null): Promise<FileData | null> {
      try {
        const formData = new FormData();
        formData.append('file', file);
        if (folderId) formData.append('folder_id', folderId);

        const response = await axios.post(`${UPLOAD_BASE}`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${this.getToken()}`
          },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total && onProgress) {
              const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              onProgress(percentCompleted);
            }
          }
        });

        if (response.status === 200 || response.status === 201) {
          const uploadedFile = this.processUploadedFile(response.data.data);
          // Add to store immediately for instant visibility
          this.addFile(uploadedFile);

          // Post-upload conversion for docx/xlsx
          const ext = (uploadedFile.file_type || (uploadedFile.file_name || '').split('.').pop() || '').toLowerCase();
          if (['docx', 'xlsx'].includes(ext) && uploadedFile.id) {
            try {
              const converted = await this.convertUploadedFile({ appFileId: uploadedFile.id, target: ext as any });
              if (converted) return converted;
            } catch { }
          }
          return uploadedFile;
        }

        return null;
      } catch (error) {
        console.error('Error uploading file:', error);
        this.lastError = 'Failed to upload file';
        throw error;
      }
    },

    /** Chunked upload flow compatible with backend endpoints. Pass folderId and privacy if needed. */
    async uploadChunked(file: File, opts?: { folderId?: string | null; privacy_type?: number; onProgress?: (p: number) => void }): Promise<FileData | null> {
      const filename = file.name;
      const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE) || 1;
      try {
        // 1) initiate
        const initRes = await axios.post(UPLOAD_INIT, {
          filename,
          total_size: file.size,
          total_chunks: totalChunks,
          folder_id: opts?.folderId || null,
          privacy_type: opts?.privacy_type || undefined,
        }, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });
        const upload_id = initRes.data?.data?.upload_id;
        if (!upload_id) throw new Error('Failed to initiate upload');

        // 2) upload chunks
        for (let i = 0; i < totalChunks; i++) {
          const start = i * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, file.size);
          const blob = file.slice(start, end);
          const fd = new FormData();
          fd.append('upload_id', upload_id);
          fd.append('index', String(i));
          fd.append('chunk', new File([blob], `${filename}.part`));
          await axios.post(UPLOAD_CHUNK, fd, {
            headers: {
              'Content-Type': 'multipart/form-data',
              Authorization: `Bearer ${this.getToken()}`
            }
          });
          const progress = Math.round(((i + 1) / totalChunks) * 100);
          opts?.onProgress?.(progress);
        }

        // 3) complete
        const completeRes = await axios.post(UPLOAD_COMPLETE, { upload_id }, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });
        const saved = this.processUploadedFile(completeRes.data.data);
        this.addFile(saved);
        // Post-upload conversion for docx/xlsx
        const ext = (saved.file_type || (saved.file_name || '').split('.').pop() || '').toLowerCase();
        if (['docx', 'xlsx'].includes(ext) && saved.id) {
          try {
            const converted = await this.convertUploadedFile({ appFileId: saved.id, target: ext as any });
            if (converted) return converted;
          } catch { }
        }
        return saved;
      } catch (e) {
        console.error('Chunked upload failed', e);
        this.lastError = 'Failed to upload file';
        throw e;
      }
    },


    /** Add a file to the store */
    addFile(file: FileData) {
      // Check if file already exists
      const existingIndex = this.allFiles.findIndex(f => f.id === file.id);

      if (existingIndex !== -1) {
        // Update existing file
        this.allFiles[existingIndex] = file;
      } else {
        // Add new file
        this.allFiles.unshift(file); // Add to beginning for newest first
      }

      // Update recent files if it's a media file
      if (this.isMediaFile(file)) {
        this.updateRecentFiles(file);
      }

      // Cache the file
      this.cacheDocument(file);
    },

    async fetchTrashItems(force = false): Promise<FileData[]> {
      if (!force && this.trashItems.length && !this.trashError) {
        return this.trashItems;
      }
      try {
        this.isLoadingTrash = true;
        this.trashError = null;
        const response = await axios.get(`${FILES_ENDPOINT}/trash`, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });
        const items = (response.data?.data || []).map((item: any) => this.prepareTrashItem(item));
        this.trashItems = items;
        return items;
      } catch (error: any) {
        const message = error?.response?.data?.message || error?.message || 'Failed to load trash items';
        this.trashError = message;
        throw new Error(message);
      } finally {
        this.isLoadingTrash = false;
      }
    },

    async restoreFromTrash(id: string): Promise<FileData | null> {
      try {
        const response = await axios.patch(`${FILES_ENDPOINT}/${id}/restore`, {}, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });
        const data = response.data?.data;
        this.trashItems = this.trashItems.filter(item => item.id !== id);
        if (data?.id) {
          const restored = this.prepareTrashItem(data);
          restored.content = data.content || data.contents || this.getDefaultContent(restored.file_type);
          this.cacheDocument(restored);
          this.updateFiles(restored);
          return restored;
        }
        return null;
      } catch (error) {
        throw error;
      }
    },

    async deleteFromTrash(id: string): Promise<boolean> {
      try {
        await axios.delete(`${FILES_ENDPOINT}/${id}`, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });
        this.trashItems = this.trashItems.filter(item => item.id !== id);
        this.cachedDocuments.delete(id);
        this.pendingChanges.delete(id);
        this.syncStatus.delete(id);
        this.allFiles = this.allFiles.filter(f => f.id !== id);
        this.recentFiles = this.recentFiles.filter(f => f.id !== id);
        return true;
      } catch (error) {
        throw error;
      }
    },

    async restoreMany(ids: string[], destinationFolderId?: string | null): Promise<{ restored: FileData[]; failed: { id: string; message: string }[] }> {
      try {
        const payload: any = { ids };
        if (destinationFolderId) {
          payload.destination_folder_id = destinationFolderId;
        }

        const response = await axios.patch(`${FILES_ENDPOINT}/restore/bulk`, payload, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });

        const data = response.data?.data;
        const succeeded = (data?.succeeded || []).map((item: any) => this.prepareTrashItem(item));
        const failed = (data?.failed || []).map((f: any) => ({ id: f.id, message: f.message }));

        // Update local state
        succeeded.forEach((file: FileData) => {
          this.trashItems = this.trashItems.filter(item => item.id !== file.id);
          this.cacheDocument(file);
          this.updateFiles(file);
        });

        return { restored: succeeded, failed };
      } catch (error: any) {
        const message = error?.response?.data?.message || 'Bulk restore failed';
        throw new Error(message);
      }
    },

    async deleteMany(ids: string[]): Promise<{ deleted: string[]; failed: { id: string; error: any }[] }> {
      const results = await Promise.allSettled(ids.map(id => this.deleteFromTrash(id)));
      const deleted: string[] = [];
      const failed: { id: string; error: any }[] = [];
      results.forEach((result, index) => {
        const id = ids[index];
        if (result.status === 'fulfilled' && result.value) {
          deleted.push(id);
        } else {
          failed.push({ id, error: result.status === 'rejected' ? result.reason : 'Delete failed' });
        }
      });
      return { deleted, failed };
    },

    async emptyTrash(): Promise<{ deleted: string[]; failed: { id: string; error: any }[] }> {
      const ids = this.trashItems.map(item => item.id).filter((id): id is string => !!id);
      if (!ids.length) {
        return { deleted: [], failed: [] };
      }
      return this.deleteMany(ids);
    },

    /** Check if a file is a media file */
    isMediaFile(file: FileData): boolean {
      // First check file_type
      if (file.file_type) {
        const mediaTypes = [
          // Images
          'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
          // Videos
          'mp4', 'webm', 'ogg', 'avi', 'mov', 'wmv', 'flv', 'mkv',
          // Audio
          'mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a', 'wma'
        ];

        if (mediaTypes.includes(file.file_type.toLowerCase())) {
          return true;
        }
      }

      // Fallback: check file extension from file_name
      if (file.file_name) {
        const extension = file.file_name.split('.').pop()?.toLowerCase();
        if (extension) {
          const mediaTypes = [
            // Images
            'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
            // Videos
            'mp4', 'webm', 'ogg', 'avi', 'mov', 'wmv', 'flv', 'mkv',
            // Audio
            'mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a', 'wma'
          ];
          return mediaTypes.includes(extension);
        }
      }

      return false;
    },

    /** Update recent files list */
    updateRecentFiles(file: FileData) {
      // Remove if already in recent files
      this.recentFiles = this.recentFiles.filter(f => f.id !== file.id);

      // Add to beginning
      this.recentFiles.unshift(file);

      // Keep only last 10
      if (this.recentFiles.length > 10) {
        this.recentFiles = this.recentFiles.slice(0, 10);
      }
    },

    /** Get authentication token from auth store or localStorage */
    getToken() {
      const authStore = useAuthStore();
      return authStore.getToken() || localStorage.getItem("venAuthToken");
    },

    /** Get version history for a file */
    async listVersions(fileId: string): Promise<{
      app_file_id: string;
      app_file_title: string;
      current_version: {
        file_size: number;
        updated_at: string;
        updated_at_human: string;
      };
      versions: Array<{
        id: string;
        version_number: number;
        file_size: number;
        file_name: string;
        mime_type: string;
        change_note: string;
        created_at: string;
        created_at_human: string;
        employee_id: string;
      }>;
      total_versions: number;
    } | null> {
      if (!fileId) return null;

      try {
        const response = await axios.get(`${FILES_ENDPOINT}/${fileId}/versions`, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });

        if (response.status === 200) {
          return response.data.data;
        }

        return null;
      } catch (error) {
        console.error('Error fetching version history:', error);
        return null;
      }
    },

    /** Get a specific version of a file */
    async getVersion(fileId: string, versionNumber: number): Promise<{
      id: string;
      app_file_id: string;
      version_number: number;
      file_size: number;
      file_name: string;
      file_url: string;
      mime_type: string;
      change_note: string;
      created_at: string;
      created_at_human: string;
      employee_id: string;
      content: string;
    } | null> {
      if (!fileId || !versionNumber) return null;

      try {
        const response = await axios.get(`${FILES_ENDPOINT}/${fileId}/versions/${versionNumber}`, {
          headers: { Authorization: `Bearer ${this.getToken()}` }
        });

        if (response.status === 200) {
          return response.data.data;
        }

        return null;
      } catch (error) {
        console.error('Error fetching version:', error);
        return null;
      }
    },

    /** Clear all files state and offline caches (used during logout) */
    clearAll() {
      try {
        // Tear down sync listeners and interval
        try { (this as any)._syncCleanup?.(); } catch { }

        this.allFiles = [] as FileData[];
        this.recentFiles = [] as FileData[];
        this.cachedDocuments.clear();
        this.pendingChanges.clear();
        this.syncStatus.clear();
        this.isSyncing = false;
        this.lastError = null;
        // Remove offline caches and recent list
        const keys = Object.keys(localStorage);
        for (const k of keys) {
          if (k.startsWith('document_') || k.startsWith('sheet_') || k.startsWith('file_') || k.startsWith('story_') || k === 'VENX_RECENT') {
            try { localStorage.removeItem(k); } catch { }
          }
        }
      } catch (e) {
        console.warn('files.clearAll failed:', e);
      }
    },

    /** Create a new document - tries online first, falls back to local */
    async createNewDocument(fileType: string = "docx", title: string = "Untitled", content?: string): Promise<FileData> {
      // Use proper default content based on file type
      const defaultContent = content
        ?? (fileType === "docx" ? DEFAULT_BLANK_DOCUMENT_TEMPLATE
          : fileType === "xlsx" ? JSON.stringify(DEFAULT_WORKBOOK_DATA)
            : "");
      const auth = useAuthStore();

      const newDoc = {
        title,
        file_name: `${title}.${fileType}`,
        file_type: fileType,
        is_folder: false, // Explicitly ensure it's not a folder
        content: defaultContent,
        last_viewed: new Date(),
        employee_id: auth?.employeeId || undefined,
        privacy_type: 7,
      };

      // Try to create online first
      if (this.isOnline) {
        try {
          const response = await axios.post(FILES_ENDPOINT, newDoc, {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${this.getToken()}`,
            },
          });

          if (response.status === 200 || response.status === 201) {
            const serverDoc = response.data.data;
            const createdDoc: FileData = {
              ...serverDoc,
              id: serverDoc.id, // Use server ID directly
              file_type: fileType, // Explicitly ensure file_type is preserved
              is_folder: false, // Explicitly ensure it's not marked as folder
              content: serverDoc.content || serverDoc.contents || defaultContent,
              isNew: false,
              isDirty: false,
            };

            this.cacheDocument(createdDoc);
            this.updateFiles(createdDoc);
            return createdDoc;
          }
        } catch (error) {
          console.error("Failed to create document online:", error);
        }
      }

      // Fallback to local creation
      const localDoc: FileData = {
        ...newDoc,
        id: uuidv4(),
        isNew: true,
        isDirty: true,
        url: false,
        thumbnail_url: undefined,
        privacy_type: 7,
      };

      this.saveToLocalCache(localDoc);
      this.updateFiles(localDoc);
      return localDoc;
    },

    /** Check if a document ID is a local UUID */
    isLocalDocument(id: string): boolean {
      // UUIDs have a specific format, server IDs typically don't
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      return uuidRegex.test(id);
    },

    /** Check if a document ID is valid (either UUID or proper server ID) */
    isValidDocumentId(id: string): boolean {
      if (!id || typeof id !== 'string' || id.trim() === '') {
        return false;
      }

      // Reject placeholder IDs
      if (id === 'new') {
        return false;
      }

      // Check if it's a valid UUID
      if (this.isLocalDocument(id)) {
        return true;
      }

      // Server IDs can be numeric, alphanumeric, or dash-separated numeric segments
      // e.g. "30-260503-1327-836523-351"
      const validServerIdRegex = /^[a-zA-Z0-9_-]+$/;
      return validServerIdRegex.test(id);
    },

    /** Delete a local document from storage */
    deleteLocalDocument(id: string) {
      // Remove from localStorage
      const prefixes = ["document", "sheet", "file", "story"];
      prefixes.forEach(prefix => {
        const key = `${prefix}_${id}`;
        localStorage.removeItem(key);
      });

      // Remove from cache
      this.cachedDocuments.delete(id);

      // Remove from pending changes and sync status
      this.pendingChanges.delete(id);
      this.syncStatus.delete(id);

      // Remove from state arrays
      this.allFiles = this.allFiles.filter(f => f.id !== id);
      this.recentFiles = this.recentFiles.filter(f => f.id !== id);
    },

    /** Save a document - local-first with robust sync */
    async saveDocument(document: FileData): Promise<{
      document: FileData;
      syncStatus?: 'synced' | 'queued';
      shouldRedirect?: boolean;
      redirectId?: string;
    }> {
      // Clone to avoid mutating the caller's object
      const doc: FileData = { ...document, last_viewed: new Date() };

      // For new documents (no ID), don't save locally until we have a server ID
      if (!doc.id) {
        // Skip local save for new documents, go directly to API
        if (this.isOnline) {
          const saveResult = await this.saveToAPI(doc);
          if (saveResult) {
            // Save the server result locally
            this.saveToLocalCache(saveResult);
            this.updateFiles(saveResult);
            return { document: saveResult, syncStatus: 'synced' };
          } else {
            throw new Error("Failed to save new document to server");
          }
        } else {
          throw new Error("Cannot create new document while offline");
        }
      }

      // Save locally first for existing documents
      this.saveToLocalCache(doc);
      this.updateFiles(doc);

      // Then attempt online sync if connected
      if (this.isOnline) {
        const isLocalDoc = this.isLocalDocument(doc.id);
        // Publish the newest pending revision before starting the write, so a
        // concurrent retry cannot later submit an older copy.
        this.queueForSync(doc);
        const pendingRevision = this.pendingChanges.get(doc.id);
        const saveResult = await this.saveToAPI(doc);

        if (saveResult) {
          if (this.pendingChanges.get(doc.id) === pendingRevision) {
            this.pendingChanges.delete(doc.id);
            this.syncStatus.set(doc.id, 'synced');
          }
          // Save was successful online
          if (isLocalDoc) {
            // This was a local document that now has a server ID
            // Delete the local version and return redirect info
            this.deleteLocalDocument(doc.id!);

            return {
              document: saveResult,
              syncStatus: 'synced',
              shouldRedirect: true,
              redirectId: saveResult.id
            };
          } else {
            // A newer local revision may have arrived while the request ran.
            const pending = this.pendingChanges.get(doc.id);
            if (!pending || toRaw(pending.data) === toRaw(doc)) {
              this.cacheDocument(saveResult);
              this.updateFiles(saveResult);
            }
            return { document: saveResult, syncStatus: 'synced' };
          }
        } else {
          // Online save failed - mark as dirty for later sync
          doc.isDirty = true;
          // A newer save may already have replaced this pending revision.
          if (this.pendingChanges.get(doc.id) === pendingRevision) this.queueForSync(doc);
          return { document: doc, syncStatus: 'queued' };
        }
      } else {
        // Offline - mark as dirty for later sync
        doc.isDirty = true;
        this.queueForSync(doc);
        return { document: doc, syncStatus: 'queued' };
      }
    },

    /** Get storage prefix based on file type */
    getPrefix(fileType: string): string {
      switch (fileType.toLowerCase()) {
        case "docx": return "document";
        case "xlsx": return "sheet";
        case "story": return "story";
        default: return "file";
      }
    },

    /** Get default content based on file type */
    getDefaultContent(fileType?: string | null): string {
      return fileType === "docx" ? DEFAULT_BLANK_DOCUMENT_TEMPLATE : "";
    },

    /** Save document to the API */
    async saveToAPI(document: FileData): Promise<FileData | null> {
      if (!document.id) return this.performSaveToAPI(document);
      return serializeDocumentSave(document.id, () => this.performSaveToAPI(document));
    },

    async performSaveToAPI(document: FileData): Promise<FileData | null> {
      try {
        const payload = { ...document } as any;
        // Ensure ownership set if available
        try {
          const auth = useAuthStore();
          if (!payload.employee_id && auth?.employeeId) {
            payload.employee_id = auth.employeeId;
          }
        } catch { }

        // Clean up local-only fields systematically
        const localOnlyFields: (keyof FileData)[] = ['isNew', 'isDirty'];
        localOnlyFields.forEach(field => delete payload[field]);

        // Use proper HTTP methods: PUT for updates, POST for creates
        const isUpdate = document.id && !this.isLocalDocument(document.id);
        const url = isUpdate ? `${FILES_ENDPOINT}/${document.id}` : FILES_ENDPOINT;
        const method = isUpdate ? 'put' : 'post';

        const _token = this.getToken();
        const _headers: Record<string, string> = { "Content-Type": "application/json" };
        if (_token) _headers.Authorization = `Bearer ${_token}`;
        const response = await axios({
          method,
          url,
          data: payload,
          headers: _headers,
        });

        if (response.status === 200 || response.status === 201) {
          const serverData = response.data.data;
          const savedDoc: FileData = this.normalizeDocumentShape({
            ...serverData,
            file_type: document.file_type || serverData.file_type,
            is_folder: this.normalizeBooleanFlag(document.is_folder ?? serverData.is_folder, false),
          });

          const responseIncludesContent = Object.prototype.hasOwnProperty.call(serverData ?? {}, 'content')
            || Object.prototype.hasOwnProperty.call(serverData ?? {}, 'contents');

          if (!responseIncludesContent && document.content !== undefined) {
            savedDoc.content = this.normalizeContentPayload(document.content, savedDoc.file_type);
          }

          savedDoc.isNew = false;
          savedDoc.isDirty = false;

          // Do not replace a newer local revision with an older response.
          const pending = document.id ? this.pendingChanges.get(document.id) : undefined;
          if (!pending || toRaw(pending.data) === toRaw(document)) {
            this.saveToLocalCache(savedDoc);
            this.updateFiles(savedDoc);
          }
          return savedDoc;
        }
        return null;
      } catch (error) {
        console.error("Error saving to API:", error);
        this.lastError = "Failed to save to API";
        return null;
      }
    },

    /** Load a document by ID */
    async loadDocument(id: string, fileType = "docx"): Promise<FileData | null> {
      // Try loading from cache first
      const cached = this.cachedDocuments.get(id)?.data;
      if (cached && Date.now() - this.cachedDocuments.get(id)!.timestamp < CACHE_DURATION) {
        return cached;
      }

      // Try loading from API if online
      if (this.isOnline) {
        try {
          const apiDoc = await this.loadFromAPI(id);
          if (apiDoc) {
            this.cacheDocument(apiDoc);
            this.updateFiles(apiDoc);
            return apiDoc;
          }
        } catch (apiError) {
          // If it's an auth error, rethrow to let interceptors handle it
          if (axios.isAxiosError(apiError) && apiError.response && [401, 403].includes(apiError.response.status)) {
            throw apiError;
          }
          // For other errors (404, network), fall through to local storage
          console.warn('loadFromAPI failed, falling back to local storage:', apiError);
        }
      }

      // Try loading from local storage
      const local = this.loadFromLocalStorage(id, fileType);
      if (local) {
        this.cacheDocument(local);
        this.updateFiles(local);
        return local;
      }

      return null;
    },

    /** Load from API */
    async loadFromAPI(id: string): Promise<FileData | null> {
      try {
        const token = this.getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        // For guests (no token), allow backend to evaluate link/member access using email query param
        let url = `${FILES_ENDPOINT}/${id}`
        if (!token) {
          try {
            const params = new URLSearchParams(window.location.search)
            const email = params.get('email')
            if (email) {
              url += `?email=${encodeURIComponent(email)}`
            }
          } catch {}
        }
        const response = await axios.get(url, {
          headers,
        });
        const data = response.data.data;
        const doc = this.normalizeDocumentShape(data);
        doc.file_url = data.file_url ? this.constructFullUrl(data.file_url) : doc.file_url;
        const publicUrlRaw = data.file_public_url || (data as any)?.public_url;
        doc.file_public_url = publicUrlRaw ? this.constructFullUrl(publicUrlRaw) : doc.file_public_url;
        doc.isNew = false;
        doc.isDirty = false;
        // Attach large-file hints for front-end handling without breaking types
        (doc as any).is_large = !!data.is_large;
        doc.download_url = data?.id ? `${FILES_ENDPOINT}/${data.id}/download` : undefined;

        return doc;
      } catch (error) {
        console.error("Error loading from API:", error);
        if (axios.isAxiosError(error) && error.response && [401, 403, 404].includes(error.response.status)) {
          throw error;
        }
        return null;
      }
    },

    /** Queue document for sync */
    queueForSync(document: FileData) {
      this.pendingChanges.set(document.id!, { data: document, attempts: 0 });
      this.syncStatus.set(document.id!, 'pending');
    },

    /** Sync pending changes with enhanced status tracking */
    async syncPendingChanges() {
      if (!this.isOnline || this.isSyncing || !this.pendingChanges.size) return;

      this.isSyncing = true;

      const failedIds: string[] = [];

      for (const [id, revision] of this.pendingChanges.entries()) {
        const { data, attempts } = revision;
        if (attempts >= MAX_RETRIES) {
          this.pendingChanges.delete(id);
          this.syncStatus.set(id, 'failed');
          continue;
        }

        this.syncStatus.set(id, 'syncing');

        const saved = await this.saveToAPI(data);
        if (saved) {
          // A foreground save may have replaced the revision while this was in flight.
          if (this.pendingChanges.get(id) !== revision) continue;
          this.pendingChanges.delete(id);
          this.syncStatus.set(id, 'synced');

          // If this was a local document that got saved online, clean up local version
          if (this.isLocalDocument(id)) {
            this.deleteLocalDocument(id);
            // Remove from sync status since the document ID has changed
            this.syncStatus.delete(id);
          }
        } else {
          if (this.pendingChanges.get(id) !== revision) continue;
          this.pendingChanges.set(id, { data, attempts: attempts + 1 });
          this.syncStatus.set(id, 'pending');
          failedIds.push(id);
        }
      }

      // Apply exponential backoff only to failed items, after processing all items
      // so one failure doesn't block the rest of the queue.
      if (failedIds.length > 0) {
        const maxAttempts = Math.max(...failedIds.map(id => this.pendingChanges.get(id)?.attempts ?? 0));
        if (maxAttempts > 0) {
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, Math.min(maxAttempts, 5))));
        }
      }

      this.isSyncing = false;
    },

    /** Save to local cache */
    saveToLocalCache(document: FileData) {
      const key = `${this.getPrefix(document.file_type || "docx")}_${document.id}`;
      try {
        localStorage.setItem(key, JSON.stringify(document));
      } catch (error) {
        console.warn(`Failed to cache document ${key} in localStorage (likely quota exceeded):`, error);
      }
      this.cacheDocument(document);
    },

    /** Load from local storage */
    loadFromLocalStorage(id: string, fileType?: string): FileData | null {
      const key = `${this.getPrefix(fileType || "docx")}_${id}`;
      const item = localStorage.getItem(key);
      if (!item) return null;
      try {
        return JSON.parse(item);
      } catch (error) {
        console.error(`Error parsing localStorage document ${key}:`, error);
        localStorage.removeItem(key);
        return null;
      }
    },

    /** Cache document in memory */
    cacheDocument(document: FileData) {
      if (document.id) {
        this.cachedDocuments.set(document.id, { data: document, timestamp: Date.now() });
      }
    },

    /** Update allFiles and recentFiles */
    updateFiles(document: FileData) {
      const index = this.allFiles.findIndex(f => f.id === document.id);
      if (index !== -1) this.allFiles[index] = document;
      else this.allFiles.push(document);

      const recentIndex = this.recentFiles.findIndex(f => f.id === document.id);
      if (recentIndex !== -1) this.recentFiles.splice(recentIndex, 1);
      this.recentFiles.unshift(document);
      if (this.recentFiles.length > 10) this.recentFiles.pop();
      try { localStorage.setItem("VENX_RECENT", JSON.stringify(this.recentFiles.map(f => f.id))); } catch { }
    },

    async moveFile(fileId: string, newFolderId: string) {
      try {
        if (!fileId) throw new Error('Invalid file id');
        // Call backend move endpoint
        await axios.patch(`${FILES_ENDPOINT}/${fileId}/move`, {
          destination_folder_id: newFolderId || null,
        }, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });

        // Update local state
        const idx = this.allFiles.findIndex(f => f.id === fileId);
        if (idx !== -1) {
          this.allFiles[idx] = { ...this.allFiles[idx], folder_id: newFolderId } as FileData;
        }
        const cached = this.cachedDocuments.get(fileId)?.data;
        if (cached) {
          cached.folder_id = newFolderId as any;
          this.cacheDocument(cached);
        }
        return true;
      } catch (error) {
        console.error('Error moving file:', error);
        this.lastError = 'Failed to move item';
        return false;
      }
    },

    async renameItem(fileId: string, name: string): Promise<FileData | null> {
      try {
        const res = await axios.patch(`${FILES_ENDPOINT}/${fileId}/rename`, { name }, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });
        const data = res.data?.data;
        if (!data) return null;
        const updated = this.normalizeDocumentShape({ ...data });
        updated.title = this.computeTitle(data);
        // Update state
        this.updateFiles(updated);
        this.cacheDocument(updated);
        return updated;
      } catch (e) {
        console.error('Error renaming item:', e);
        this.lastError = 'Failed to rename item';
        return null;
      }
    },

    /** Load all offline documents from localStorage */
    loadOfflineDocuments(): FileData[] {
      const offlineDocs: FileData[] = [];
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("document_") || key.startsWith("sheet_") || key.startsWith("file_") || key.startsWith("story_")) {
          try {
            const item = JSON.parse(localStorage.getItem(key) || "{}");
            if (item && item.id) {
              // Validate document ID - skip and clean up corrupted documents
              if (!this.isValidDocumentId(item.id)) {
                console.warn(`Found corrupted document in localStorage (${key}) with invalid ID: ${item.id}, removing...`);
                localStorage.removeItem(key);
                continue;
              }

              // Ensure file_type is properly set based on storage key prefix if missing
              if (!item.file_type) {
                if (key.startsWith("document_")) {
                  item.file_type = "docx";
                } else if (key.startsWith("sheet_")) {
                  item.file_type = "xlsx";
                } else if (key.startsWith("story_")) {
                  item.file_type = "story";
                }
              }

              // Ensure is_folder is properly set if missing
              item.is_folder = this.normalizeBooleanFlag(item.is_folder, false);

              offlineDocs.push(item);
            }
          } catch (error) {
            console.error(`Error parsing offline document ${key}:`, error);
            // Remove corrupted localStorage entry
            localStorage.removeItem(key);
          }
        }
      }
      return offlineDocs;
    },

    /** Load documents from API, optionally scoped to folder */
    async loadDocuments(doNotMutateStore: boolean = false, folderId?: string | null): Promise<FileData[]> {
      try {
        const params: Record<string, string> = {};
        if (folderId) {
          params.folder_id = folderId;
        }
        const response = await axios.get(FILES_ENDPOINT, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
          params,
        });
        const docs = response.data.data as FileData[];
        const processedDocs = docs.map((doc) => {
          const normalized = this.normalizeDocumentShape(doc)
          normalized.file_url = doc.file_url ? this.constructFullUrl(doc.file_url) : undefined
          normalized.file_public_url = doc.file_public_url ? this.constructFullUrl(doc.file_public_url) : undefined
          normalized.isNew = false
          normalized.isDirty = false
          return normalized
        });

        // Optionally update store with processed documents
        if (!doNotMutateStore) {
          this.allFiles = processedDocs;
        }
        // After fetching server files, reconcile any offline-local files not present on server
        try {
          const serverIds = processedDocs.map(d => d.id!).filter((id): id is string => typeof id === 'string' && id.length > 0);
          await this.reconcileOfflineDocuments(serverIds);
        } catch { }
        return processedDocs;
      } catch (error: any) {
        console.error("Error loading documents:", error);

        // If authentication failed, do not silently fall back to offline mode.
        // Let the global axios auth interceptor trigger a logout + re-login flow instead.
        const status = error?.response?.status ?? error?.status;
        if (status === 401 || status === 403) {
          this.lastError = "Authentication required";
          throw error;
        }

        this.lastError = "Failed to load documents";

        // Load offline documents if online fetch fails
        const offlineDocs = this.loadOfflineDocuments();
        this.allFiles = offlineDocs;
        return offlineDocs;
      }
    },

    /** Navigate into a folder - simplified to just load documents */
    async openFolder(folderId: string | null) {
      await this.loadDocuments(false, folderId);
    },

    /** Reconcile offline local documents: push any local-only docs to server and replace IDs */
    async reconcileOfflineDocuments(serverIds: string[]): Promise<void> {
      try {
        const offlineDocs = this.loadOfflineDocuments();
        const serverIdSet = new Set(serverIds);
        const auth = useAuthStore();
        const currentEmployee = auth?.employeeId || '';
        for (const doc of offlineDocs) {
          // Validate document ID - skip and clean up corrupted documents
          if (!this.isValidDocumentId(doc.id!)) {
            console.warn('Found corrupted document with invalid ID, cleaning up:', doc.id);
            if (doc.id) {
              this.deleteLocalDocument(doc.id);
            }
            continue;
          }

          // Only push purely local UUID documents to the server.
          // Server IDs that are missing from the list may have been deleted
          // on the server while the user was offline — re-pushing them would
          // resurrect deleted documents.
          const isLocal = this.isLocalDocument(doc.id!);
          const ownedByUser = !doc.employee_id || doc.employee_id === currentEmployee;
          
          if (isLocal && ownedByUser) {
            // Ensure employee_id ownership when pushing
            if (!doc.employee_id && currentEmployee) {
              doc.employee_id = currentEmployee as any;
            }
            
            try {
              const saved = await this.saveToAPI(doc);
              if (saved && saved.id !== doc.id) {
                // Clean up the old local id cache and state
                this.deleteLocalDocument(doc.id!);
                // New saved doc already persisted by saveToAPI via saveToLocalCache/updateFiles
              }
            } catch (saveError) {
              console.warn(`Failed to reconcile document ${doc.id}:`, saveError);
              // Continue with other documents instead of failing entire reconciliation
              continue;
            }
          }
        }
      } catch (e) {
        console.warn('Reconcile offline documents failed:', e);
      }
    },

    createLocalId(): string {
      return uuidv4();
    },


    /** Load trashed documents from API */
    async loadTrashedDocuments(): Promise<FileData[]> {
      try {
        const response = await axios.get(`${FILES_ENDPOINT}/trash`, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });

        const docs = response.data.data as FileData[];
        const processedDocs = docs.map((doc) => {
          const normalized = this.normalizeDocumentShape(doc);
          normalized.file_url = doc.file_url ? this.constructFullUrl(doc.file_url) : undefined;
          normalized.isNew = false;
          normalized.isDirty = false;
          return normalized;
        });

        return processedDocs;
      } catch (error) {
        console.error("Error loading trashed documents:", error);
        this.lastError = "Failed to load trashed documents";
        return [];
      }
    },

    /** Restore a file from trash */
    async restoreFile(id: string): Promise<boolean> {
      try {
        const response = await axios.patch(
          `${FILES_ENDPOINT}/${id}/restore`,
          {},
          {
            headers: { Authorization: `Bearer ${this.getToken()}` },
          }
        );

        if (response.status === 200 || response.status === 201) {
          // Update local state if the file exists in allFiles
          const fileIndex = this.allFiles.findIndex((f) => f.id === id);
          if (fileIndex !== -1) {
            const restoredFile = response.data.data;
            this.allFiles[fileIndex] = {
              ...this.allFiles[fileIndex],
              ...restoredFile,
            };
          }
          return true;
        }
        return false;
      } catch (error) {
        console.error("Error restoring file:", error);
        this.lastError = "Failed to restore file";
        return false;
      }
    },

    /** Permanently delete a file */
    async permanentDeleteFile(id: string): Promise<boolean> {
      try {
        const response = await axios.delete(`${FILES_ENDPOINT}/${id}/permanent`, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });

        if (response.status === 200 || response.status === 204) {
          // Remove from local state
          this.allFiles = this.allFiles.filter((f) => f.id !== id);
          this.recentFiles = this.recentFiles.filter((f) => f.id !== id);
          this.cachedDocuments.delete(id);
          this.pendingChanges.delete(id);
          this.syncStatus.delete(id);

          // Remove from localStorage
          const prefixes = ["document", "sheet", "file", "story"];
          prefixes.forEach(prefix => {
            const key = `${prefix}_${id}`;
            localStorage.removeItem(key);
          });

          return true;
        }
        return false;
      } catch (error) {
        console.error("Error permanently deleting file:", error);
        this.lastError = "Failed to permanently delete file";
        return false;
      }
    },

    /** Fetch files within a specific folder */
    async fetchFiles(folderId: string): Promise<FileData[]> {
      try {
        const response = await axios.get(`${FILES_ENDPOINT}/${folderId}/files`, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });
        const docs = response.data.data as FileData[];
        const processedDocs = docs.map((doc) => {
          const normalized = this.normalizeDocumentShape(doc)
          normalized.file_url = doc.file_url ? this.constructFullUrl(doc.file_url) : undefined
          normalized.download_url = doc?.id ? `${FILES_ENDPOINT}/${doc.id}/download` : undefined
          normalized.isNew = false
          normalized.isDirty = false
          return normalized
        });

        return processedDocs;
      } catch (error) {
        console.error("Error fetching files:", error);
        this.lastError = "Failed to fetch files";
        return [];
      }
    },

    async moveToTrash(id: string): Promise<boolean> {
      try {
        const response = await axios.post(`${FILES_ENDPOINT}/${id}/trash`, {}, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });
        if (response.status === 200 || response.status === 201) {
          return true;
        }
        return false;
      } catch (error) {
        console.error("Error moving to trash:", error);
        this.lastError = "Failed to move to trash";
        return false;
      }
    },

    /** Delete a file */
    async deleteFile(id: string): Promise<boolean> {
      const docIndex = this.allFiles.findIndex((f) => f.id === id);
      if (docIndex === -1) return false;

      const doc = this.allFiles[docIndex];

      // If it's an online document (not local UUID), delete from API
      if (this.isOnline && !this.isLocalDocument(id)) {
        try {
          await axios.delete(`${FILES_ENDPOINT}/${id}`, {
            headers: { Authorization: `Bearer ${this.getToken()}` },
          });
        } catch (error) {
          console.error("Error deleting from API:", error);
          // Proceed with local deletion even if API fails
        }
      }

      // Remove from localStorage and state (try all prefixes in case file_type changed)
      const prefixes = ["document", "sheet", "file", "story"];
      prefixes.forEach(prefix => {
        const key = `${prefix}_${id}`;
        localStorage.removeItem(key);
      });
      this.allFiles.splice(docIndex, 1);
      this.recentFiles = this.recentFiles.filter((f) => f.id !== id);

      // Remove from cache, pending changes, and sync status
      this.cachedDocuments.delete(id);
      this.pendingChanges.delete(id);
      this.syncStatus.delete(id);

      return true;
    },

    /** Create a new folder */
    async makeFolder(folder: FileData): Promise<FileData | null> {
      // Ensure folder shape
      folder.is_folder = true;
      folder.last_viewed = new Date();

      if (this.isOnline) {
        try {
          // API expects { name, parent_id }
          const payload = {
            name: folder.title || folder.file_name || 'New Folder',
            parent_id: folder.folder_id || null,
            privacy_type: (folder as any).privacy_type || undefined,
          };
          const response = await axios.post(FOLDERS_ENDPOINT, payload, {
            headers: { Authorization: `Bearer ${this.getToken()}` },
          });
          const saved = response.data.data as FileData;
          const serverFolder: FileData = this.normalizeDocumentShape({
            ...saved,
            is_folder: true,
          });
          this.cacheDocument(serverFolder);
          this.updateFiles(serverFolder);
          return serverFolder;
        } catch (error) {
          console.error("Error creating folder on API:", error);
        }
      }

      // Fallback to local creation
      const localFolder: FileData = {
        ...folder,
        id: uuidv4(),
        isDirty: true,
        isNew: true,
      };
      this.saveToLocalCache(localFolder);
      this.updateFiles(localFolder);
      return localFolder;
    },

    /** Import an attachment as a new document */
    async importAttachment(attachId: string): Promise<FileData | null> {
      try {
        const response = await axios.get(`${FILES_ENDPOINT}/import/${attachId}`, {
          headers: { Authorization: `Bearer ${this.getToken()}` },
        });
        const raw = response.data?.data ?? response.data;

        if (!raw) {
          return null;
        }

        const normalized = this.normalizeDocumentShape(raw);
        normalized.last_viewed = new Date();

        const ext = this.normalizeFileType(normalized.file_type, normalized.file_name);
        const normalizedExt = (ext || '').toLowerCase();
        const convertibleDocExts = ['docx', 'pdf', 'html', 'htm'];
        const convertibleSheetExts = ['xlsx', 'xls', 'csv'];
        const isConvertible = !!normalizedExt && (convertibleDocExts.includes(normalizedExt) || convertibleSheetExts.includes(normalizedExt));

        if (isConvertible && normalized.id) {
          const clientConverted = await this.convertAttachmentClientSide(normalized, normalizedExt);
          if (clientConverted) {
            return clientConverted;
          }

          if (['docx', 'xlsx'].includes(normalizedExt)) {
            try {
              const target = normalizedExt as "docx" | "xlsx";
              const convRes = await axios.post(
                `${FILES_ENDPOINT}/convert`,
                {
                  app_file_id: normalized.id,
                  target,
                },
                {
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${this.getToken()}`,
                  },
                },
              );

              const convRaw = convRes.data?.data ?? convRes.data;
              if (convRaw) {
                const convNormalized = this.normalizeDocumentShape(convRaw);
                convNormalized.last_viewed = new Date();
                this.saveToLocalCache(convNormalized);
                this.updateFiles(convNormalized);
                return convNormalized;
              }
            } catch (e) {
              console.error("Server-side attachment conversion failed", e);
            }
          }
        }

        this.saveToLocalCache(normalized);
        this.updateFiles(normalized);
        return normalized;
      } catch (error) {
        console.error("Error importing attachment:", error);
        this.lastError = "Failed to import attachment";
        return null;
      }
    },

    /** Initialize sync handlers */
    async initialize() {
      const onOnline = () => {
        this.isOnline = true;
        this.syncPendingChanges();
      };
      const onOffline = () => { this.isOnline = false; };
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
      const intervalId = setInterval(() => { if (this.isOnline) this.syncPendingChanges(); }, SYNC_INTERVAL);
      // Store cleanup refs so we can tear down during HMR or logout
      (this as any)._syncCleanup = () => {
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
        clearInterval(intervalId);
      };
    },

    /** Load only media files */
    async loadMediaFiles(folderId?: string | null): Promise<FileData[]> {
      try {
        const docs = await this.loadDocuments(false, folderId ?? null);
        const mediaFiles = docs.filter((doc) => this.isMediaFile(doc));
        return mediaFiles;
      } catch (error) {
        console.error("Error loading media files:", error);
        this.lastError = "Failed to load media files";
        return this.allFiles.filter((file) => this.isMediaFile(file));
      }
    },
  },
});


