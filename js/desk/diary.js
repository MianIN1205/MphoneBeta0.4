// 眠花糖机 — 日记：角色写今天的日记，每天定时写并记成长期记忆

// =============================================
// 日记：角色以第一人称写今天的日记（参考最近的聊天和动态）
// =============================================
var diaries = mphoneStore.load('mphone_diaries', []);   // [{ id, charId, time, title, text }]
var diaryCharId = '';
var diaryReading = null;

var DIARY_MARKS = { '斜写': 'slant', '手写': 'hand', '划掉': 'strike', '圈': 'circle', '加粗': 'bold', '下划线': 'underline' };
var DIARY_INKS = { '黑': '#51453d', '蓝': '#485c76', '红': '#92564f', '铅笔': '#777069' };
var DIARY_SERIF = '"Songti SC", "Noto Serif CJK SC", SimSun, serif';
var DIARY_HAND = '"Kaiti SC", "STKaiti", KaiTi, "DFKai-SB", cursive';

function diaryRuns(text) {
  var source = String(text || '').replace(/\r\n?/g, '\n');
  var pattern = /\[\[(斜写|手写|划掉|圈|加粗|下划线)(?:[·・](黑|蓝|红|铅笔))?[:：]([^\[\]\n]+)\]\]/g;
  var runs = [], offset = 0;
  for (var match of source.matchAll(pattern)) {
    if (match.index > offset) runs.push({ text: source.slice(offset, match.index) });
    runs.push({ text: match[3], mark: DIARY_MARKS[match[1]], color: DIARY_INKS[match[2]] });
    offset = match.index + match[0].length;
  }
  if (offset < source.length) runs.push({ text: source.slice(offset) });
  return runs;
}
function diaryPlain(text) {
  return diaryRuns(text).map(function(run) { return run.text; }).join('');
}
function renderDiaryWriting(box, text) {
  box.replaceChildren();
  diaryRuns(text).forEach(function(run) {
    if (!run.mark) { box.append(document.createTextNode(run.text)); return; }
    var span = document.createElement('span');
    span.className = 'diary-ink-' + run.mark;
    span.textContent = run.text;
    if (run.color) span.style.color = run.color;
    box.append(span);
  });
}

function diaryFont(run) {
  var style = run.mark === 'bold' ? 'bold ' : run.mark === 'slant' ? 'italic ' : '';
  return style + '17px ' + (run.mark === 'hand' ? DIARY_HAND : DIARY_SERIF);
}
function diaryPageLines(ctx, text, max) {
  var lines = [[]], width = 0;
  diaryRuns(text).forEach(function(run) {
    ctx.font = diaryFont(run);
    for (var ch of run.text) {
      if (ch === '\n') { lines.push([]); width = 0; continue; }
      var size = ctx.measureText(ch).width;
      if (width && width + size > max && !/^[，。！？；：、）》】」』”’…]$/.test(ch)) {
        lines.push([]);
        width = 0;
      }
      var line = lines[lines.length - 1], last = line[line.length - 1];
      if (last && last.run === run) { last.text += ch; last.width += size; }
      else line.push({ run: run, text: ch, width: size });
      width += size;
    }
  });
  return lines;
}
function drawDiaryLine(ctx, line, x, y) {
  line.forEach(function(part) {
    var mark = part.run.mark;
    ctx.font = diaryFont(part.run);
    ctx.fillStyle = part.run.color || '#51453d';
    ctx.fillText(part.text, x, y);
    if (mark === 'strike' || mark === 'underline' || mark === 'circle') {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = .85;
      ctx.beginPath();
      if (mark === 'circle') ctx.ellipse(x + part.width / 2, y + 10, part.width / 2 + 3, 11, -.025, 0, Math.PI * 2);
      else {
        var h = mark === 'strike' ? 10 : 22;
        ctx.moveTo(x, y + h + .65);
        ctx.quadraticCurveTo(x + part.width / 2, y + h - .85, x + part.width, y + h);
      }
      ctx.stroke();
    }
    x += part.width;
  });
}

function renderDiaryChars() {
  var row = document.getElementById('diaryCharRow');
  row.innerHTML = '';
  if (!charList.some(function(c) { return c.id === diaryCharId; })) diaryCharId = charList[0] ? charList[0].id : '';
  charList.forEach(function(c) { if (c.isGroup) return;   // 群聊不算
    var chip = document.createElement('span');
    chip.className = 'feed-visible-chip' + (c.id === diaryCharId ? ' on' : '');
    chip.textContent = c.charAlias || c.charName || '未命名';
    chip.addEventListener('click', function() { diaryCharId = c.id; renderDiaryChars(); renderDiaries(); });
    row.appendChild(chip);
  });
}
function renderDiaries() {
  var box = document.getElementById('diaryList');
  box.innerHTML = '';
  var mine = diaries.filter(function(d) { return d.charId === diaryCharId; }).sort(function(a, b) { return b.time - a.time; });
  if (!mine.length) {
    box.innerHTML = '<div class="auto-hint desk-empty">TA 还没有写过日记</div>';
    return;
  }
  mine.forEach(function(d) {
    var card = document.createElement('div');
    card.className = 'diary-card';
    var date = document.createElement('div');
    date.className = 'diary-date';
    date.textContent = deskDateText(d.time);
    var title = document.createElement('div');
    title.className = 'diary-title';
    title.textContent = d.title;
    var pre = document.createElement('div');
    pre.className = 'diary-preview';
    pre.textContent = diaryPlain(d.text);
    card.appendChild(date);
    card.appendChild(title);
    card.appendChild(pre);
    card.addEventListener('click', function() { openDiary(d); });
    box.appendChild(card);
  });
}
var diaryReadOverlay = document.getElementById('diaryReadOverlay');
var diaryDelBtn = document.getElementById('diaryReadDel');
function openDiary(d) {
  diaryReading = d;
  var c = charList[findCharIdx(d.charId)] || {};
  document.getElementById('diaryReadTitle').textContent = d.title;
  document.getElementById('diaryReadMeta').textContent = (c.charAlias || c.charName || '') + ' · ' + deskDateText(d.time);
  renderDiaryWriting(document.getElementById('diaryReadText'), d.text);
  diaryDelBtn.textContent = '删除';
  diaryReadOverlay.classList.add('open');
}
document.getElementById('diaryReadClose').addEventListener('click', function() { diaryReadOverlay.classList.remove('open'); });
closeOnBackdrop(diaryReadOverlay);
document.getElementById('diaryReadExport').addEventListener('click', function() {
  if (!diaryReading) return;
  var name = String(diaryReading.title || '日记').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 80);
  var text = [diaryReading.title, document.getElementById('diaryReadMeta').textContent, '', diaryPlain(diaryReading.text)].join('\n');
  shareOrDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), name + '.txt');
});
function makeDiaryImage(diary, author) {
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext('2d');
  var width = 390, margin = 36, measure = width - margin * 2;
  var serif = DIARY_SERIF;
  var date = new Date(diary.time);
  var heading = date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日';
  if (author) heading += '  ·  ' + author;
  ctx.font = 'bold 29px ' + serif;
  var title = shotWrap(ctx, diary.title || '日记', measure);
  ctx.font = '13px ' + SHOT_FONT;
  var meta = shotWrap(ctx, heading, measure);
  var lines = diaryPageLines(ctx, String(diary.text || '').trim(), measure);
  var bodyHeight = lines.reduce(function(sum, line) { return sum + (line.length ? 30 : 15); }, 0);
  var height = Math.max(535, 128 + title.length * 38 + meta.length * 20 + bodyHeight);
  var scale = Math.min(3, 7600 / height);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  var wash = ctx.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, '#faf6ee');
  wash.addColorStop(.56, '#f7f2e9');
  wash.addColorStop(1, '#f3ede2');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  var grain = document.createElement('canvas');
  grain.width = grain.height = 96;
  var ink = grain.getContext('2d'), seed = 64291;
  for (var i = 0; i < 680; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    var x = seed % 96, y = (seed >>> 11) % 96;
    ink.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,.19)' : 'rgba(106,84,61,.052)';
    ink.fillRect(x, y, i % 7 ? .65 : 2.1, .45);
  }
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#ded3c4';
  ctx.strokeRect(14.5, 14.5, width - 29, height - 29);
  ctx.textBaseline = 'top';
  var yPos = 45;
  ctx.fillStyle = '#42352e';
  ctx.font = 'bold 29px ' + serif;
  title.forEach(function(line) { ctx.fillText(line, margin, yPos); yPos += 38; });
  ctx.strokeStyle = '#d7caba';
  ctx.beginPath();
  ctx.moveTo(margin, yPos + 1.5);
  ctx.lineTo(width - margin, yPos + 1.5);
  ctx.stroke();
  yPos += 20;
  lines.forEach(function(line) {
    drawDiaryLine(ctx, line, margin, yPos);
    yPos += line.length ? 30 : 15;
  });
  ctx.font = '13px ' + SHOT_FONT;
  ctx.fillStyle = '#7b695c';
  ctx.textAlign = 'right';
  var signY = height - 34 - meta.length * 20;
  meta.forEach(function(line, i) { ctx.fillText(line, width - margin, signY + i * 20); });
  return canvas.toDataURL('image/png');
}

document.getElementById('diaryReadImage').addEventListener('click', function() {
  if (!diaryReading) return;
  try {
    var char = charList[findCharIdx(diaryReading.charId)] || {};
    var name = char.charName || char.charAlias || '';
    openImgViewer(makeDiaryImage(diaryReading, name), { source: diaryReading.title || '日记', author: name, noFav: true });
  } catch (err) {
    console.warn('[Mphone] 生成日记图片失败', err);
    showToast('✗ 日记图片生成失败', 'error');
  }
});

// 删除要点两次，免得误删
diaryDelBtn.addEventListener('click', function() {
  if (this.textContent !== '确认删除') { this.textContent = '确认删除'; return; }
  diaries = diaries.filter(function(x) { return x !== diaryReading; });
  mphoneStore.save('mphone_diaries', diaries);
  diaryReadOverlay.classList.remove('open');
  renderDiaries();
});

// 让角色写一篇今天的日记，存进「日记」；日记里藏一句当天的要点，记成一条长期记忆（来源「日记」）
function writeCharDiary(idx) {
  var char = charList[idx], name = char.charAlias || char.charName || '角色';
  var msgs = charContextMsgs(idx).concat([activityAsk(
    '【写日记】现在是 ' + nowText(char) + '。请你以「' + name + '」的身份，用第一人称写一篇今天的私人日记：可以写今天发生的事、和用户的聊天、心情和没说出口的想法，200～400 字。' +
    '日记是写给自己看的，可以比聊天时更坦白，但还是你自己的口吻和用词，分几段写。' +
    '第一行只写日记标题（不超过 12 个字，不加书名号和「标题」二字），然后空一行写正文。只输出日记本身。' +
    '笔迹按你的习惯和手边的笔来写。可以通篇普通书写，也可以在少量短语上使用标记：[[斜写:文字]]、[[手写:文字]]、[[划掉:文字]]、[[圈:文字]]、[[加粗:文字]]、[[下划线:文字]]。' +
    '如果确实换了笔，可在标记名后加 ·黑、·蓝、·红或·铅笔，例如 [[圈·蓝:文字]]。标记只用在正文、不能嵌套、不能跨行，也不用为了展示样式用遍它们。' +
    '日记写完后另起一行写 <要点>用一句话概括今天最值得记住的事（30 字以内）</要点>，这一行不会出现在日记里。'
  )]);
  return callApiOnce(msgs, char).then(function(text) {
    var point = '';
    text = String(text).replace(/<要点>([\s\S]*?)<\/要点>/g, function(_, s) { point = s.replace(/\s+/g, ' ').trim(); return ''; });
    var lines = memExtractTags(char, text).replace(/\r/g, '').split('\n');
    var title = stripQuotes(lines.shift().replace(/^(标题|题目)[:：]\s*/, '').replace(/^[#《「\s]+|[》」\s]+$/g, '')) || '无题';
    var body = lines.join('\n').trim() || title;
    var d = { id: 'dy' + Date.now().toString(36), charId: char.id, time: Date.now(), title: title.slice(0, 24), text: body };
    diaries.push(d);
    mphoneStore.save('mphone_diaries', diaries);
    var cfg = memCfgOf(char), day = new Date(d.time);
    if (point && cfg.on && cfg.write && cfg.types.long) {
      memAdd(char, { type: 'long', text: (day.getMonth() + 1) + '月' + day.getDate() + '日的日记：' + point, source: 'diary' });
    }
    if (typeof memMaybeKnow === 'function') memMaybeKnow(char, true);   // 写日记时顺带整理「TA 知道的你」（一天最多一次）
    return d;
  });
}

var diaryWriteBtn = document.getElementById('diaryWriteBtn');
diaryWriteBtn.addEventListener('click', function() {
  var idx = findCharIdx(diaryCharId);
  if (idx < 0 || diaryWriteBtn.disabled) return;
  var char = charList[idx], name = char.charAlias || char.charName || '角色';
  diaryWriteBtn.disabled = true;
  diaryWriteBtn.textContent = name + ' 正在写…';
  writeCharDiary(idx).then(function(d) {
    renderDiaries();
    openDiary(d);
  }).catch(function(err) {
    showToast('✗ 没写成：' + err.message, 'error');
  }).then(function() {
    diaryWriteBtn.disabled = false;
    diaryWriteBtn.textContent = '让 TA 写今天的日记';
  });
});

// 每天定时写日记（角色设置「扩展」页）：到点就写；错过的时间打开后补写当天的一篇（不补前几天的）。只在小手机开着时运行
var diaryAutoDone = mphoneStore.load('mphone_diary_auto', {});   // 角色id → 写过的时段 ['2026-10-25 21:30', …]
var diaryAutoBusy = false;
var diaryAutoRetry = {};   // 角色id → 失败后下次再试的时间
function diaryDayKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function diaryTick() {
  if (diaryAutoBusy || !charList.length) return;
  var api = getApiCfg();
  if (!api.url || !api.key || !api.model) return;
  var now = new Date(), day = diaryDayKey(now);
  for (var i = 0; i < charList.length; i++) {
    var c = charList[i], cfg = Object.assign({}, DEFAULT_DIARY_CFG, c.diaryCfg || {});
    if (c.isGroup || !cfg.on || !c.id || (diaryAutoRetry[c.id] || 0) > Date.now()) continue;
    var done = diaryAutoDone[c.id] || [];
    // 今天已经到点、还没写过的时段；同时错过两个只写一篇
    var due = (cfg.times || []).filter(function(t) { return /^\d{1,2}:\d{2}$/.test(t || ''); }).map(function(t) {
      return day + ' ' + t.padStart(5, '0');
    }).filter(function(k) { return now >= new Date(k.replace(' ', 'T')) && done.indexOf(k) < 0; });
    if (!due.length) continue;
    diaryAutoBusy = true;
    (function(char, keys) {
      writeCharDiary(findCharIdx(char.id)).then(function() {
        diaryAutoDone[char.id] = (diaryAutoDone[char.id] || []).concat(keys).slice(-10);
        mphoneStore.save('mphone_diary_auto', diaryAutoDone);
        if (document.getElementById('appDiary').classList.contains('active') && diaryCharId === char.id) renderDiaries();
      }).catch(function(err) {
        console.warn('[Mphone] 自动写日记失败:', err);
        diaryAutoRetry[char.id] = Date.now() + 30 * 60000;
      }).then(function() { diaryAutoBusy = false; });
    })(c, due);
    return;   // 一次只写一篇，下一分钟再看别的角色
  }
}
setInterval(diaryTick, 60000);
onMphoneReady(function() { setTimeout(diaryTick, 10000); });
