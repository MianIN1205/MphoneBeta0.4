// 眠花糖机 — 识图与语音：把真实图片 / 音频发给 AI，语音识别转写

// =============================================
// 识图与语音：真实图片 / 音频发给 AI，语音识别转写
// =============================================
// mediaCfg = { vision: 是否发送真实图片, voiceMode: 'text' 转成文字 | 'audio' 发送音频, liveStt: 录音时用手机自带的识别（见 js/chat/voice.js） }
var mediaCfg = Object.assign({ vision: true, voiceMode: 'audio', liveStt: true }, mphoneStore.load('mphone_media_cfg', {}));
var sttCfg   = Object.assign({ url: '', key: '', model: '' }, mphoneStore.load('mphone_stt_cfg', {}));

var visionFallbackForm = {
  url: document.getElementById('visionFallbackUrl'),
  key: document.getElementById('visionFallbackKey'),
  model: document.getElementById('visionFallbackModel')
};
var visionFallbackToggle = document.getElementById('visionFallbackToggle');
var visionFallbackCfg = Object.assign({ url: '', key: '', model: '', enabled: false }, mediaCfg.visionFallback || {});

function paintMediaSummary(id, enabled, model, defaultLabel) {
  var summary = document.getElementById(id);
  summary.classList.toggle('is-enabled', !!enabled);
  summary.textContent = enabled ? '已启用 · ' + (model || defaultLabel) : '未启用';
  summary.title = summary.textContent;
}

function paintImageSummary() {
  document.getElementById('mediaImageSummary').textContent =
    '原图' + (mediaCfg.vision ? '开启' : '关闭') + ' · 副识图' + (visionFallbackCfg.enabled ? '开启' : '关闭');
}

function paintVoiceSummary() {
  document.getElementById('mediaVoiceSummary').textContent =
    (mediaCfg.voiceMode === 'text' ? '转成文字' : '发送音频') + ' · 副模型' + (sttEnabled() ? '开启' : '关闭');
}

function paintVisionFallback() {
  paintImageSummary();
  paintMediaSummary('visionFallbackSummary', visionFallbackCfg.enabled, visionFallbackCfg.model, '未选模型');
  visionFallbackToggle.textContent = visionFallbackCfg.enabled ? '停用' : '启用';
  visionFallbackToggle.setAttribute('aria-pressed', String(!!visionFallbackCfg.enabled));
}
function saveVisionFallback(enabled) {
  Object.keys(visionFallbackForm).forEach(function(field) {
    visionFallbackCfg[field] = visionFallbackForm[field].value.trim();
  });
  visionFallbackCfg.enabled = enabled;
  mediaCfg.visionFallback = visionFallbackCfg;
  mphoneStore.save('mphone_media_cfg', mediaCfg);
  paintVisionFallback();
}
function visionFallbackEndpoint(main) {
  var cfg = visionFallbackCfg;
  var same = !cfg.url || cfg.url.replace(/\/+$/, '') === String(main.url || '').replace(/\/+$/, '');
  return { url: cfg.url || main.url, key: cfg.key || (same ? main.key : ''), model: cfg.model };
}
Object.keys(visionFallbackForm).forEach(function(field) {
  visionFallbackForm[field].value = visionFallbackCfg[field];
  visionFallbackForm[field].addEventListener('change', function() { saveVisionFallback(visionFallbackCfg.enabled); });
});
visionFallbackToggle.addEventListener('click', function() {
  if (!visionFallbackCfg.enabled && !visionFallbackForm.model.value.trim()) {
    showToast('请先填写副识图模型 ID', 'plain');
    return;
  }
  saveVisionFallback(!visionFallbackCfg.enabled);
});
paintVisionFallback();

function fillMediaForm() {
  paintVoiceSummary();
  document.getElementById('mediaVision').checked = mediaCfg.vision;
  document.getElementById('mediaLiveStt').checked = mediaCfg.liveStt !== false;
  document.querySelectorAll('#mediaVoiceRow .pf-radio-btn').forEach(function(b) {
    b.classList.toggle('selected', b.dataset.mode === mediaCfg.voiceMode);
  });
  document.getElementById('sttUrl').value = sttCfg.url;
  document.getElementById('sttKey').value = sttCfg.key;
  document.getElementById('sttModel').value = sttCfg.model;
}
document.getElementById('mediaVision').addEventListener('change', function() {
  mediaCfg.vision = this.checked;
  paintImageSummary();
  mphoneStore.save('mphone_media_cfg', mediaCfg);
});
document.getElementById('mediaLiveStt').addEventListener('change', function() {
  mediaCfg.liveStt = this.checked;
  mphoneStore.save('mphone_media_cfg', mediaCfg);
  if (this.checked && !(window.SpeechRecognition || window.webkitSpeechRecognition)) showToast('这个浏览器不支持录音时转写，语音仍可播放', 'plain');
});
document.querySelectorAll('#mediaVoiceRow .pf-radio-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    mediaCfg.voiceMode = this.dataset.mode;
    mphoneStore.save('mphone_media_cfg', mediaCfg);
    fillMediaForm();
  });
});
var sttToggle = document.getElementById('sttToggle');
var sttPresetPick = document.getElementById('sttPresetPick');
var sttPresetPopup = document.getElementById('sttPresetPopup');
function sttEnabled() {
  return sttCfg.enabled === undefined ? !!(sttCfg.url || sttCfg.key || sttCfg.model) : sttCfg.enabled;
}
function paintSttToggle() {
  paintVoiceSummary();
  paintMediaSummary('sttSummary', sttEnabled(), sttCfg.model, 'whisper-1');
  sttToggle.textContent = sttEnabled() ? '停用' : '启用';
  sttToggle.setAttribute('aria-pressed', String(sttEnabled()));
}
function saveSttForm(enabled) {
  sttCfg = {
    url: document.getElementById('sttUrl').value.trim(),
    key: document.getElementById('sttKey').value.trim(),
    model: document.getElementById('sttModel').value.trim(),
    enabled: enabled
  };
  mphoneStore.save('mphone_stt_cfg', sttCfg);
  paintSttToggle();
}
['sttUrl', 'sttKey', 'sttModel'].forEach(function(id) {
  document.getElementById(id).addEventListener('change', function() { saveSttForm(sttEnabled()); });
});
sttToggle.addEventListener('click', function() { saveSttForm(!sttEnabled()); });
function closeSttPresets() {
  sttPresetPopup.classList.remove('open');
  sttPresetPick.setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', closeSttPresets);
sttPresetPick.addEventListener('click', function(event) {
  event.stopPropagation();
  if (sttPresetPopup.classList.contains('open')) { closeSttPresets(); return; }
  sttCloseModels();
  sttPresetPopup.replaceChildren();
  var presets = apiPresets.filter(function(preset) { return preset && !preset.mealCode && !preset.mealDirectId && preset.url && preset.key; });
  if (!presets.length) { showToast('请先在主 API 保存一个普通预设', 'plain'); return; }
  presets.forEach(function(preset) {
    var item = document.createElement('button');
    item.type = 'button';
    item.className = 'model-popup-item';
    item.textContent = preset.name;
    item.addEventListener('click', function() {
      document.getElementById('sttUrl').value = preset.url;
      document.getElementById('sttKey').value = preset.key;
      document.getElementById('sttModel').value = preset.model || '';
      saveSttForm(sttEnabled());
      closeSttPresets();
    });
    sttPresetPopup.appendChild(item);
  });
  sttPresetPopup.classList.add('open');
  sttPresetPick.setAttribute('aria-expanded', 'true');
  if (typeof ttsPlacePop === 'function') ttsPlacePop(sttPresetPopup, sttPresetPick);
});
function sttFormEndpoint() {
  return sttEndpoint({
    url: document.getElementById('sttUrl').value.trim(),
    key: document.getElementById('sttKey').value.trim(),
    model: document.getElementById('sttModel').value.trim()
  });
}
function sttCloseModels() {
  var pop = document.getElementById('sttModelPopup');
  if (pop) pop.classList.remove('open');
}
document.addEventListener('click', sttCloseModels);
document.getElementById('sttModelRefresh').addEventListener('click', function(e) {
  e.stopPropagation();
  var btn = this;
  if (btn.classList.contains('spinning')) return;
  closeSttPresets();
  var ep = sttFormEndpoint();
  if (!ep.url || !ep.key) { showToast('先填接口地址和密钥。地址空着就用主 API 的', 'plain'); return; }
  if (typeof llmListModels !== 'function') { showToast('现在拉不了模型列表', 'plain'); return; }
  btn.classList.add('spinning');
  llmListModels(ep.url, ep.key).then(function(models) {
    var speech = models.filter(function(id) { return /whisper|sensevoice|paraformer|fun-asr|asr|transcri|tele-speech/i.test(id); });
    var list = speech.length ? speech : models;
    if (!list.length) throw new Error('接口没有返回模型');
    var pop = document.getElementById('sttModelPopup');
    var current = document.getElementById('sttModel').value.trim();
    pop.replaceChildren();
    list.forEach(function(id) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'model-popup-item' + (id === current ? ' selected' : '');
      item.textContent = id;
      item.addEventListener('click', function(ev) {
        ev.stopPropagation();
        document.getElementById('sttModel').value = id;
        saveSttForm(sttEnabled());
        sttCloseModels();
      });
      pop.appendChild(item);
    });
    if (typeof ttsPlacePop === 'function') ttsPlacePop(pop, document.getElementById('sttModel'));
    pop.classList.add('open');
    showToast(speech.length ? '这些是听得见声音的模型，点一个填进去' : '没单独认出语音模型，先列出全部，点一个选用', speech.length ? 'success' : 'plain');
  }).catch(function(err) {
    showToast('没拉到：' + (err && err.message ? err.message : '请求失败'), 'error');
  }).then(function() { btn.classList.remove('spinning'); });
});
document.getElementById('sttModelPopup').addEventListener('click', function(e) { e.stopPropagation(); });
// 测一下：送一小段静音过去，接口有回应（哪怕说没识别出文字）就算连上了
document.getElementById('sttTestBtn').addEventListener('click', function() {
  var hint = document.getElementById('sttTestHint'), btn = this;
  var endpoint = sttFormEndpoint();
  var sr = 16000, n = sr / 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  var w = function(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  var bin = ''; new Uint8Array(buf).forEach(function(x) { bin += String.fromCharCode(x); });
  btn.disabled = true; hint.style.display = ''; hint.textContent = '正在连…';
  var done = function(t, ok) { hint.textContent = t; hint.style.color = ok ? '#4a9a6a' : '#c0586a'; btn.disabled = false; };
  sttTranscribeWhisper('data:audio/wav;base64,' + btoa(bin), endpoint).then(function() { done('✓ 连上了，可以用', true); }, function(err) {
    var msg = String((err && err.message) || err);
    if (/没有识别出文字/.test(msg)) done('✓ 连上了（测试用的是一段静音，所以没有文字），可以用', true);
    else done('✗ 连不上：' + msg.slice(0, 120), false);
  });
});

// 语音识别用的接口：自己填的优先，留空就用主 API
function sttEndpoint(config) {
  config = config || (sttEnabled() ? sttCfg : {});
  var main = getApiCfg();
  var url = config.url || main.url;
  var sameEndpoint = !config.url || String(config.url).replace(/\/+$/, '') === String(main.url || '').replace(/\/+$/, '');
  return { url: url, key: config.key || (sameEndpoint ? main.key : ''), model: config.model || 'whisper-1' };
}
function sttReady() { var e = sttEndpoint(); return !!(e.url && e.key); }

// 使用独立语音识别地址或密钥时，录音只发给这套配置。
function sttTranscribe(src) {
  var separate = sttEnabled() && !!(sttCfg.url || sttCfg.key);
  return sttTranscribeWhisper(src).catch(function(err) {
    if (separate) throw err;
    var main = getApiCfg();
    if (!main.url || !main.key || !main.model) throw err;
    return sttTranscribeByChat(src).catch(function() { throw err; });
  });
}
function sttTranscribeByChat(src) {
  return llmRequest([{ role: 'user', content: [
    { type: 'text', text: '请把这段语音逐字转写成文字，只输出转写结果，不要加任何说明。听不清就输出「（听不清）」。' },
    { type: 'input_audio', _voiceSrc: src }
  ] }], { stream: false, keepMedia: true, temperature: 0 }).then(function(text) {
    text = String(text || '').trim();
    if (!text) throw new Error('没有识别出文字');
    return text;
  });
}
function sttTranscribeWhisper(src, endpoint) {
  var e = endpoint || sttEndpoint();
  if (!e.url || !e.key) return Promise.reject(new Error('请先配置语音识别接口或主 API'));
  var type = (String(src).match(/^data:([^;,]+)/) || [])[1] || 'audio/webm';
  var ext = /mp4|m4a|aac/.test(type) ? 'm4a' : /mpeg|mp3/.test(type) ? 'mp3' : /wav/.test(type) ? 'wav' : /ogg/.test(type) ? 'ogg' : 'webm';
  var form = new FormData();
  form.append('file', new Blob([dataUrlToBytes(src)], { type: type }), 'voice.' + ext);
  form.append('model', e.model);
  return fetch(e.url.replace(/\/$/, '') + '/audio/transcriptions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + e.key },
    body: form
  }).then(function(res) {
    if (!res.ok) return apiError(res);
    return res.json().then(function(j) {
      var text = String((j && j.text) || '').trim();
      if (!text) throw new Error('没有识别出文字');
      return text;
    });
  });
}

// 录音 → 16kHz 单声道 WAV（base64），供「发送音频」使用；结果缓存，同一段录音只转一次
var wavCache = {};
function voiceToWavBase64(src) {
  if (wavCache[src]) return Promise.resolve(wavCache[src]);
  return decodeAudioBytes(dataUrlToBytes(src)).then(function(buf) {
    var RATE = 16000;
    var Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var len = Math.max(1, Math.ceil(buf.duration * RATE));
    var off = new Offline(1, len, RATE);
    var node = off.createBufferSource();
    node.buffer = buf;
    node.connect(off.destination);
    node.start(0);
    return off.startRendering();
  }).then(function(rendered) {
    var pcm = rendered.getChannelData(0);
    var bytes = new Uint8Array(44 + pcm.length * 2);
    var v = new DataView(bytes.buffer);
    var w = function(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE');
    w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    for (var i = 0; i < pcm.length; i++) {
      var s = Math.max(-1, Math.min(1, pcm[i]));
      v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    var bin = '';
    for (var j = 0; j < bytes.length; j += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(j, j + 0x8000));
    wavCache[src] = btoa(bin);
    return wavCache[src];
  });
}

// 发送前把消息里的录音占位换成真正的音频数据
function resolveMediaParts(msgs, onVoiceNotes) {
  var jobs = [], sent = new Set(), labeled = new Set();
  msgs.forEach(function(msg) {
    if (!Array.isArray(msg.content)) return;
    msg.content.forEach(function(part, i) {
      if (part.type !== 'input_audio' || !part._voiceSrc) return;
      jobs.push(voiceToWavBase64(part._voiceSrc).then(function(b64) {
        var audio = { type: 'input_audio', input_audio: { data: b64, format: 'wav' } };
        if (part._voiceNoteId && onVoiceNotes) {
          sent.add(part._voiceNoteId);
          labeled.add(msg);
          msg.content[i] = [{ type: 'text', text: '下一段原音的转写编号：' + part._voiceNoteId }, audio];
        } else msg.content[i] = audio;
      }, function() {
        msg.content[i] = { type: 'text', text: voiceTextForAI(part._transcript, part._transcriptStatus) };
      }));
    });
  });
  return Promise.all(jobs).then(function() {
    labeled.forEach(function(msg) { msg.content = msg.content.flat(); });
    if (onVoiceNotes) onVoiceNotes(sent);
    return msgs;
  });
}

// ---------- 测试：当前模型能不能真的看到图片、听到语音 ----------
// 识图和语音测试都用随机答案，确认模型实际识别出了附件内容。
function mediaTestResult(text, ok) {
  var el = document.getElementById('mediaTestResult');
  el.textContent = text;
  el.style.color = ok === true ? '#4f9a6a' : ok === false ? '#c0506a' : '';
}
function mediaTestAsk(messages, cfg, stream) {
  // 测试时原样发送图片 / 音频，不自动换成文字
  return llmRequest(messages, { stream: !!stream, cfg: cfg, keepMedia: true, temperature: 0 })
    .then(function(text) { return String(text || '').trim(); });
}
function mediaTestNumberMatches(reply, expected) {
  // 引用标记可能由接口在模型答案末尾附加。去掉后仍要求只有一个数字答案。
  var answer = reply.normalize('NFKC').replace(/(?:\s*\[cite:\s*\d+(?:\s*,\s*\d+)*\s*\])+\s*$/i, '').trim();
  return answer === String(expected);
}
document.getElementById('visionFallbackTest').addEventListener('click', function() {
  saveVisionFallback(visionFallbackCfg.enabled);
  mediaTestImage(false, visionFallbackEndpoint(readDraftApiConfig()), function(text, ok) {
    var el = document.getElementById('visionFallbackResult');
    el.hidden = false;
    el.textContent = text;
    el.style.color = ok === true ? '#4f9a6a' : ok === false ? '#c0506a' : '';
  });
});
function mediaTestImage(asChat, testCfg, result) {
  var cfg = testCfg || readDraftApiConfig();
  result = result || mediaTestResult;
  var code = String(Math.floor(1000 + Math.random() * 9000));
  var c = document.createElement('canvas');
  c.width = 320; c.height = 160;
  var x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 160);
  x.fillStyle = '#222'; x.font = 'bold 72px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(code, 160, 80);
  var label = testCfg ? '副识图' : asChat ? '聊天发图' : '识图';
  var question = '图片里写的是什么数字？只回答数字。';
  var src = asChat ? c.toDataURL('image/jpeg', 0.85) : c.toDataURL('image/png');
  var messages = asChat
    ? [{ role: 'user', content: msgContentForAI({ role: 'user', imgSrc: src }, true, null) }, { role: 'user', content: question }]
    : [{ role: 'user', content: [{ type: 'text', text: question }, { type: 'image_url', image_url: { url: src } }] }];
  result('正在测试' + label + '…');
  mediaTestAsk(messages, cfg, asChat).then(function(reply) {
    var ok = mediaTestNumberMatches(reply, code);
    if (ok) llmRememberMedia(cfg, { image: true });
    result((ok ? '✓ ' + label + '正常' : '✗ ' + label + '测试未通过') +
      '：图里是 ' + code + '，模型回答「' + reply.slice(0, 40) + '」', ok);
  }, function(err) { result('✗ ' + label + '请求失败：' + err.message, false); });
}
document.getElementById('mediaTestImgBtn').addEventListener('click', function() { mediaTestImage(false); });
document.getElementById('mediaClearBtn').addEventListener('click', function() {
  llmClearMediaSupport();
  mediaTestResult('✓ 已重置媒体检测记录，下次发送时重新检测。', true);
});
document.getElementById('mediaTestAudioBtn').addEventListener('click', function() {
  var cfg = readDraftApiConfig();
  if (llmProvider(cfg) === 'anthropic') return mediaTestResult('当前接入方式只能用文字传递语音内容。', false);
  // 随机 2～5 声 880Hz 的「嘟」，16kHz 单声道 WAV
  var count = 2 + Math.floor(Math.random() * 4);
  var rate = 16000, n = Math.ceil(rate * count * 0.6), pcm = new Int16Array(n);
  for (var i = 0; i < n; i++) {
    var t = i / rate, k = Math.floor(t / 0.6), inBeep = (t - k * 0.6) < 0.3;
    pcm[i] = inBeep ? Math.round(Math.sin(2 * Math.PI * 880 * t) * 12000) : 0;
  }
  var bytes = new Uint8Array(44 + n * 2), v = new DataView(bytes.buffer);
  var w = function(o, s) { for (var j = 0; j < s.length; j++) v.setUint8(o + j, s.charCodeAt(j)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (var q = 0; q < n; q++) v.setInt16(44 + q * 2, pcm[q], true);
  var bin = '';
  for (var p = 0; p < bytes.length; p += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(p, p + 0x8000));
  mediaTestResult('正在测试语音…');
  mediaTestAsk([{ role: 'user', content: [
    { type: 'text', text: '这段音频里一共有几声「嘟」的提示音？只回答一个阿拉伯数字。' },
    { type: 'input_audio', input_audio: { data: btoa(bin), format: 'wav' } }
  ] }], cfg).then(function(reply) {
    var ok = mediaTestNumberMatches(reply, count);
    if (ok) llmRememberMedia(cfg, { audio: true });
    mediaTestResult(ok ? '✓ 语音正常：模型听到了 ' + count + ' 声'
                       : '✗ 语音测试未通过：应为 ' + count + ' 声，模型回答「' + reply.slice(0, 40) + '」', ok);
  }, function(err) { mediaTestResult('✗ 语音请求失败：' + err.message, false); });
});

fillMediaForm();
paintSttToggle();
