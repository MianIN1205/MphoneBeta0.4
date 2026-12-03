// 眠花糖机 — 备份：导出（分享 / 下载）、备份提醒、加密备份到 GitHub 和恢复

// =============================================
// 备份记录：上次本地导出 / 云端备份的时间、最近一次改动、提醒间隔
// 这一项不算「改动」，也不放进备份文件里
// =============================================
var backupMeta = Object.assign({ lastLocal: 0, lastCloud: 0, lastChange: 0, remindDays: 7, snooze: 0, cloudOn: false, gistId: '' },
  mphoneStore.load(BACKUP_META_KEY, {}));
function saveBackupMeta() { mphoneStore.save(BACKUP_META_KEY, backupMeta); }

// 其他数据有保存时记下改动，供备份提醒和云备份使用。
mphoneStore.onSave(function(key) {
  if (key === BACKUP_META_KEY) return;
  backupMeta.lastChange = Date.now();
  saveBackupMeta();
  scheduleCloudBackup();
});

function paintBackupLast() {
  var parts = [];
  if (backupMeta.lastLocal) parts.push('本地 ' + fmtAgo(backupMeta.lastLocal));
  if (backupMeta.lastCloud) parts.push('云端 ' + fmtAgo(backupMeta.lastCloud));
  document.getElementById('backupLast').textContent = parts.length ? parts.join(' · ') : '还没有备份过';
}
function markLocalBackup() {
  backupMeta.lastLocal = Date.now();
  saveBackupMeta();
  paintBackupLast();
}

// =============================================
// 导出：分享面板（iPhone / 安卓都能存到「文件」、云盘、发微信），不支持分享时下载
// 安卓分享不认 .json，就换成 .txt（内容一样，导入时也认）
// =============================================
function shareBackupFiles(json) {
  if (!navigator.canShare) return null;
  var tries = [
    new File([json], backupFileName('json'), { type: 'application/json' }),
    new File([json], backupFileName('txt'), { type: 'text/plain' })
  ];
  for (var i = 0; i < tries.length; i++) {
    try { if (navigator.canShare({ files: [tries[i]] })) return [tries[i]]; } catch (_) {}
  }
  return null;
}
function downloadBackup(file) {
  downloadBlob(file.blob, file.name);
  if (file.wholeBackup) markLocalBackup();
  showToast('✓ 已导出备份', 'success');
}

var backupExportOverlay = document.getElementById('backupExportOverlay');
var pendingBackupFile = null;
var backupScopeOverlay = document.getElementById('backupScopeOverlay');
function offerBackupFile(file, wholeBackup) {
  file.wholeBackup = wholeBackup;
  var shareFile = new File([file.blob], file.name, { type: file.blob.type });
  if (!navigator.canShare || !navigator.canShare({ files: [shareFile] })) {
    downloadBackup(file);
    return;
  }
  pendingBackupFile = file;
  backupExportOverlay.classList.add('open');
}
function openBackupExport() {
  backupScopeOverlay.classList.add('open');
}
function closeBackupScope() { backupScopeOverlay.classList.remove('open'); }
document.getElementById('backupScopeCancel').addEventListener('click', closeBackupScope);
closeOnBackdrop(backupScopeOverlay, closeBackupScope);
backupScopeOverlay.querySelectorAll('[data-backup-mode]').forEach(function(btn) {
  btn.addEventListener('click', async function() {
    closeBackupScope();
    var mode = btn.dataset.backupMode;
    if (mode === 'full') {
      var canCompress = typeof CompressionStream === 'function';
      openConfirm('完整备份', function() { exportWholeBackup(false, false); }, {
        desc: '原件为 JSON。打包版为 JSON.GZ，保留同样的数据和附件。',
        storageChoice: true,
        okText: '原件',
        alt: canCompress ? '打包' : '',
        onAlt: function() { exportWholeBackup(false, true); }
      });
      return;
    }
    try {
      if (Object.prototype.hasOwnProperty.call(BACKUP_SECTION_KEYS, mode)) {
        await exportBackupSection(mode);
        return;
      }
      await exportWholeBackup(true, false);
    } catch (err) {
      console.warn('[Mphone] 导出备份失败', err);
      showToast('✗ 导出备份失败', 'error');
    }
  });
});
document.getElementById('backupShareBtn').addEventListener('click', function() {
  backupExportOverlay.classList.remove('open');
  var file = pendingBackupFile;
  pendingBackupFile = null;
  if (!file) return;
  var shareFile = new File([file.blob], file.name, { type: file.blob.type });
  navigator.share({ files: [shareFile], title: '眠花糖机备份' }).then(function() {
    if (file.wholeBackup) markLocalBackup();
    showToast('✓ 已导出备份', 'success');
  }, function(err) {
    if (!err || err.name !== 'AbortError') downloadBackup(file);
  });
});
document.getElementById('backupDownloadBtn').addEventListener('click', function() {
  backupExportOverlay.classList.remove('open');
  var file = pendingBackupFile;
  pendingBackupFile = null;
  if (file) downloadBackup(file);
});
document.getElementById('backupExportCancel').addEventListener('click', function() { pendingBackupFile = null; backupExportOverlay.classList.remove('open'); });

// =============================================
// 备份提醒：超过设定天数没备份、之后又有新内容，打开时提醒一次（「明天再说」一天内不再提醒）
// =============================================
var backupRemindSel = document.getElementById('backupRemind');
backupRemindSel.value = String(backupMeta.remindDays);
backupRemindSel.addEventListener('change', function() {
  backupMeta.remindDays = parseInt(this.value, 10) || 0;
  saveBackupMeta();
});
var backupRemindOverlay = document.getElementById('backupRemindOverlay');
function hasAnyChat() {
  var any = function(h) { return Object.keys(h || {}).some(function(k) { return h[k] && h[k].length; }); };
  return any(chatHistories) || any(dramaHistories);
}
function checkBackupRemind() {
  var days = backupMeta.remindDays, last = Math.max(backupMeta.lastLocal, backupMeta.lastCloud), now = Date.now();
  if (!days || !hasAnyChat() || backupMeta.lastChange <= last) return;
  if (last && now - last < days * 86400000) return;
  if (now - backupMeta.snooze < 86400000) return;
  document.getElementById('backupRemindText').textContent = (last ? '已经 ' + fmtAgo(last).replace('前', '') + '没有备份了。' : '还没有备份过。') +
    'iPhone 删掉桌面图标、换手机时，小手机里的数据会一起清空，存一份到外面更安心。';
  backupRemindOverlay.classList.add('open');
}
document.getElementById('backupRemindLater').addEventListener('click', function() {
  backupMeta.snooze = Date.now();
  saveBackupMeta();
  backupRemindOverlay.classList.remove('open');
});
document.getElementById('backupRemindNow').addEventListener('click', function() {
  backupRemindOverlay.classList.remove('open');
  openBackupExport();
});

// =============================================
// 云端备份：先用备份密码加密（PBKDF2 + AES-GCM），再存进自己 GitHub 账号的私密 Gist
// 令牌和密码只放在这台手机的 localStorage（不带 mphone_ 前缀，不进备份）
// =============================================
var CLOUD_FILE = 'mphone-backup.enc.json', CLOUD_DESC = '眠花糖机备份（已加密）';
var cloudOnInput = document.getElementById('cloudOn');
var cloudTokenInput = document.getElementById('cloudToken');
var cloudPassInput = document.getElementById('cloudPass');
var cloudStatus = document.getElementById('cloudStatus');
function lsGet(k) { try { return mphoneLocal.getItem(k) || ''; } catch (_) { return ''; } }
function lsSet(k, v) { try { if (v) mphoneLocal.setItem(k, v); else mphoneLocal.removeItem(k); } catch (_) {} }
cloudOnInput.checked = !!backupMeta.cloudOn;
cloudTokenInput.value = lsGet('mphoneCloudToken');
cloudPassInput.value = lsGet('mphoneCloudPass');
cloudTokenInput.addEventListener('change', function() { lsSet('mphoneCloudToken', this.value.trim()); });
cloudPassInput.addEventListener('change', function() { lsSet('mphoneCloudPass', this.value); });
function cloudCreds() { return { token: cloudTokenInput.value.trim(), pass: cloudPassInput.value }; }
function paintCloudStatus(text) {
  cloudStatus.textContent = text || (backupMeta.lastCloud ? '上次云端备份：' + fmtAgo(backupMeta.lastCloud) : '');
}

function bufToB64(buf) {
  var u = new Uint8Array(buf), s = '';
  for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64ToBuf(s) {
  var bin = atob(s), u = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function streamThrough(bytes, ts) {
  return new Response(new Blob([bytes]).stream().pipeThrough(ts)).arrayBuffer();
}
function cloudKey(pass, salt, iter) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then(function(k) {
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, k,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  });
}
// 聊天文字压缩后小很多；浏览器不支持压缩就直接加密
function encryptBackup(json, pass) {
  var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 200000;
  var raw = new TextEncoder().encode(json);
  var gz = typeof CompressionStream === 'function';
  return (gz ? streamThrough(raw, new CompressionStream('gzip')) : Promise.resolve(raw)).then(function(plain) {
    return cloudKey(pass, salt, iter).then(function(key) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plain);
    });
  }).then(function(cipher) {
    return JSON.stringify({ app: 'mphone', enc: 'aes-gcm', kdf: 'pbkdf2-sha256', iter: iter, gz: gz,
      salt: bufToB64(salt), iv: bufToB64(iv), time: Date.now(), data: bufToB64(cipher) });
  });
}
function decryptBackup(text, pass) {
  var env = JSON.parse(text);
  if (!env || env.app !== 'mphone' || env.enc !== 'aes-gcm') return Promise.reject(new Error('云端的备份格式不对'));
  return cloudKey(pass, b64ToBuf(env.salt), env.iter).then(function(key) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBuf(env.iv) }, key, b64ToBuf(env.data));
  }).catch(function() { throw new Error('备份密码不对'); }).then(function(plain) {
    if (!env.gz) return plain;
    if (typeof DecompressionStream !== 'function') throw new Error('这个浏览器解不开压缩过的备份');
    return streamThrough(new Uint8Array(plain), new DecompressionStream('gzip'));
  }).then(function(buf) {
    return { json: new TextDecoder().decode(buf), time: env.time };
  });
}

function ghFetch(path, token, opts) {
  opts = opts || {};
  opts.headers = Object.assign({ Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' }, opts.headers || {});
  return fetch('https://api.github.com' + path, opts).then(function(r) {
    if (r.ok) return r.json();
    return r.json().catch(function() { return {}; }).then(function(j) {
      var msg = r.status === 401 ? '令牌不对或者过期了'
        : r.status === 403 ? '令牌没有 gist 权限，或者请求太频繁了'
        : r.status === 404 ? '找不到（令牌要勾上 gist 权限）'
        : r.status === 413 || r.status === 422 ? '备份太大，GitHub 不收（可以清理一些图片后再试）'
        : 'GitHub 返回错误 ' + r.status + (j.message ? '：' + j.message : '');
      var e = new Error(msg); e.status = r.status; throw e;
    });
  }, function() { throw new Error('连不上 GitHub，检查一下网络'); });
}
// 找到之前的备份 Gist（换手机后不用记 id）
function findBackupGist(token) {
  if (backupMeta.gistId) return Promise.resolve(backupMeta.gistId);
  return ghFetch('/gists?per_page=100', token).then(function(list) {
    var g = (list || []).filter(function(x) { return x.description === CLOUD_DESC || (x.files && x.files[CLOUD_FILE]); })[0];
    return g ? g.id : '';
  });
}

var cloudBusy = false, cloudTimer = null;
function cloudBackup(manual) {
  var c = cloudCreds();
  if (!c.token || !c.pass) {
    if (manual) showToast('先填好 GitHub 令牌和备份密码', 'error');
    return Promise.resolve(false);
  }
  if (cloudBusy) return Promise.resolve(false);
  cloudBusy = true;
  paintCloudStatus('正在备份到云端…');
  mphoneStore.flush();
  var started = Date.now();
  return encryptBackup(backupJson(), c.pass).then(function(content) {
    var body = { description: CLOUD_DESC, files: {} };
    body.files[CLOUD_FILE] = { content: content };
    return findBackupGist(c.token).then(function(id) {
      var create = function() {
        body.public = false;
        return ghFetch('/gists', c.token, { method: 'POST', body: JSON.stringify(body) });
      };
      if (!id) return create();
      return ghFetch('/gists/' + id, c.token, { method: 'PATCH', body: JSON.stringify(body) }).catch(function(e) {
        if (e.status === 404) { backupMeta.gistId = ''; return create(); }   // 之前那个被删掉了
        throw e;
      });
    });
  }).then(function(g) {
    backupMeta.gistId = g.id;
    backupMeta.lastCloud = started;
    saveBackupMeta();
    paintCloudStatus();
    paintBackupLast();
    if (manual) showToast('✓ 已备份到云端', 'success');
    return true;
  }).catch(function(e) {
    paintCloudStatus('云端备份没成功：' + e.message);
    if (manual) showToast('✗ ' + e.message, 'error');
    return false;
  }).then(function(ok) { cloudBusy = false; return ok; });
}

// 自动备份：有改动后等 2 分钟再备份（连着改只备份一次），两次之间至少隔半小时
function scheduleCloudBackup() {
  if (!backupMeta.cloudOn || cloudTimer) return;
  var wait = Math.max(2 * 60000, backupMeta.lastCloud + 30 * 60000 - Date.now());
  cloudTimer = setTimeout(function() {
    cloudTimer = null;
    if (backupMeta.cloudOn && backupMeta.lastChange > backupMeta.lastCloud) cloudBackup(false);
  }, wait);
}

cloudOnInput.addEventListener('change', function() {
  var c = cloudCreds();
  if (this.checked && (!c.token || !c.pass)) {
    this.checked = false;
    showToast('先填好 GitHub 令牌和备份密码', 'error');
    return;
  }
  backupMeta.cloudOn = this.checked;
  saveBackupMeta();
  if (this.checked) cloudBackup(true);
});
document.getElementById('cloudBackupNow').addEventListener('click', function() { cloudBackup(true); });

document.getElementById('cloudRestore').addEventListener('click', function() {
  var c = cloudCreds();
  if (!c.token || !c.pass) { showToast('先填好 GitHub 令牌和备份密码', 'error'); return; }
  showToast('正在从云端读取…', 'success');
  findBackupGist(c.token).then(function(id) {
    if (!id) throw new Error('这个 GitHub 账号里还没有小手机的备份');
    return ghFetch('/gists/' + id, c.token).then(function(g) {
      var f = g.files && g.files[CLOUD_FILE];
      if (!f) throw new Error('这个 GitHub 账号里还没有小手机的备份');
      backupMeta.gistId = id;
      // 太大的文件接口只返回一部分，要去原始地址拿全文
      return f.truncated ? fetch(f.raw_url).then(function(r) { return r.text(); }) : f.content;
    });
  }).then(function(text) {
    return decryptBackup(text, c.pass);
  }).then(function(res) {
    var data = parseFullBackup(res.json);
    confirmFullBackup(data, fmtAgo(res.time) + '的云端备份', function() {
      data[BACKUP_META_KEY] = Object.assign({}, backupMeta, { lastCloud: res.time, lastChange: res.time, snooze: 0 });
      restoreFullBackup(data, '已恢复');
    });
  }).catch(function(e) { showToast('✗ ' + e.message, 'error'); });
});

// 点弹窗外面关掉
closeOnBackdrop(backupExportOverlay, function() { document.getElementById('backupExportCancel').click(); });
closeOnBackdrop(backupRemindOverlay);

// 打开设置时刷新「上次备份」；启动后看要不要提醒、要不要补一次云备份
dockSettings.addEventListener('click', function() { paintBackupLast(); paintCloudStatus(); });
paintBackupLast();
paintCloudStatus();
onMphoneReady(function() {
  mphoneBootVisible.then(checkBackupRemind);
  if (backupMeta.cloudOn && backupMeta.lastChange > backupMeta.lastCloud) scheduleCloudBackup();
});

async function exportWholeBackup(light, compress) {
  try {
    await mphoneStore.flush();
    offerBackupFile(await makeBackupFile(backupJson(light), light, null, compress), true);
  } catch (err) {
    console.warn('[Mphone] 导出整机备份失败', err);
    showToast('✗ 导出备份失败', 'error');
  }
}

function storageSnapshot() {
  var data = Object.create(null);
  mphoneStore.keys().forEach(function(key) { data[key] = mphoneStore.load(key, null); });
  return data;
}

document.getElementById('dataReset').addEventListener('click', function() {
  openConfirm('清空本机小手机？', function() {
    openConfirm('确认清除全部本机数据？', async function() {
      try {
        await mphoneStore.replaceAll(Object.create(null));
        // IndexedDB 清空后，旧版 localStorage 数据也不能在下次启动时迁回来。
        mphoneLocal.keys().forEach(function(key) {
          if (/^mphone(?:_|[A-Z])/.test(key)) mphoneLocal.removeItem(key);
        });
        location.reload();
      } catch (error) {
        console.warn('[Mphone] 清除数据失败', error);
        showToast('✗ 清除数据失败', 'error');
      }
    }, { okText: '确认清除', desc: '本机聊天、角色、记忆、外观和连接配置将被清除。请先保存备份。' });
  }, { okText: '继续', desc: '清除后，这台小手机将回到初始状态。' });
});

var APPEARANCE_BACKUP_KEYS = [
  'mphone_wallpaper', 'mphone_wp_blur', 'mphone_desk_text', 'mphone_desk_avatar',
  'mphone_desk_sign', 'mphone_desk_labels', 'mphone_desk_icons', 'mphone_desk_iconset',
  'mphone_desk_icon_presets', 'mphone_font', 'mphone_font_size', 'mphone_font_presets',
  'mphone_statusbar_on', 'mphone_statusbar_text', 'mphone_sysbar_color',
  'mphone_fullscreen', 'mphone_reply_emoji', 'mphone_global_css', 'mphone_global_css_scope'
];

document.getElementById('appearanceExport').addEventListener('click', function() {
  var data = Object.create(null);
  APPEARANCE_BACKUP_KEYS.forEach(function(key) {
    if (mphoneStore.load(key, undefined) !== undefined) data[key] = mphoneStore.load(key, null);
  });
  offerBackupFile({
    blob: new Blob([JSON.stringify({ app: 'mphone', type: 'appearance', version: 1, data: data })],
      { type: 'application/json' }),
    name: '眠花糖机外观.json'
  }, false);
});

document.getElementById('appearanceImport').addEventListener('click', function() {
  pickFile('.json,application/json', async function(file) {
    try {
      var parsed = JSON.parse(await file.text());
      if (!parsed || parsed.app !== 'mphone' || parsed.type !== 'appearance' ||
          parsed.version !== 1 || !backupRecord(parsed.data)) throw new Error('外观文件格式不正确');
      var keys = APPEARANCE_BACKUP_KEYS.filter(function(key) {
        return Object.prototype.hasOwnProperty.call(parsed.data, key);
      });
      if (!keys.length) throw new Error('文件中没有外观配置');
      openConfirm('导入外观？', function() {
        var data = storageSnapshot();
        keys.forEach(function(key) { data[key] = parsed.data[key]; });
        restoreFullBackup(data, '已导入外观');
      }, { okText: '应用外观', desc: '应用文件中的桌面、图标、字体和全局美化设置。角色资料和聊天记录会保留。' });
    } catch (error) {
      showToast('✗ 文件无法读取或没有可导入的外观', 'error');
    }
  });
});

var STORAGE_MEDIA_HISTORIES = ['mphone_chat_histories', 'mphone_drama_histories'];
var STORAGE_MEDIA_TYPE = /^data:(image\/(?:jpeg|png)|audio\/[^;,]+);base64,/i;

async function compactStoredImage(source) {
  var img = new Image();
  img.src = source;
  await img.decode();
  var scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
  var canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', 0.85);
}

async function compactStoredAudio(source) {
  var Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Offline) return source;
  var rate = 24000;
  var encoded = await (await fetch(source)).arrayBuffer();
  var originalSize = encoded.byteLength;
  var decoded = await new Offline(1, 1, rate).decodeAudioData(encoded);
  var frames = Math.ceil(decoded.duration * rate);
  if (!frames || frames * 2 + 44 >= originalSize) return source;
  var context = new Offline(1, frames, rate);
  var input = context.createBufferSource();
  input.buffer = decoded;
  input.connect(context.destination);
  input.start();
  var pcm = (await context.startRendering()).getChannelData(0);
  var wav = new ArrayBuffer(44 + pcm.length * 2);
  var view = new DataView(wav);
  view.setUint32(0, 0x52494646);
  view.setUint32(4, wav.byteLength - 8, true);
  view.setUint32(8, 0x57415645);
  view.setUint32(12, 0x666d7420);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461);
  view.setUint32(40, pcm.length * 2, true);
  for (var i = 0; i < pcm.length; i++) {
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  }
  return 'data:audio/wav;base64,' + bufToB64(wav);
}

var dataCompressButton = document.getElementById('dataCompress');
var dataCompressStatus = document.getElementById('dataCompressStatus');

async function previewStorageCompression() {
  var media = new Map();
  var compacted = new Map();
  dataCompressButton.disabled = true;
  dataCompressStatus.hidden = false;
  try {
    STORAGE_MEDIA_HISTORIES.forEach(function(key) {
      JSON.stringify(mphoneStore.load(key, {}), function(_, value) {
        var match = typeof value === 'string' && value.length >= 64 * 1024 && value.match(STORAGE_MEDIA_TYPE);
        if (match) media.set(value, match[1].toLowerCase().startsWith('image/'));
        return value;
      });
    });
    var processed = 0;
    var saved = 0;
    for (var [source, isImage] of media) {
      dataCompressStatus.textContent = '检查附件 ' + (++processed) + ' / ' + media.size;
      try {
        var result = await (isImage ? compactStoredImage(source) : compactStoredAudio(source));
        if (result.length < source.length) {
          compacted.set(source, result);
          saved += source.length - result.length;
        }
      } catch (_) {
        // 浏览器不支持的格式、无法解码的媒体保留原件。
      }
    }
    if (!compacted.size) {
      showToast('没有找到可缩小的本地附件', 'plain');
      return;
    }
    openConfirm('保存压缩后的媒体？', function() {
      var data = storageSnapshot();
      STORAGE_MEDIA_HISTORIES.forEach(function(key) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          data[key] = JSON.parse(JSON.stringify(data[key], function(_, value) {
            return compacted.get(value) || value;
          }));
        }
      });
      restoreFullBackup(data, '媒体已压缩');
    }, { okText: '保存压缩结果', desc: '找到 ' + compacted.size + ' 个可缩小的附件，预计节省约 ' +
      (saved / 1024).toFixed(0) + ' KB。压缩会降低图片分辨率或语音采样率，消息和附件仍可查看或播放。' });
  } catch (error) {
    console.warn('[Mphone] 压缩媒体失败', error);
    showToast('✗ 压缩失败', 'error');
  } finally {
    dataCompressButton.disabled = false;
    dataCompressStatus.hidden = true;
  }
}

dataCompressButton.addEventListener('click', function() {
  openConfirm('压缩图片和语音？', previewStorageCompression, {
    okText: '检查可压缩附件',
    desc: '检查聊天和剧情里保存在本机的图片与语音。确认保存后，仅替换能缩小的附件。'
  });
});
