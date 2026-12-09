import crypto from 'node:crypto';

interface DrivePayload {
  action?: 'upload' | 'list' | 'delete';
  folderId?: string;
  fileName?: string;
  mimeType?: string;
  base64Data?: string;
  fileId?: string;
}

const ALLOWED_FOLDERS = new Set([
  '1fK_xLbkgN2fcANBmabajgZhA7Hhry1wY', // Firmas
  '1WXKwjHBvDPosGtX9XLohkEq_tOk224Kv', // Constancias
]);

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const DEFAULT_SUPABASE_URL = 'https://xqwhiuvtsptpkubgfpfj.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_2ErGc8P23F8k754VrCrL4g_t7EkLNyG';

function getAllowedOrigin(req: Request): string | null {
  const origin = req.headers.get('origin');
  if (!origin) return null;

  const envOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const reqHost = req.headers.get('host');
  if (reqHost && (normalizedOrigin === `https://${reqHost}` || normalizedOrigin === `http://${reqHost}`)) {
    return normalizedOrigin;
  }

  if (envOrigins.includes(normalizedOrigin)) {
    return normalizedOrigin;
  }

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin)) {
    return normalizedOrigin;
  }

  return null;
}

function jsonResponse(req: Request, body: unknown, status = 200): Response {
  const allowedOrigin = getAllowedOrigin(req);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }

  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .replace(/[\\/\0\r\n]+/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();
  return (cleaned || 'archivo').slice(0, 180);
}

async function verifySuperadminRequest(req: Request): Promise<{ ok: boolean; status: number; error?: string }> {
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const jwt = match?.[1]?.trim();

  if (!jwt) {
    return { ok: false, status: 401, error: 'Se requiere sesión de Superadmin autenticada.' };
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY;

  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${jwt}`,
        apikey: apiKey,
      },
    });

    if (!userRes.ok) {
      return { ok: false, status: 401, error: 'Token de sesión inválido o expirado.' };
    }

    const authUser: any = await userRes.json();
    const uid = authUser?.id;
    const email = (authUser?.email || '').trim().toLowerCase();
    if (!uid) {
      return { ok: false, status: 401, error: 'Usuario de sesión inválido.' };
    }

    const queryAuthToken = process.env.SUPABASE_SERVICE_ROLE_KEY ? apiKey : jwt;
    const filter = email
      ? `or=(auth_uid.eq.${encodeURIComponent(uid)},email.ilike.${encodeURIComponent(email)})`
      : `auth_uid.eq.${encodeURIComponent(uid)}`;

    const profileRes = await fetch(
      `${supabaseUrl}/rest/v1/users?select=role,active&${filter}&limit=1`,
      {
        headers: {
          Authorization: `Bearer ${queryAuthToken}`,
          apikey: apiKey,
        },
      }
    );

    if (!profileRes.ok) {
      return { ok: false, status: 403, error: 'No se pudo verificar el rol del usuario.' };
    }

    const profiles: any[] = await profileRes.json();
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (!profile || profile.active === false || profile.role !== 'superadmin') {
      return { ok: false, status: 403, error: 'Acceso denegado: se requiere rol Superadmin activo.' };
    }

    return { ok: true, status: 200 };
  } catch {
    return { ok: false, status: 500, error: 'Error verificando credenciales en el servidor.' };
  }
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getGoogleAccessToken(): Promise<string> {
  // Opción 1: OAuth2 Refresh Token de cpem25oficial@gmail.com (recomendado para cuentas @gmail.com)
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (clientId && clientSecret && refreshToken) {
    const params = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    const tokenData: any = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(
        `Error renovando token OAuth de Google Drive: ${tokenData.error_description || tokenData.error || tokenRes.statusText}`
      );
    }
    return tokenData.access_token;
  }

  // Opción 2: Service Account JSON (para Shared Drives / Google Workspace)
  const saRaw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (saRaw) {
    const sa = JSON.parse(saRaw);
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = base64UrlEncode(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/drive',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      })
    );

    const sign = crypto.createSign('RSA-SHA256');
    sign.update(`${header}.${claim}`);
    sign.end();
    const signature = base64UrlEncode(sign.sign(sa.private_key));
    const jwt = `${header}.${claim}.${signature}`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }).toString(),
    });

    const tokenData: any = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(
        `Error autenticando Service Account de Google Drive: ${tokenData.error_description || tokenData.error || tokenRes.statusText}`
      );
    }
    return tokenData.access_token;
  }

  throw new Error(
    'Falta configurar el enlace de Google Apps Script (VITE_GOOGLE_APPS_SCRIPT_URL) o las credenciales OAuth/Service Account de Google Drive en Netlify.'
  );
}

export default async function handler(req: Request): Promise<Response> {
  const originHeader = req.headers.get('origin');
  if (originHeader && !getAllowedOrigin(req)) {
    return new Response(JSON.stringify({ error: 'Origen no autorizado.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  if (req.method === 'OPTIONS') {
    return jsonResponse(req, { ok: true }, 204);
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Método no permitido' }, 405);
  }

  try {
    const payload = (await req.json()) as DrivePayload;
    const action = payload.action || 'upload';

    if (action === 'list' || action === 'delete') {
      const authCheck = await verifySuperadminRequest(req);
      if (!authCheck.ok) {
        return jsonResponse(req, { error: authCheck.error }, authCheck.status);
      }
    }

    const accessToken = await getGoogleAccessToken();

    if (action === 'upload') {
      const { folderId, fileName, mimeType, base64Data } = payload;
      if (!folderId || !ALLOWED_FOLDERS.has(folderId)) {
        return jsonResponse(req, { error: 'Carpeta de Google Drive no autorizada.' }, 400);
      }
      if (!fileName || !base64Data) {
        return jsonResponse(req, { error: 'Nombre de archivo y contenido son requeridos.' }, 400);
      }

      const normalizedMime = (mimeType || '').toLowerCase().trim();
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        return jsonResponse(req, { error: 'Tipo de archivo no permitido.' }, 400);
      }

      const fileBuffer = Buffer.from(base64Data, 'base64');
      if (fileBuffer.byteLength === 0 || fileBuffer.byteLength > MAX_UPLOAD_BYTES) {
        return jsonResponse(req, { error: 'El archivo excede el tamaño máximo permitido (15 MB).' }, 400);
      }

      const safeFileName = sanitizeFileName(fileName);
      const boundary = `cpem25_boundary_${Date.now()}`;
      const metadataPart = JSON.stringify({
        name: safeFileName,
        parents: [folderId],
        mimeType: normalizedMime,
      });

      const bodyPrefix = Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${normalizedMime}\r\n\r\n`,
        'utf-8'
      );
      const bodySuffix = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
      const multipartBody = Buffer.concat([bodyPrefix, fileBuffer, bodySuffix]);

      const uploadRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      );

      const uploadData: any = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData?.error?.message || uploadRes.statusText);
      }

      return jsonResponse(req, {
        fileId: uploadData.id,
        name: uploadData.name,
        webViewLink: uploadData.webViewLink || `https://drive.google.com/file/d/${uploadData.id}/view`,
      });
    }

    if (action === 'list') {
      const { folderId } = payload;
      if (!folderId || !ALLOWED_FOLDERS.has(folderId)) {
        return jsonResponse(req, { error: 'Carpeta de Google Drive no autorizada.' }, 400);
      }
      const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const listRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name,mimeType,webViewLink,createdTime,size)&pageSize=100&orderBy=createdTime desc`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const listData: any = await listRes.json();
      if (!listRes.ok) {
        throw new Error(listData?.error?.message || listRes.statusText);
      }

      const files = (listData.files || []).map((f: any) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
        createdTime: f.createdTime,
        size: f.size ? `${(parseInt(f.size, 10) / 1024).toFixed(1)} KB` : undefined,
      }));

      return jsonResponse(req, { files });
    }

    if (action === 'delete') {
      const { fileId } = payload;
      if (!fileId || !/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
        return jsonResponse(req, { error: 'fileId inválido o requerido.' }, 400);
      }

      // Verify parent folder membership before deleting
      const metaRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,parents`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!metaRes.ok) {
        return jsonResponse(req, { error: 'Archivo no encontrado en Google Drive.' }, 404);
      }
      const meta: any = await metaRes.json();
      const parents: string[] = Array.isArray(meta?.parents) ? meta.parents : [];
      if (!parents.some((p) => ALLOWED_FOLDERS.has(p))) {
        return jsonResponse(
          req,
          { error: 'El archivo no pertenece a las carpetas institucionales autorizadas.' },
          403
        );
      }

      const delRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      return jsonResponse(req, { success: delRes.ok });
    }

    return jsonResponse(req, { error: 'Acción no soportada.' }, 400);
  } catch (err: any) {
    console.error('Error en drive-upload function:', err);
    return jsonResponse(
      req,
      { error: err?.message || 'Error interno subiendo a Google Drive.' },
      500
    );
  }
}
