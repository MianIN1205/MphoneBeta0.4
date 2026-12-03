// 格式与 0.1 互通。V1 存 localStorage 原始文本，V2 存已经解析的值。
var BACKUP_META_KEY = 'mphone_backup_meta';

function backupJson(light) {
  var data = Object.create(null);
  mphoneStore.keys().forEach(function(k) {
    if (k !== BACKUP_META_KEY) data[k] = mphoneStore.load(k, null);
  });
  return stringifyBackup({ app: 'mphone', version: 2, data: data }, light,
    [data.mphone_chat_histories, data.mphone_drama_histories]);
}

function stringifyBackup(data, light, histories) {
  if (!light) return JSON.stringify(data);
  var scoped = new WeakSet(histories.filter(function(history) { return history && typeof history === 'object'; }));
  return JSON.stringify(data, function(key, value) {
    if (!scoped.has(this) && !scoped.has(value)) return value;
    var trimmed = backupTextOnly(key, value);
    if (trimmed && typeof trimmed === 'object') scoped.add(trimmed);
    return trimmed;
  });
}

function backupEmbeddedFile(value) {
  return typeof value === 'string' && /^data:(?:image|audio|video|application)\//i.test(value);
}

function backupTextOnly(key, value) {
  if (backupEmbeddedFile(value)) return undefined;
  if (Array.isArray(value)) {
    return value.filter(function(item) { return !backupEmbeddedFile(item) && !(item && backupEmbeddedFile(item.src) && key === 'images'); });
  }
  if (backupRecord(value) && (value.role === 'user' || value.role === 'assistant')) {
    var out = Object.assign({}, value);
    if (out.voice && backupEmbeddedFile(out.voice.src)) {
      out.content = out.transcript || out.content || '[语音原件未备份]';
      delete out.voice;
    }
    var photos = Array.isArray(out.images) ? out.images : [];
    var localPhotos = photos.filter(function(photo) { return backupEmbeddedFile(photo) || (photo && backupEmbeddedFile(photo.src)); });
    if ((backupEmbeddedFile(out.imgSrc) || (photos.length && localPhotos.length === photos.length)) && !out.content) {
      out.content = out.textImg || '[图片原件未备份]';
    }
    return out;
  }
  return value;
}

var BACKUP_SECTION_KEYS = {
  chat: ['mphone_chat_histories', 'mphone_drama_histories'],
  memory: ['mphone_memories', 'mphone_mem_milestones', 'mphone_mem_know', 'mphone_mem_fading'],
  roles: ['mphone_chars'],
  api: ['mphone_api_presets']
};

var BACKUP_SECTION_LABELS = { chat: '聊天记录', memory: '记忆', roles: '角色', api: 'API预设' };

function backupSectionIsList(section) { return section === 'roles' || section === 'api'; }

function backupSectionJson(section, charId) {
  var data = Object.create(null);
  BACKUP_SECTION_KEYS[section].forEach(function(key) {
    var records = mphoneStore.load(key, {});
    if (backupSectionIsList(section)) {
      data[key] = Array.isArray(records) ? records : [];
      return;
    }
    if (!backupRecord(records)) records = {};
    var scoped = Object.create(null);
    if (charId && Object.prototype.hasOwnProperty.call(records, charId)) scoped[charId] = records[charId];
    data[key] = charId ? scoped : records;
  });
  return JSON.stringify({ app: 'mphone', type: 'section', version: 2, section: section, charId: charId || undefined, data: data });
}

function exportBackupSection(section, char) {
  var name = backupFileName('json', char && (char.charAlias || char.charName || '未命名'));
  var label = BACKUP_SECTION_LABELS[section];
  name = name.replace(/\.json$/, '_' + label + '.json');
  return offerBackupFile({ blob: new Blob([backupSectionJson(section, char && char.id)], { type: 'application/json' }), name: name }, false);
}

function chooseBackupFormat(onChoose, char) {
  openConfirm('选择导出范围', function() { chooseFullBackupFormat(onChoose); }, {
    desc: '可以备份全部内容，或单独导出聊天记录和记忆。',
    okText: '全部内容',
    alt: '单独导出',
    onAlt: function() {
      openConfirm('单独导出', function() { exportBackupSection('chat', char); }, {
        desc: '聊天记录包含聊天和剧情消息。记忆包含记忆条目与记忆区的整理摘要。恢复时只覆盖对应分区的记录。',
        okText: '仅聊天记录',
        alt: '仅记忆',
        onAlt: function() { exportBackupSection('memory', char); }
      });
    }
  });
}

function chooseFullBackupFormat(onChoose) {
  openConfirm('选择备份方式', function() { onChoose(false); }, {
    desc: '完整版保留图片和原音，语音多时文件会更大，恢复后还能播放。轻量版保留美化、历史文字和已有转写，省略聊天和剧情中的本地附件原件。',
    okText: typeof CompressionStream === 'function' ? '完整打包版' : '完整版',
    alt: '轻量版',
    onAlt: function() { onChoose(true); }
  });
}

async function makeBackupFile(json, light, charName, compress) {
  var blob = new Blob([json], { type: 'application/json' });
  var name = backupFileName('json', charName);
  if (light) name = name.replace(/\.json$/, '_轻量版.json');
  if (!light && compress !== false && typeof CompressionStream === 'function') {
    var packed = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
    blob = packed.slice(0, packed.size, 'application/gzip');
    name += '.gz';
  }
  return { blob: blob, name: name };
}

function backupFileName(ext, charName) {
  var now = new Date();
  var date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
  var name = charName
    ? String(charName).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim() + '角色备份'
    : 'mphone完整备份';
  return name + '_' + date + '.' + ext;
}

function backupRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseFullBackup(text) {
  var parsed = JSON.parse(text);
  if (!parsed || parsed.app !== 'mphone' || (parsed.type === 'char' || parsed.type === 'section' || parsed.type === 'appearance') || !backupRecord(parsed.data)) {
    throw new Error('文件格式不正确');
  }
  var data = Object.create(null);
  Object.keys(parsed.data).forEach(function(k) {
    if (k.indexOf('mphone_') !== 0) return;
    var value = parsed.data[k];
    if (parsed.version !== 2 && typeof value === 'string') {
      try { value = JSON.parse(value); } catch (_) {}
    }
    data[k] = value;
  });
  if (Object.keys(parsed.data).length && !Object.keys(data).length) throw new Error('备份里没有眠花糖机数据');
  return data;
}

function parseSectionBackup(text) {
  var parsed = JSON.parse(text);
  if (!parsed || parsed.type !== 'section') return null;
  if (parsed.app !== 'mphone' || parsed.version !== 2 || !Object.prototype.hasOwnProperty.call(BACKUP_SECTION_KEYS, parsed.section) ||
      !backupRecord(parsed.data) || (parsed.charId != null && typeof parsed.charId !== 'string')) throw new Error('分区备份格式不正确');
  var keys = BACKUP_SECTION_KEYS[parsed.section];
  if (Object.keys(parsed.data).some(function(key) { return !keys.includes(key); })) throw new Error('备份包含其他分区的数据');
  keys.forEach(function(key) {
    var records = parsed.data[key];
    if (backupSectionIsList(parsed.section)) {
      var valid = Array.isArray(records) && records.every(function(item) {
        return backupRecord(item) && (parsed.section !== 'roles' || (typeof item.id === 'string' && item.id));
      });
      if (parsed.charId || !valid) throw new Error('备份记录格式不正确');
      return;
    }
    if (!backupRecord(records)) throw new Error('备份缺少记录');
    var summary = key === 'mphone_mem_milestones' || key === 'mphone_mem_know';
    Object.keys(records).forEach(function(id) {
      var value = records[id];
      if ((parsed.charId && id !== parsed.charId) ||
          (summary ? !backupRecord(value) : !Array.isArray(value) || !value.every(backupRecord))) throw new Error('备份记录格式不正确');
    });
  });
  return parsed;
}

function applyBackupSection(section, targetId) {
  var snapshot = Object.create(null);
  mphoneStore.keys().forEach(function(key) { snapshot[key] = mphoneStore.load(key, null); });
  if (backupSectionIsList(section.section)) {
    var listKey = BACKUP_SECTION_KEYS[section.section][0];
    var list = Array.isArray(snapshot[listKey]) ? snapshot[listKey].slice() : [];
    if (section.section === 'roles') {
      var byId = new Map(list.map(function(role, i) { return [role.id, i]; }));
      section.data[listKey].forEach(function(role) {
        if (!byId.has(role.id)) { byId.set(role.id, list.length); list.push(role); }
        else list[byId.get(role.id)] = role;
      });
    } else {
      var seen = new Set(list.map(function(preset) { return JSON.stringify(preset); }));
      section.data[listKey].forEach(function(preset) {
        var item = JSON.stringify(preset);
        if (!seen.has(item)) { seen.add(item); list.push(preset); }
      });
    }
    snapshot[listKey] = list;
    return snapshot;
  }
  var known = new Set(charList.map(function(char) { return char.id; }));
  var count = 0;
  BACKUP_SECTION_KEYS[section.section].forEach(function(key) {
    var incoming = section.data[key];
    var records = Object.assign(Object.create(null), snapshot[key]);
    if (targetId) {
      if (!known.has(targetId)) return;
      if (Object.prototype.hasOwnProperty.call(incoming, section.charId)) records[targetId] = incoming[section.charId];
      else delete records[targetId];
      count++;
    } else {
      Object.keys(incoming).forEach(function(id) {
        if (known.has(id)) { records[id] = incoming[id]; count++; }
      });
    }
    snapshot[key] = records;
  });
  return count ? snapshot : null;
}

function confirmBackupSection(section, targetId) {
  if (targetId && !section.charId) { showToast('请在设置中恢复整机分区备份', 'error'); return; }
  var label = BACKUP_SECTION_LABELS[section.section];
  var listDescription = section.section === 'roles' ? '按角色 ID 更新已有角色资料，并加入新角色。' :
    section.section === 'api' ? '将未收录的预设加入现有列表。' : '';
  var target = targetId && charList.find(function(char) { return char.id === targetId; });
  var scope = target ? '当前角色「' + (target.charAlias || target.charName || '未命名') + '」' : '角色 ID 与备份一致的聊天';
  openConfirm('恢复' + label + '？', function() {
    var updated = applyBackupSection(section, targetId);
    if (updated) restoreFullBackup(updated, '已恢复' + label);
    else showToast('备份里没有与当前小手机匹配的角色记录', 'error');
  }, { desc: listDescription || '将覆盖' + scope + '中对应的' + label + '。其他资料会保留。', okText: '确认恢复' });
}

function confirmFullBackup(data, source, onRestore) {
  var roles = Array.isArray(data.mphone_chars) ? data.mphone_chars.filter(backupRecord) : [];
  var names = roles.slice(0, 6).map(function(role) {
    return String(role.charAlias || role.charName || '未命名').trim().slice(0, 22) || '未命名';
  });
  if (roles.length > names.length) names.push('等');
  function countEntries(key) {
    if (!backupRecord(data[key])) return 0;
    return Object.keys(data[key]).reduce(function(total, id) {
      return total + (Array.isArray(data[key][id]) ? data[key][id].length : 0);
    }, 0);
  }
  var desc = (source ? String(source).slice(0, 110) + '\n' : '') +
    '角色 ' + roles.length + ' 个' + (names.length ? ' · ' + names.join('、') : '') + '\n' +
    '聊天 ' + countEntries('mphone_chat_histories') + ' 条 · 剧情 ' + countEntries('mphone_drama_histories') +
    ' 条 · 记忆 ' + countEntries('mphone_memories') + ' 条' +
    '\n恢复会覆盖当前小手机中的聊天、角色、记忆和设置。';
  openConfirm('恢复整机备份？', onRestore, { desc: desc, okText: '确认恢复' });
}

function restoreFullBackup(data, successText) {
  return mphoneStore.replaceAll(data).then(function() {
    showToast('✓ ' + successText + '，正在刷新', 'success');
    setTimeout(function() { location.reload(); }, 800);
  }, function(err) {
    console.error('[Mphone] 备份恢复失败', err);
    showToast('✗ 恢复失败，请确认存储空间充足后重试', 'error');
  });
}

async function readBackupText(file) {
  var header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (header[0] !== 0x1f || header[1] !== 0x8b) return file.text();
  if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器无法解压备份');
  return new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
