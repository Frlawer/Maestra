/**
 * Google Apps Script para subida inmediata a Google Drive (CPEM N° 25)
 *
 * INSTRUCCIONES DE DESPLIEGUE (1 sola vez con la cuenta cpem25oficial@gmail.com):
 * 1. Ingresar a https://script.google.com con la cuenta cpem25oficial@gmail.com
 * 2. Crear un "Nuevo proyecto" y pegar todo este código.
 * 3. En Configuración del proyecto -> Propiedades del script, agregar opcionalmente:
 *    - SUPABASE_URL y SUPABASE_ANON_KEY para exigir sesión Superadmin en list/delete.
 * 4. Hacer clic en "Implementar" -> "Nueva implementación" (Web app, Ejecutar como Yo, Acceso Anyone).
 * 5. Copiar la URL en VITE_GOOGLE_APPS_SCRIPT_URL.
 */

var ALLOWED_FOLDERS = {
  '1fK_xLbkgN2fcANBmabajgZhA7Hhry1wY': true, // Carpeta Firmas
  '1WXKwjHBvDPosGtX9XLohkEq_tOk224Kv': true  // Carpeta Constancias
};

var ALLOWED_MIME_TYPES = {
  'image/png': true,
  'image/jpeg': true,
  'image/jpg': true,
  'image/webp': true,
  'application/pdf': true,
  'application/msword': true,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true
};

var MAX_FILE_BYTES = 15 * 1024 * 1024;

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifySuperadminToken(authToken) {
  var props = PropertiesService.getScriptProperties();
  var supabaseUrl = props.getProperty('SUPABASE_URL');
  var supabaseKey = props.getProperty('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseKey) {
    return { ok: false, error: 'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en Script Properties.' };
  }
  if (!authToken) {
    return { ok: false, error: 'Se requiere token de sesión Superadmin.' };
  }

  var userRes = UrlFetchApp.fetch(supabaseUrl.replace(/\/+$/, '') + '/auth/v1/user', {
    method: 'get',
    headers: {
      Authorization: 'Bearer ' + authToken,
      apikey: supabaseKey
    },
    muteHttpExceptions: true
  });
  if (userRes.getResponseCode() !== 200) {
    return { ok: false, error: 'Token de sesión inválido o expirado.' };
  }
  var userObj = JSON.parse(userRes.getContentText() || '{}');
  if (!userObj.id) {
    return { ok: false, error: 'Usuario no válido.' };
  }

  var filter = userObj.email
    ? 'or=(auth_uid.eq.' + encodeURIComponent(userObj.id) + ',email.ilike.' + encodeURIComponent(userObj.email) + ')'
    : 'auth_uid.eq.' + encodeURIComponent(userObj.id);
  var profileRes = UrlFetchApp.fetch(
    supabaseUrl.replace(/\/+$/, '') + '/rest/v1/users?select=role,active&' + filter + '&limit=1',
    {
      method: 'get',
      headers: {
        Authorization: 'Bearer ' + authToken,
        apikey: supabaseKey
      },
      muteHttpExceptions: true
    }
  );
  if (profileRes.getResponseCode() !== 200) {
    return { ok: false, error: 'No se pudo validar el rol del usuario.' };
  }
  var profiles = JSON.parse(profileRes.getContentText() || '[]');
  var profile = profiles && profiles.length ? profiles[0] : null;
  if (!profile || profile.active === false || profile.role !== 'superadmin') {
    return { ok: false, error: 'Acceso denegado: se requiere rol Superadmin.' };
  }
  return { ok: true };
}

function isFileInsideAllowedFolders(file) {
  var parents = file.getParents();
  while (parents.hasNext()) {
    var parent = parents.next();
    if (ALLOWED_FOLDERS[parent.getId()]) {
      return true;
    }
  }
  return false;
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var action = payload.action || 'upload';

    if (action === 'list' || action === 'delete') {
      var auth = verifySuperadminToken(payload.authToken);
      if (!auth.ok) {
        return jsonOut({ error: auth.error });
      }
    }

    if (action === 'upload') {
      var folderId = payload.folderId;
      if (!ALLOWED_FOLDERS[folderId]) {
        return jsonOut({ error: 'Carpeta de Google Drive no autorizada.' });
      }

      var mimeType = String(payload.mimeType || '').toLowerCase().trim();
      if (!ALLOWED_MIME_TYPES[mimeType]) {
        return jsonOut({ error: 'Tipo de archivo no permitido.' });
      }

      var bytes = Utilities.base64Decode(payload.base64Data || '');
      if (!bytes.length || bytes.length > MAX_FILE_BYTES) {
        return jsonOut({ error: 'El archivo excede el límite máximo permitido (15 MB).' });
      }

      var rawName = String(payload.fileName || 'archivo')
        .replace(/[\\/\0\r\n]+/g, '_')
        .replace(/\.\.+/g, '.')
        .trim()
        .slice(0, 180);

      var folder = DriveApp.getFolderById(folderId);
      var blob = Utilities.newBlob(bytes, mimeType, rawName || 'archivo');
      var file = folder.createFile(blob);

      return jsonOut({
        fileId: file.getId(),
        name: file.getName(),
        webViewLink: file.getUrl()
      });
    }

    if (action === 'list') {
      var listFolderId = payload.folderId;
      if (!ALLOWED_FOLDERS[listFolderId]) {
        return jsonOut({ error: 'Carpeta de Google Drive no autorizada.' });
      }

      var targetFolder = DriveApp.getFolderById(listFolderId);
      var iterator = targetFolder.getFiles();
      var files = [];
      while (iterator.hasNext() && files.length < 100) {
        var f = iterator.next();
        if (f.isTrashed()) continue;
        files.push({
          id: f.getId(),
          name: f.getName(),
          mimeType: f.getMimeType(),
          webViewLink: f.getUrl(),
          createdTime: f.getDateCreated().toISOString(),
          size: (f.getSize() / 1024).toFixed(1) + ' KB'
        });
      }
      files.sort(function(a, b) {
        return a.createdTime < b.createdTime ? 1 : -1;
      });
      return jsonOut({ files: files });
    }

    if (action === 'delete') {
      if (!payload.fileId) return jsonOut({ error: 'fileId requerido.' });
      var targetFile = DriveApp.getFileById(payload.fileId);
      if (!isFileInsideAllowedFolders(targetFile)) {
        return jsonOut({ error: 'El archivo no pertenece a las carpetas institucionales autorizadas.' });
      }
      targetFile.setTrashed(true);
      return jsonOut({ success: true });
    }

    return jsonOut({ error: 'Acción no reconocida.' });
  } catch (err) {
    return jsonOut({ error: err.message || String(err) });
  }
}
