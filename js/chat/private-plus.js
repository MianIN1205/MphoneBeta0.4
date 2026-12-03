// 私聊加号：位置、纪念礼物、虚拟转账和通话。
function privatePlusContext() {
  var idx = openingChatCharIdx, char = charList[idx];
  return char && !char.isGroup ? { char: char, idx: idx, view: currentCrSubView, history: getActiveHistory(idx) } : null;
}
function privatePlusCurrent(ctx) {
  return appChatRoom.classList.contains('active') && charList[openingChatCharIdx] === ctx.char &&
    currentCrSubView === ctx.view && getActiveHistory(openingChatCharIdx) === ctx.history;
}
function privatePlusDialog(title, body) {
  var overlay = document.createElement('div');
  overlay.className = 'mine-acc-overlay open';
  overlay.innerHTML = '<div class="mine-acc-modal private-plus-modal" role="dialog" aria-modal="true"><div class="mine-acc-title"></div>' + body +
    '<div class="mine-acc-actions"><button type="button" class="mine-acc-btn mine-acc-btn-close" data-close>关闭</button></div></div>';
  var heading = overlay.querySelector('.mine-acc-title');
  heading.textContent = title;
  overlay.querySelector('[role="dialog"]').setAttribute('aria-label', title);
  document.querySelector('.phone').appendChild(overlay);
  return overlay;
}
function privatePlusPush(ctx, data, label) {
  if (!privatePlusCurrent(ctx)) { showToast('聊天窗口已切换', 'plain'); return; }
  var msg = { role: 'user', content: label, privateCard: data, time: Date.now() };
  ctx.history.push(msg);
  saveHistories();
  renderHistMsg(msg);
  return msg;
}
function privatePlusLocation(ctx) {
  var d = privatePlusDialog('发送位置', '<input class="field-input" data-city placeholder="城市（可选）" maxlength="40" aria-label="城市"><input class="field-input" data-street placeholder="街道（可选）" maxlength="60" aria-label="街道"><input class="field-input" data-place placeholder="具体地点" maxlength="100" aria-label="具体地点"><div class="auto-hint" role="status"></div><div class="mine-acc-actions"><button class="mine-acc-btn mine-acc-btn-close" data-locate>现实定位</button><button class="mine-acc-btn mine-acc-btn-add" data-send>发送位置</button></div>');
  var cityInput = d.querySelector('[data-city]'), streetInput = d.querySelector('[data-street]'), input = d.querySelector('[data-place]'), hint = d.querySelector('[role="status"]'), coords = null, locate = d.querySelector('[data-locate]');
  d.querySelector('[data-close]').onclick = function() { d.remove(); };
  locate.onclick = function() {
    if (!navigator.geolocation) { hint.textContent = '当前设备无法定位，可以手动填写。'; return; }
    locate.disabled = true;
    hint.textContent = '正在获取位置…';
    navigator.geolocation.getCurrentPosition(function(pos) {
      coords = { lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) };
      hint.textContent = '已定位 · ' + coords.lat + ', ' + coords.lon;
      locate.disabled = false;
    }, function() { hint.textContent = '定位没成功，可以手动填写。'; locate.disabled = false; }, { timeout: 10000 });
  };
  d.querySelector('[data-send]').onclick = function() {
    var city = cityInput.value.trim(), street = streetInput.value.trim(), place = input.value.trim();
    var title = [city, street, place].filter(Boolean).join(' · ') || (coords ? '我的位置' : '');
    if (!title) { shakeEl(input); return; }
    if (privatePlusPush(ctx, { kind: 'location', title: title, city: city, street: street, place: place, coords: coords }, '[位置] ' + title)) d.remove();
  };
}
function privatePlusGifts() { return mphoneStore.load('mphone_keepsakes', []) || []; }
function privatePlusGift(ctx) {
  var d = privatePlusDialog('纪念礼物', '<input class="field-input" placeholder="礼物名称" maxlength="60" aria-label="礼物名称"><textarea class="field-input" rows="2" maxlength="400" placeholder="它的来历或想说的话"></textarea><select class="field-input" aria-label="保管方式"><option value="phone">收进小手机</option><option value="char">交给角色保管</option><option value="story">记录剧情里互赠的物品</option></select><button class="mine-acc-btn mine-acc-btn-add" data-send>送出纪念礼物</button><div class="private-keepsakes"></div>');
  var list = d.querySelector('.private-keepsakes');
  privatePlusGifts().filter(function(g) { return g.charId === ctx.char.id; }).forEach(function(g) {
    var row = document.createElement('div');
    row.className = 'auto-hint';
    row.textContent = g.title + ' · ' + g.keeper + (g.note ? ' · ' + g.note : '');
    list.appendChild(row);
  });
  d.querySelector('[data-close]').onclick = function() { d.remove(); };
  d.querySelector('[data-send]').onclick = function() {
    var input = d.querySelector('input'), title = input.value.trim(), select = d.querySelector('select');
    if (!title) { shakeEl(input); return; }
    var gift = { kind: 'gift', charId: ctx.char.id, title: title, note: d.querySelector('textarea').value.trim(),
      keeper: select.options[select.selectedIndex].text, time: Date.now() };
    if (!privatePlusPush(ctx, gift, '[纪念礼物] ' + title + (gift.note ? '：' + gift.note : '') + '（' + gift.keeper + '）')) return;
    mphoneStore.save('mphone_keepsakes', [gift].concat(privatePlusGifts()));
    d.remove();
  };
}
function privatePlusTransfer(ctx) {
  var uid = (resolveCharAccount(ctx.char) || getMainAccount()).uid || getMainAccount().uid;
  var d = privatePlusDialog('虚拟转账', '<div class="auto-hint">只使用小手机虚拟余额。TA 收下后才扣款。</div><select class="field-input"><option value="转账">转给 TA</option><option value="代买">给 TA 买东西</option></select><input class="field-input" type="number" min="0.01" step="0.01" placeholder="金额" aria-label="金额"><textarea class="field-input" rows="2" maxlength="100" placeholder="备注或物品名称"></textarea><button class="mine-acc-btn mine-acc-btn-add" data-send>确认发送</button>');
  d.querySelector('[data-close]').onclick = function() { d.remove(); };
  d.querySelector('[data-send]').onclick = function() {
    var amount = Number(d.querySelector('input').value), title = d.querySelector('select').value, note = d.querySelector('textarea').value.trim();
    if (!Number.isFinite(amount) || amount < 0.01 || Math.round(amount * 100) > Math.round(getWallet(uid).balance * 100)) { showToast('请检查金额和余额', 'error'); return; }
    if (title === '代买' && !note) { showToast('请填写要买的物品', 'plain'); return; }
    amount = Math.round(amount * 100) / 100;
    if (!privatePlusCurrent(ctx)) return;
    var id = genFeedId('pt');
    var wallets = loadWallets(), wallet = wallets[uid] || getWallet(uid);
    wallet.records.unshift({ id: id, amount: 0, note: title + ' · 待领取', time: Date.now(), transferState: 'pending' });
    wallets[uid] = wallet;
    mphoneStore.save('mphone_wallet', wallets);
    var data = { kind: 'transfer', id: id, uid: uid, title: title, note: note, recipient: ctx.char.charAlias || ctx.char.charName || 'TA', amount: amount, state: 'pending' };
    var msg = privatePlusPush(ctx, data, '[' + title + ' · 待领取] ' + fmtMoney(amount) + (note ? ' · ' + note : ''));
    d.remove();
    privatePlusDecide(ctx.char, msg);
  };
}
var privateTransferBusy = Object.create(null);
async function privatePlusDecide(char, msg) {
  var card = msg.privateCard, cfg = getApiCfg(char);
  if (card.state !== 'pending' || privateTransferBusy[card.id]) return;
  if (!cfg.url || !cfg.key || !cfg.model) { showToast('配置模型后，点卡片让 TA 决定', 'plain'); return; }
  privateTransferBusy[card.id] = true;
  try {
    var answer = await llmRequest([
      { role: 'system', content: '你是' + (char.charAlias || char.charName || '角色') + '。' + (char.persona || '') + ' 这是虚拟转账，由你决定是否收下。只输出 ACCEPT 或 DECLINE。' },
      { role: 'user', content: msg.content }
    ], { cfg: cfg, stream: false });
    var verdict = String(answer || '').trim().toUpperCase();
    if (verdict !== 'ACCEPT' && verdict !== 'DECLINE') throw new Error('未收到明确选择');
    var wallets = loadWallets(), wallet = wallets[card.uid];
    var record = wallet && wallet.records.find(function(item) { return item.id === card.id; });
    if (!record || !record.transferState) throw new Error('找不到待处理的账目');
    if (record.transferState === 'pending') {
      if (verdict === 'ACCEPT' && wallet.balance < card.amount) {
        showToast('余额不足，这笔转账仍待处理', 'plain'); return;
      }
      record.transferState = verdict === 'ACCEPT' ? 'accepted' : 'declined';
      record.note = card.title + (record.transferState === 'accepted' ? ' · 已收下' : ' · 已拒绝');
      if (record.transferState === 'accepted') {
        record.amount = -card.amount;
        wallet.balance = Number(fmtMoney(wallet.balance - card.amount));
      }
      mphoneStore.save('mphone_wallet', wallets);
    }
    card.state = record.transferState;
    msg.content = '[' + card.title + ' · ' + (card.state === 'accepted' ? '已收下' : '已拒绝') + '] ' + fmtMoney(card.amount) + (card.note ? ' · ' + card.note : '');
    saveHistories();
    document.querySelectorAll('.chat-msg-row').forEach(function(row) {
      if (row._msg !== msg) return;
      var bubble = row.querySelector('.private-card-transfer');
      if (bubble) bubble.title = privateTransferLabel(card);
      var retry = row.querySelector('.private-plus-retry');
      if (retry) retry.hidden = true;
    });
  } catch (_) { showToast('TA 暂时没能决定，可以点卡片再试', 'plain'); }
  finally { delete privateTransferBusy[card.id]; }
}
function privateTransferLabel(card) {
  return card.state === 'accepted' ? '已收下' : card.state === 'declined' ? '已拒绝' : '待领取';
}
function privateKeepsakeCard(bubble, card) {
  var header = document.createElement('div');
  header.className = 'private-card-header';
  var icon = document.createElement('span');
  icon.className = 'private-card-icon';
  icon.setAttribute('aria-hidden', 'true');
  if (card.kind === 'transfer') icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V6a2 2 0 0 1 2-2h11v3M5 7h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V8a1 1 0 0 1 1-1Z"/><path d="M20 11h-5a2 2 0 0 0 0 4h5m-5-2h.01"/></svg>';
  var category = document.createElement('span');
  category.textContent = card.kind === 'gift' ? '纪念礼物' : '转给 ' + (card.recipient || (charList[openingChatCharIdx] || {}).charAlias || (charList[openingChatCharIdx] || {}).charName || 'TA');
  var title = document.createElement('strong');
  title.className = 'private-card-title';
  title.textContent = card.kind === 'gift' ? card.title : fmtMoney(card.amount);
  bubble.replaceChildren();
  if (card.kind === 'gift') {
    var ribbon = document.createElement('span');
    ribbon.className = 'private-gift-ribbon';
    ribbon.innerHTML = '<i></i><b></b>';
    ribbon.setAttribute('aria-hidden', 'true');
    bubble.appendChild(ribbon);
    header.appendChild(category);
    bubble.append(header, title);
  } else {
    var text = document.createElement('div');
    text.className = 'private-transfer-main';
    title.textContent += ' 元';
    text.append(category, title);
    header.append(icon, text);
    bubble.appendChild(header);
    bubble.title = privateTransferLabel(card);
  }
  if (card.note || card.kind === 'transfer') {
    var note = document.createElement('div');
    note.className = 'private-card-note';
    note.textContent = card.kind === 'transfer' ? '备注：' + (card.note || '—') : card.note;
    bubble.appendChild(note);
  }
}
function appendPrivatePlusCard(role, m, list, empty) {
  var result = appendMsg(role, '', false, list, empty), card = m.privateCard;
  var text = document.createElement('div');
  text.className = 'private-plus-message';
  text.textContent = m.content;
  result.bubble.replaceChildren(text);
  if (card.kind === 'location') {
    var map = document.createElement('div');
    map.className = 'private-map-art';
    var marker = document.createElement('span');
    marker.setAttribute('aria-hidden', 'true');
    marker.textContent = '📍';
    map.appendChild(marker);
    result.bubble.prepend(map);
    text.textContent = card.title;
    result.bubble.classList.add('private-location-card');
  }
  result.bubble.classList.add('private-plus-card');
  if (card.kind === 'tarot') renderTarotShare(result.bubble, card);
  if (card.kind === 'location' && card.coords && Number.isFinite(card.coords.lat) && Number.isFinite(card.coords.lon)) {
    var link = document.createElement('a');
    link.textContent = card.title;
    link.setAttribute('aria-label', '在地图中查看：' + card.title);
    link.href = 'https://www.openstreetmap.org/?mlat=' + card.coords.lat + '&mlon=' + card.coords.lon + '#map=16/' + card.coords.lat + '/' + card.coords.lon;
    link.target = '_blank'; link.rel = 'noopener noreferrer';
    text.replaceChildren(link);
  }
  if (card.kind === 'gift' || card.kind === 'transfer') {
    result.bubble.classList.add('private-keepsake-card', 'private-card-' + card.kind);
    privateKeepsakeCard(result.bubble, card);
  }
  if (card.kind === 'transfer') {
    var button = document.createElement('button');
    button.type = 'button'; button.className = 'private-plus-retry'; button.textContent = '让 TA 决定';
    button.hidden = card.state !== 'pending';
    button.onclick = async function() {
      var char = charList[openingChatCharIdx];
      if (!char) return;
      await privatePlusDecide(char, m);
      button.hidden = card.state !== 'pending';
    };
    result.bubble.appendChild(button);
  }
  return result;
}
var activePrivateCall = null;
var callPop = document.getElementById('callPop');
if (callPop && callPop.parentNode !== document.body) document.body.appendChild(callPop);
var callPopAnchor = null;
function placeCallPop() {
  if (!callPopAnchor || !callPop) return;
  var r = callPopAnchor.getBoundingClientRect(), w = callPop.offsetWidth || 132;
  callPop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  callPop.style.bottom = (window.innerHeight - r.top + 8) + 'px';
}
function closeCallPick() { if (callPop) callPop.classList.remove('open'); }
function openCallPick(anchor) {
  var ctx = privatePlusContext();
  if (!ctx) { showToast('这个功能先在私聊里使用', 'plain'); return; }
  if (activePrivateCall) {
    closeCallPick();
    if (typeof closeCrPlusPanel === 'function') closeCrPlusPanel();
    activePrivateCall.restore();
    return;
  }
  callPopAnchor = anchor || document.querySelector('.cr-plus-item[data-func="通话"]');
  callPop.classList.add('open');
  placeCallPop();
  requestAnimationFrame(placeCallPop);
}
document.addEventListener('pointerdown', function(e) {
  if (!callPop || !callPop.classList.contains('open')) return;
  if (!callPop.contains(e.target) && !(callPopAnchor && callPopAnchor.contains(e.target))) closeCallPick();
}, true);
if (callPop) callPop.querySelectorAll('[data-mode]').forEach(function(button) {
  button.addEventListener('click', function() {
    var ctx = privatePlusContext();
    var mode = button.dataset.mode;
    closeCallPick();
    if (typeof closeCrPlusPanel === 'function') closeCrPlusPanel();
    if (ctx) openPrivateCallScreen(ctx, mode);
  });
});
function privatePlusCall() { openCallPick(); }
function paintCallWave(canvas) {
  if (!canvas) return;
  var ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  var barW = 2, gap = 2, n = Math.floor(W / (barW + gap));
  for (var i = 0; i < n; i++) {
    var h = ((i * 7 % 13) / 13) * (H * 0.42) + 3;
    ctx.fillStyle = 'rgba(255,244,248,0.88)';
    ctx.fillRect(i * (barW + gap), (H - h) / 2, barW, h);
  }
}
function appendCallLogMsg(m, list, empty) {
  if (empty) empty.style.display = 'none';
  var el = document.createElement('button');
  el.type = 'button';
  el.className = 'cr-recall-notice cr-call-log';
  el.textContent = m.content || '通话';
  el._msg = m;
  el._extras = [];
  el.onclick = function() { openCallRecord(m); };
  list.appendChild(el);
  if (typeof crStick === 'function') crStick(list);
  return el;
}
function callMediaDataUrl(blob) {
  return new Promise(function(resolve, reject) {
    var reader = new FileReader();
    reader.onload = function() { resolve(reader.result); };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
function openCallRecord(m) {
  var log = m && m.callLog || {};
  var box = document.createElement('div');
  box.className = 'private-call-rec';
  var lines = log.lines || [];
  if (!lines.length) {
    var empty = document.createElement('div');
    empty.className = 'private-call-rec-empty';
    empty.textContent = '这次没有留下文字';
    box.appendChild(empty);
  }
  lines.forEach(function(line) {
    var row = document.createElement('div');
    row.className = 'private-call-rec-line';
    var who = document.createElement('b');
    who.textContent = line.who || '';
    row.appendChild(who);
    if (line.text || line.transcript || line.sceneText) {
      var text = document.createElement('p');
      text.textContent = [line.text, line.transcript && '转写：' + line.transcript, line.sceneText && '文字画面：' + line.sceneText].filter(Boolean).join('\n');
      row.appendChild(text);
    }
    if (/^data:(?:audio|video)\/[\w.+-]+(?:;[^,]*)?,/i.test(line.audio || '')) {
      var audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = line.audio;
      var player = document.createElement('div');
      player.className = 'private-call-rec-audio';
      var play = document.createElement('button');
      play.type = 'button';
      var seek = document.createElement('input');
      seek.type = 'range'; seek.min = 0; seek.step = '0.1'; seek.disabled = true;
      seek.setAttribute('aria-label', '原音播放进度');
      var time = document.createElement('span');
      audio.hidden = true;
      function stamp(seconds) {
        return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
      }
      function updatePlayer() {
        var total = Number.isFinite(audio.duration) ? audio.duration : (line.audioMs || 0) / 1000;
        play.textContent = audio.paused ? '▶ 原音' : 'Ⅱ 原音';
        play.setAttribute('aria-label', audio.paused ? '播放原音' : '暂停原音');
        seek.max = total || 1; seek.value = audio.currentTime;
        seek.disabled = !(total > 0 && audio.readyState);
        time.textContent = stamp(audio.currentTime) + ' / ' + (total ? stamp(total) : '–:––');
      }
      play.onclick = function() {
        if (!audio.paused) { audio.pause(); return; }
        box.querySelectorAll('audio').forEach(function(other) { if (other !== audio) other.pause(); });
        audio.play().catch(function() { showToast('原音暂时无法播放', 'plain'); });
      };
      seek.oninput = function() { audio.currentTime = Number(seek.value); };
      ['loadedmetadata', 'durationchange', 'timeupdate', 'play', 'pause', 'ended'].forEach(function(event) {
        audio.addEventListener(event, updatePlayer);
      });
      updatePlayer();
      player.append(play, seek, time, audio);
      row.appendChild(player);
    }
    (Array.isArray(line.frames) ? line.frames : [line.frame]).filter(function(src) {
      return /^data:image\/jpeg;base64,/i.test(src || '');
    }).forEach(function(src) {
      var frame = document.createElement('img');
      frame.src = src;
      frame.alt = '这句随附的视频画面';
      frame.loading = 'lazy';
      var openFrame = document.createElement('button');
      openFrame.type = 'button';
      openFrame.className = 'private-call-rec-frame';
      openFrame.appendChild(frame);
      openFrame.onclick = function() { openImgViewer(src, { noFav: true }); };
      row.appendChild(openFrame);
    });
    box.appendChild(row);
  });
  var d = privatePlusDialog(m.content || '通话记录', '');
  d.querySelector('.mine-acc-title').after(box);
  d.querySelector('[data-close]').onclick = function() { d.remove(); };
}
function openPrivateCallScreen(ctx, mode) {
  if (activePrivateCall) { activePrivateCall.restore(); return; }
  var d = document.createElement('section');
  d.className = 'private-call-screen' + (mode === 'video' ? ' is-video' : '');
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-label', mode === 'video' ? '视频通话' : '语音通话');
  var icoDown = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var icoMic = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5a3.2 3.2 0 0 0 3.2-3.2V6.7a3.2 3.2 0 0 0-6.4 0v4.6A3.2 3.2 0 0 0 12 14.5z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 11.2a5 5 0 0 0 10 0M12 16.2v2.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  var icoMicOff = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 10.8V6.7a3 3 0 0 0-5.2-2M9 9.2v1.8a3 3 0 0 0 4.7 2.5M7.2 11.2a5 5 0 0 0 7.6 3.4M12 16.2v2.6M5 5.2l13 13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  var icoCam = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="12.5" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M15.5 11.2L20.5 8v8l-5-2.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  var icoPhone = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 8c-4.2 0-7.8 1.3-10 3.6-.5.5-.7 1.1-.5 1.8l.8 2.2c.2.5.8.8 1.3.6l4.4-1.4c.5-.2.8-.6.8-1.1v-1.9a12.5 12.5 0 0 1 6.4 0v1.9c0 .5.3.9.8 1.1l4.4 1.4c.5.2 1.1-.1 1.3-.6l.8-2.2c.2-.7 0-1.3-.5-1.8C19.8 9.3 16.2 8 12 8Z"/></svg>';
  d.innerHTML = '<header class="private-call-header"><button type="button" data-minimize aria-label="收起通话，不挂断">' + icoDown + '<span>收起</span></button><span class="private-call-title"></span><div class="private-call-header-actions"><button type="button" data-call-help aria-label="通话说明"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg></button><button type="button" data-call-settings aria-label="通话设置" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M9.5 3h5l.6 2.5 2 .9 2.3-1.1 2.5 4.3-1.8 1.8v2.2l1.8 1.8-2.5 4.3-2.3-1.1-2 .9-.6 2.5h-5l-.6-2.5-2-.9-2.3 1.1-2.5-4.3 1.8-1.8v-2.2L2.1 9.6l2.5-4.3 2.3 1.1 2-.9z"/><circle cx="12" cy="12.5" r="3"/></svg></button></div></header><dialog class="private-call-help" aria-label="通话说明"><h2>通话说明</h2><h3>怎么说话</h3><p>闭麦时可以打字或手动录音。点「发送」把内容放进通话列表，攒好后点「请求回复」。开麦时，说完停顿默认 2 秒会自动发送并请求回复，可在设置里调长。主动闭麦会处理已经录下的那段。</p><h3>录音和回复</h3><p>原音模式优先让角色的模型直接听。可在通话设置选择备用语音识别。如果两边都没能识别，可以补文字再发。角色接了语音模型会尝试播放语音，你也能看文字回复。</p><h3>视频画面</h3><p>镜头默认关闭。可选前置、后置、虚拟图片或文字画面。真实镜头可以关闭自动附帧，也可以点「拍照」攒几张再发。角色通过支持识图的接口读收到的图片。文字画面有改动才随下一条发送。</p><h3>收起和回看</h3><p>点「收起」可以暂时离开通话。视频浮窗可以拖动，点一下返回。挂断后点聊天里的通话记录，可以回看文字、原音和已发送的照片。</p><form method="dialog"><button type="submit">知道了</button></form></dialog>' +
    '<div class="private-call-options" hidden><label><span>开麦说话后，停顿多久自动发送并请求 AI 回复</span><select aria-label="开麦自动发送的停顿时间"><option value="2">2 秒</option><option value="2.5">2.5 秒</option><option value="3">3 秒</option><option value="4">4 秒</option></select></label><label><span>备用语音识别</span><select data-call-stt aria-label="本次通话备用语音识别"><option value="">沿用语音识别设置</option></select></label><label data-mini-option><span>视频浮窗显示</span><select aria-label="视频浮窗显示"><option value="char">角色头像</option><option value="self">我的镜头</option></select></label><button type="button" data-options-done>完成</button></div><div class="private-call-options private-call-camera-options" hidden><strong>镜头</strong><div class="private-call-camera-choices"><button type="button" data-lens="user">前置镜头</button><button type="button" data-lens="environment">后置镜头</button><button type="button" data-lens="image">虚拟图片</button><button type="button" data-lens="text">文字画面</button><button type="button" data-lens="off">关闭镜头</button></div><input type="file" accept="image/*" hidden><label data-frame-option><span>真实镜头发送时附上一帧</span><input type="checkbox"></label><button type="button" data-camera-done>完成</button></div>' +
    '<div class="private-call-stage"><div class="private-call-hero"><div class="private-call-avatar"></div><strong class="private-call-name"></strong><small class="private-call-time">00:00</small></div>' +
    '<div class="private-call-log" aria-live="polite"></div>' +
    '<div class="private-call-self"><div class="private-call-self-media"><video autoplay playsinline muted hidden></video><img class="private-call-virtual" alt="虚拟镜头预览" hidden><span class="private-call-self-off">摄像头关着</span></div><div class="private-call-camera-state" role="status" hidden><span>镜头已关闭</span></div><button type="button" class="private-call-snap" hidden>拍照</button></div></div>' +
    '<div class="private-call-bottom"><div class="private-call-status" role="status"></div>' +
    '<div class="private-call-take" hidden><button type="button" data-play aria-label="听这段录音">▶</button><canvas class="private-call-wave" width="160" height="28" aria-hidden="true"></canvas><b></b><button type="button" data-drop aria-label="丢掉这段录音">✕</button><audio hidden></audio></div>' +
    '<div class="private-call-photo-draft" hidden aria-label="待发送照片"></div><label class="private-call-scene-draft" hidden>文字画面<textarea rows="2" maxlength="1500" placeholder="描述现在的画面"></textarea></label><div class="private-call-compose"><textarea class="field-input" rows="1" placeholder="说一句" aria-label="你的文字"></textarea><button type="button" data-send>发送</button><button type="button" data-call-reply disabled>请求回复</button></div>' +
    '<div class="private-call-controls"><button type="button" data-record>' + icoMic + '<span>录音</span></button><button type="button" data-mute aria-label="闭麦">' + icoMicOff + '<span>闭麦</span></button><button type="button" data-camera hidden>' + icoCam + '<span>镜头</span></button><button type="button" data-close aria-label="挂断通话">' + icoPhone + '<span>挂断</span></button></div></div>';
  var mini = document.createElement('button');
  mini.type = 'button'; mini.className = 'private-call-mini'; mini.hidden = true;
  mini.setAttribute('aria-label', '返回通话');
  mini.innerHTML = '<span aria-hidden="true">☎</span><small>00:00</small>';
  if (mode === 'video') {
    mini.classList.add('is-video');
    mini.innerHTML = '<div class="private-call-mini-avatar"></div><video playsinline muted hidden></video><img alt="" hidden><span class="private-call-mini-empty" hidden></span><small>00:00</small>';
    paintCharAvatar(mini.querySelector('.private-call-mini-avatar'), ctx.char);
  }
  var root = document.querySelector('.phone');
  root.appendChild(d); root.appendChild(mini);
  var name = ctx.char.charAlias || ctx.char.charName || 'TA';
  d.querySelector('.private-call-title').textContent = mode === 'video' ? '视频通话' : '语音通话';
  d.querySelector('.private-call-name').textContent = name;
  paintCharAvatar(d.querySelector('.private-call-avatar'), ctx.char);
  if (typeof startCallRing === 'function') startCallRing();   // 来电铃声
  function restore() { d.hidden = false; mini.hidden = true; if (miniVideo) miniVideo.srcObject = null; syncMic(); d.querySelector('[data-minimize]').focus(); }
  activePrivateCall = { restore: restore };
  mini.onclick = restore;
  d.querySelector('[data-minimize]').onclick = function() { d.hidden = true; mini.hidden = false; updateMiniVideo(); syncMic(); mini.focus(); };
  var started = Date.now();
  var clock = setInterval(function() {
    var elapsed = Math.floor((Date.now() - started) / 1000);
    var time = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0');
    d.querySelector('.private-call-time').textContent = mini.querySelector('small').textContent = time;
  }, 1000);
  var video = d.querySelector('video'), selfView = d.querySelector('.private-call-self'), input = d.querySelector('.private-call-compose textarea'), log = d.querySelector('.private-call-log'), hint = d.querySelector('.private-call-status');
  var record = d.querySelector('[data-record]'), send = d.querySelector('[data-send]'), muteBtn = d.querySelector('[data-mute]'), take = d.querySelector('.private-call-take'), takeAudio = take.querySelector('audio'), camera, mic, recorder, recording, voiceUrls = [], cameraRequest = 0, recordTimer, recStarted = 0, closed = false, busy = false, facing = 'user', manualPending = false, takeMs = 0;
  var autoStream, autoContext, autoTimer, autoSegment, autoOpening = false, autoEpoch = 0, phase = '';
  var request = new AbortController(), conversation = [], callLines = [], queuedTurns = [];
  var replyButton = d.querySelector('[data-call-reply]');
  var callOptions = Object.assign({ silence: 2, attachFrame: true }, mphoneStore.load('mphone_call_options', {}));
  var optionsPanel = d.querySelector('.private-call-options');
  var optionsButton = d.querySelector('[data-call-settings]');
  var helpDialog = d.querySelector('.private-call-help');
  d.querySelector('[data-call-help]').onclick = function() {
    helpDialog.showModal();
    syncMic();
  };
  helpDialog.addEventListener('close', syncMic);
  var silenceSelect = optionsPanel.querySelector('select');
  var callStt = optionsPanel.querySelector('[data-call-stt]');
  var callPresets = apiPresets.filter(function(p) { return p?.url && p.key && p.model && !p.mealCode && !p.mealDirectId; });
  callPresets.forEach(function(p, i) { callStt.add(new Option(p.name || p.model, String(i))); });
  async function callTranscribe(src) {
    var preset = callStt.value === '' ? null : callPresets[Number(callStt.value)];
    var text = String(await (preset ? sttTranscribeWhisper(src, preset) : sttTranscribe(src)) || '').trim();
    return /^[（(\[【]?\s*(?:听不清|无法转写|没有识别出文字|无语音|静音)\s*[）)\]】]?[。！!]*$/.test(text) ? '' : text;
  }
  var miniSelect = optionsPanel.querySelector('[data-mini-option] select');
  var miniVideo = mini.querySelector('video');
  miniSelect.parentElement.hidden = mode !== 'video';
  miniSelect.value = callOptions.miniView === 'self' ? 'self' : 'char';
  function updateMiniVideo() {
    if (!miniVideo || mini.hidden) return;
    var self = miniSelect.value === 'self';
    var image = mini.querySelector('img');
    var empty = mini.querySelector('.private-call-mini-empty');
    mini.querySelector('.private-call-mini-avatar').hidden = self;
    miniVideo.hidden = !self || !camera;
    miniVideo.srcObject = miniVideo.hidden ? null : camera;
    miniVideo.classList.toggle('mirror', facing === 'user');
    if (!miniVideo.hidden) miniVideo.play().catch(function() {});
    image.hidden = !self || !virtualImage;
    if (!image.hidden) image.src = virtualImage;
    empty.hidden = !self || !miniVideo.hidden || !image.hidden;
    empty.textContent = cameraStatus.classList.contains('is-active') ? '文字画面' : '镜头已关闭';
  }
  if (miniVideo) {
    var drag, suppressClick = false;
    mini.addEventListener('pointerdown', function(event) {
      if (event.button !== 0) return;
      var rect = mini.getBoundingClientRect(), parent = root.getBoundingClientRect();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left - parent.left, top: rect.top - parent.top,
        scaleX: parent.width / root.clientWidth || 1, scaleY: parent.height / root.clientHeight || 1 };
      suppressClick = false;
      mini.setPointerCapture(event.pointerId);
    });
    mini.addEventListener('pointermove', function(event) {
      if (!drag || drag.id !== event.pointerId) return;
      var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!suppressClick && Math.hypot(dx, dy) < 5) return;
      suppressClick = true;
      mini.style.right = 'auto';
      mini.style.left = Math.max(0, Math.min(root.clientWidth - mini.offsetWidth, (drag.left + dx) / drag.scaleX)) + 'px';
      mini.style.top = Math.max(0, Math.min(root.clientHeight - mini.offsetHeight, (drag.top + dy) / drag.scaleY)) + 'px';
    });
    function finishDrag() { drag = null; }
    mini.addEventListener('pointerup', finishDrag);
    mini.addEventListener('pointercancel', finishDrag);
    mini.onclick = function(event) { if (!suppressClick || event.detail === 0) restore(); suppressClick = false; };
  }
  var cameraPanel = d.querySelector('.private-call-camera-options');
  var frameOption = cameraPanel.querySelector('[data-frame-option] input');
  var virtualImage = '', lastScene = '', lensChoice = 0;
  var photos = [], capturing = false;
  var photoDraft = d.querySelector('.private-call-photo-draft');
  var snap = d.querySelector('.private-call-snap');
  var editor = d.querySelector('.private-call-scene-draft');
  var sceneInput = editor.querySelector('textarea');
  function currentScene() {
    var text = sceneInput.value.trim();
    return !editor.hidden && text !== lastScene ? text : '';
  }
  function renderPhotos() {
    photoDraft.replaceChildren();
    photoDraft.hidden = !photos.length;
    photos.forEach(function(src, index) {
      var item = document.createElement('div');
      var img = document.createElement('img');
      img.src = src; img.alt = '待发照片 ' + (index + 1);
      var remove = document.createElement('button');
      remove.type = 'button'; remove.textContent = '×';
      remove.setAttribute('aria-label', '移除照片 ' + (index + 1));
      remove.onclick = function() { if (!busy) { photos.splice(index, 1); renderPhotos(); } };
      item.append(img, remove); photoDraft.append(item);
    });
  }
  async function captureCallFrame() {
    if (!camera || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return '';
    var canvas = document.createElement('canvas');
    var scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    var frame = await new Promise(function(resolve) { canvas.toBlob(resolve, 'image/jpeg', 0.75); });
    return frame ? callMediaDataUrl(frame) : '';
  }
  snap.onclick = async function() {
    if (capturing || busy || !camera) return;
    if (photos.length >= 8) { hint.textContent = '待发照片已有 8 张，可以先发送这一组。'; return; }
    capturing = true;
    try {
      var src = await captureCallFrame();
      if (closed) return;
      if (!src) { hint.textContent = '镜头还没准备好，请稍后再拍。'; return; }
      photos.push(src); renderPhotos();
    } catch (_) { if (!closed) hint.textContent = '拍照失败，请重试。'; }
    finally { capturing = false; }
  };
  selfView.addEventListener('pointerdown', function(event) { if (event.target === snap || event.target.closest('.is-scene')) event.stopImmediatePropagation(); });
  var previewImage = selfView.querySelector('img');
  var cameraPlaceholder = selfView.querySelector('.private-call-self-off');
  function renderScenePreview() {
    cameraPlaceholder.textContent = sceneInput.value.trim() || '输入画面描述';
  }
  sceneInput.addEventListener('input', renderScenePreview);
  silenceSelect.value = [2, 2.5, 3, 4].includes(callOptions.silence) ? callOptions.silence : 2;
  frameOption.checked = callOptions.attachFrame !== false;
  frameOption.parentElement.hidden = mode !== 'video';
  optionsButton.onclick = function() {
    cameraPanel.hidden = true;
    optionsPanel.hidden = !optionsPanel.hidden;
    optionsButton.setAttribute('aria-expanded', String(!optionsPanel.hidden));
    syncMic();
  };
  optionsPanel.querySelector('[data-options-done]').onclick = optionsButton.onclick;
  optionsPanel.onchange = frameOption.onchange = function() {
    mphoneStore.save('mphone_call_options', { silence: Number(silenceSelect.value), attachFrame: frameOption.checked, miniView: miniSelect.value });
    updateMiniVideo();
  };
  function btnLabel(btn, text) { btn.querySelector('span').textContent = text; }
  function stop(stream) { if (stream) stream.getTracks().forEach(function(track) { track.stop(); }); }
  function close() {
    if (typeof stopCallRing === 'function') stopCallRing();
    if (!closed) saveCallRecord();
    closed = true; stopAutoMic(); request.abort(); clearTimeout(recordTimer); stop(camera); stop(mic);
    voiceUrls.forEach(function(url) { URL.revokeObjectURL(url); });
    clearInterval(clock); activePrivateCall = null; d.remove(); mini.remove();
  }
  function saveCallRecord() {
    var time = d.querySelector('.private-call-time').textContent || '00:00';

    var label = (mode === 'video' ? '视频通话 ' : '语音通话 ') + time;
    var msg = { role: 'user', content: label, time: Date.now(), callLog: { mode: mode, lines: callLines } };
    if (ctx.history) ctx.history.push(msg);
    if (typeof saveHistories === 'function') saveHistories();
    if (typeof privatePlusCurrent === 'function' && privatePlusCurrent(ctx) && typeof renderHistMsg === 'function') renderHistMsg(msg);
    if (typeof renderChatCharList === 'function') renderChatCharList();
  }
  d.querySelector('[data-close]').onclick = close;
  var cameraButton = d.querySelector('[data-camera]'), cameraStatus = d.querySelector('.private-call-camera-state');
  function setCameraStatus(text, active) {
    cameraStatus.querySelector('span').textContent = text;
    cameraStatus.classList.toggle('is-active', active);
    updateMiniVideo();
  }
  function markCamera(on) {
    selfView.classList.toggle('live', on);
    video.hidden = !on;
    snap.hidden = !on;
    video.classList.toggle('unmirror', facing !== 'user');
    btnLabel(cameraButton, '镜头');
    setCameraStatus(on ? (facing === 'user' ? '正在使用前置镜头' : '正在使用后置镜头') : '镜头已关闭', on);
  }
  async function startCamera() {
    if (camera) return;
    var attempt = ++cameraRequest;
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ video: {
        facingMode: facing, width: { ideal: 640, max: 960 }, height: { ideal: 480, max: 720 }, frameRate: { ideal: 30, max: 30 }, resizeMode: { ideal: 'crop-and-scale' }
      } });
      if (closed || camera || attempt !== cameraRequest) { stop(stream); return; }
      video.srcObject = stream; camera = stream; markCamera(true);
      if (!video.paused) return;
      await video.play();
      if (!closed && !busy && attempt === cameraRequest) hint.textContent = frameOption.checked ? '发送时只附上当前一帧画面。' : '镜头仅在本机预览。';
    } catch (_) {
      if (closed || attempt !== cameraRequest) return;
      stopCamera();
      if (!busy) hint.textContent = '摄像头不可用，可以继续语音或文字';
    }
  }
  function stopCamera() {
    cameraRequest++; stop(camera); camera = null; video.srcObject = null; markCamera(false);
  }
  hint.textContent = mode === 'video' ? '摄像头关着。要发给 TA 再打开。' : '可以录音，也可以用文字聊天';
  if (mode === 'video') {
    cameraButton.hidden = false;
    cameraStatus.hidden = false;
    var imageInput = cameraPanel.querySelector('input[type=file]');
    function toggleCameraPanel() {
      optionsPanel.hidden = true;
      optionsButton.setAttribute('aria-expanded', 'false');
      cameraPanel.hidden = !cameraPanel.hidden;
      syncMic();
    }
    function showVirtual(src, label) {
      stopCamera();
      virtualImage = src;
      editor.hidden = label !== '文字画面';
      previewImage.hidden = !src;
      if (src) previewImage.src = src;
      else previewImage.removeAttribute('src');
      cameraPlaceholder.hidden = !!src;
      cameraPlaceholder.classList.toggle('is-scene', !editor.hidden);
      if (editor.hidden) cameraPlaceholder.textContent = label;
      else renderScenePreview();
      if (label !== '摄像头关着') setCameraStatus('正在使用' + label, true);
      else updateMiniVideo();
    }
    cameraButton.onclick = toggleCameraPanel;
    cameraPanel.querySelector('[data-camera-done]').onclick = toggleCameraPanel;
    cameraPanel.querySelectorAll('[data-lens]').forEach(function(button) {
      button.onclick = function() {
        var choice = button.dataset.lens;
        ++lensChoice;
        if (choice === 'image') { imageInput.click(); return; }
        if (choice === 'text') { showVirtual('', '文字画面'); toggleCameraPanel(); sceneInput.focus(); return; }
        showVirtual('', '摄像头关着');
        toggleCameraPanel();
        if (choice !== 'off') { facing = choice; startCamera(); }
      };
    });
    imageInput.onchange = async function() {
      var file = imageInput.files[0];
      imageInput.value = '';
      if (!file) return;
      var selection = ++lensChoice;
      try {
        var img = new Image();
        img.src = await callMediaDataUrl(file);
        await img.decode();
        if (closed || selection !== lensChoice) return;
        var canvas = document.createElement('canvas'), scale = Math.min(1, 640 / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        showVirtual(canvas.toDataURL('image/jpeg', .82), '虚拟图片');
        if (!cameraPanel.hidden) toggleCameraPanel();
        if (!busy) hint.textContent = '下一次发送会附上所选的静态图片。';
      } catch (_) { hint.textContent = '这张图片打不开，请换一张。'; }
    };
    var stage = d.querySelector('.private-call-stage'), drag = null;
    selfView.addEventListener('pointerdown', function(e) {
      var r = stage.getBoundingClientRect(), k = r.width / (stage.offsetWidth || r.width) || 1;
      var box = selfView.getBoundingClientRect();
      drag = { dx: (e.clientX - box.left) / k, dy: (e.clientY - box.top) / k, k: k };
      try { selfView.setPointerCapture(e.pointerId); } catch (_) {}
    });
    selfView.addEventListener('pointermove', function(e) {
      if (!drag) return;
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / drag.k - drag.dx, y = (e.clientY - r.top) / drag.k - drag.dy;
      x = Math.max(0, Math.min(stage.clientWidth - selfView.offsetWidth, x));
      y = Math.max(0, Math.min(stage.clientHeight - selfView.offsetHeight, y));
      selfView.style.right = 'auto';
      selfView.style.left = x + 'px';
      selfView.style.top = y + 'px';
    });
    selfView.addEventListener('pointerup', function() { drag = null; });
    selfView.addEventListener('pointercancel', function() { drag = null; });
  }
  function showTake(src, ms) {
    recording = src;
    takeMs = ms;
    take.querySelector('b').textContent = Math.max(1, Math.round(ms / 1000)) + '″';
    takeAudio.src = src;
    take.hidden = false;
    paintCallWave(take.querySelector('canvas'));
    d.querySelector('.private-call-bottom').classList.add('has-take');
    hint.textContent = '录音好了，点发送。';
  }
  function clearTake() {
    recording = null;
    takeMs = 0;
    take.hidden = true;
    takeAudio.pause();
    takeAudio.removeAttribute('src');
    take.querySelector('[data-play]').textContent = '▶';
    d.querySelector('.private-call-bottom').classList.remove('has-take');
  }
  take.querySelector('[data-play]').onclick = function() {
    if (!takeAudio.getAttribute('src')) return;
    if (takeAudio.paused) { takeAudio.play(); this.textContent = '❚❚'; }
    else { takeAudio.pause(); this.textContent = '▶'; }
  };
  takeAudio.onended = function() { take.querySelector('[data-play]').textContent = '▶'; };
  function audioPlaying() {
    return Array.from(d.querySelectorAll('audio')).some(function(audio) { return !audio.paused && !audio.ended; });
  }
  function syncMic() {
    var playing = audioPlaying();
    var listening = !!autoStream && !closed && !busy && !playing && !recording && !queuedTurns.length && !helpDialog.open && optionsPanel.hidden && cameraPanel.hidden && !d.hidden && !document.hidden;
    if (autoStream) autoStream.getAudioTracks().forEach(function(track) { track.enabled = listening; });
    if (!listening && autoSegment?.state === 'recording') {
      autoSegment.discard = true;
      autoSegment.stop();
    }
    muteBtn.classList.toggle('is-on', !!autoStream);
    muteBtn.classList.toggle('is-listening', listening);
    muteBtn.setAttribute('aria-pressed', String(!!autoStream));
    muteBtn.setAttribute('aria-label', autoStream ? '关闭自动拾音' : '开启自动拾音');
    var icon = autoStream ? icoMic : icoMicOff;
    if (muteBtn.dataset.icon !== icon) {
      muteBtn.dataset.icon = icon;
      muteBtn.innerHTML = icon + '<span class="private-call-mic-label"></span>';
    }
    btnLabel(muteBtn, autoOpening ? '开启中' : !autoStream ? '闭麦中' : playing ? '播放中' :
      phase || (recording ? '待补发' : queuedTurns.length ? '待回复' : listening ? '拾音中' : '暂停中'));
    replyButton.disabled = busy || !queuedTurns.length;
    record.disabled = !!autoStream || !!autoSegment || autoOpening || manualPending || busy;
    muteBtn.disabled = autoOpening || manualPending || (!autoStream && !!autoSegment) || recorder?.state === 'recording';
  }
  function stopAutoMic(finishTake) {
    if (!finishTake) ++autoEpoch;
    clearInterval(autoTimer);
    if (finishTake && autoSegment?.state === 'recording') autoSegment.stop();
    stop(autoStream);
    autoStream = null;
    if (autoContext) autoContext.close().catch(function() {});
    autoContext = null;
    syncMic();
  }
  document.addEventListener('visibilitychange', syncMic, { signal: request.signal });
  ['play', 'playing', 'pause', 'ended', 'error'].forEach(function(event) {
    d.addEventListener(event, syncMic, true);
  });
  take.querySelector('[data-drop]').onclick = function() { clearTake(); hint.textContent = '已丢掉这段录音。'; syncMic(); };
  muteBtn.onclick = async function() {
    if (autoStream) {
      var hasSegment = !!autoSegment;
      stopAutoMic(true);
      if (hasSegment && !busy) hint.textContent = '已闭麦，正在处理刚才的录音…';
      return;
    }
    if (autoOpening || manualPending || autoSegment || recorder?.state === 'recording') return;
    var epoch = ++autoEpoch, stream;
    autoOpening = true;
    syncMic();
    try {
      autoContext = new (window.AudioContext || window.webkitAudioContext)();
      await autoContext.resume();
      if (closed || epoch !== autoEpoch) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (closed || epoch !== autoEpoch) { stop(stream); return; }
      autoStream = stream;
      var analyser = autoContext.createAnalyser();
      analyser.fftSize = 1024;
      autoContext.createMediaStreamSource(stream).connect(analyser);
      var levels = new Float32Array(analyser.fftSize), lastSpeech = 0, started = 0;
      stream.getAudioTracks().forEach(function(track) {
        track.addEventListener('ended', function() {
          if (autoStream !== stream) return;
          stopAutoMic();
          hint.textContent = '麦克风已断开，可以继续打字。';
        });
      });
      autoTimer = setInterval(function() {
        if (autoStream !== stream || !stream.getAudioTracks().some(function(track) { return track.enabled; })) return;
        try {
          analyser.getFloatTimeDomainData(levels);
          var rms = Math.sqrt(levels.reduce(function(sum, sample) { return sum + sample * sample; }, 0) / levels.length);
          var now = performance.now();
          if (rms >= 0.022) {
            lastSpeech = now;
            if (!autoSegment) {
              var segment = new MediaRecorder(stream), chunks = [];
              segment.ondataavailable = function(event) { if (event.data.size) chunks.push(event.data); };
              segment.onstop = async function() {
                try {
                  if (segment.discard || !chunks.length || closed || epoch !== autoEpoch) return;
                  var duration = performance.now() - started;
                  var src = await callMediaDataUrl(new Blob(chunks, { type: segment.mimeType }));
                  if (closed || epoch !== autoEpoch || busy || helpDialog.open || !optionsPanel.hidden || !cameraPanel.hidden || d.hidden || document.hidden || audioPlaying()) return;
                  showTake(src, duration);
                  await sendTurn(epoch);
                } catch (_) {
                  if (!closed && epoch === autoEpoch) hint.textContent = '这段录音未能保存，请再说一次或打字。';
                } finally {
                  if (autoSegment === segment) autoSegment = null;
                  if (!closed) syncMic();
                }
              };
              autoSegment = segment;
              started = now;
              segment.start();
            }
          }
          if (autoSegment?.state === 'recording' && (now - lastSpeech >= Number(silenceSelect.value) * 1000 || now - started >= 60000)) autoSegment.stop();
        } catch (_) {
          stopAutoMic();
          hint.textContent = '自动拾音暂不可用，可以手动录音或打字。';
        }
      }, 40);
      hint.textContent = '说完停一下，就会自动发送。';
    } catch (_) {
      stop(stream);
      if (!closed && epoch === autoEpoch) {
        stopAutoMic();
        hint.textContent = '自动拾音暂不可用，可以手动录音或打字。';
      }
    } finally { autoOpening = false; if (!closed) syncMic(); }
  };
  record.onclick = async function() {
    if (autoStream || autoSegment || autoOpening || manualPending || busy) return;
    if (recorder?.state === 'recording') { recorder.stop(); return; }
    manualPending = true;
    syncMic();
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (closed) { stop(stream); return; }
      mic = stream;
      var chunks = [], manual = new MediaRecorder(stream);
      recorder = manual;
      manual.ondataavailable = function(event) { if (event.data.size) chunks.push(event.data); };
      manual.onstop = async function() {
        clearTimeout(recordTimer); stop(stream); mic = null;
        manualPending = true;
        btnLabel(record, '录音'); record.classList.remove('is-on');
        syncMic();
        try {
          if (!closed && chunks.length) {
            var duration = Date.now() - recStarted;
            var src = await callMediaDataUrl(new Blob(chunks, { type: manual.mimeType }));
            if (!closed) showTake(src, duration);
          }
        } catch (_) { if (!closed) hint.textContent = '录音未能保存，可以重录或打字。'; }
        finally { manualPending = false; if (!closed) syncMic(); }
      };
      clearTake();
      recStarted = Date.now();
      manual.start();
      recordTimer = setTimeout(function() { if (manual.state === 'recording') manual.stop(); }, 60000);
      btnLabel(record, '结束'); record.classList.add('is-on');
    } catch (_) { stop(mic); if (!closed) hint.textContent = '麦克风不可用，可以继续打字。'; }
    finally { manualPending = false; if (!closed) syncMic(); }
  };
  syncMic();
  function paint(who, text, src) {
    var line = document.createElement('div');
    line.className = 'private-call-line' + (who === '我' ? ' mine' : '');
    var tag = document.createElement('b');
    tag.textContent = who;
    line.appendChild(tag);
    if (text) {
      var p = document.createElement('p');
      p.textContent = text;
      line.appendChild(p);
    }
    if (src) {
      var clip = document.createElement('audio');
      clip.controls = true; clip.src = src;
      line.appendChild(clip);
      if (who !== '我') clip.play().catch(function() {});
    }
    log.appendChild(line); log.scrollTop = log.scrollHeight;
    return line;
  }
  send.onclick = function() { return sendTurn(); };
  async function sendTurn(epoch) {
    var automatic = epoch !== undefined;
    var typed = automatic ? '' : input.value.trim(), text = typed, voice = recording;
    var sendRawAudio = mediaCfg.voiceMode === 'audio';
    if (busy || capturing || manualPending || (!text && !voice && (!camera || !frameOption.checked) && !virtualImage && !currentScene() && !photos.length) || (recorder && recorder.state === 'recording')) return;
    if (typeof stopCallRing === 'function') stopCallRing();   // 接通，停铃声
    send.disabled = true; busy = true;
    takeAudio.pause();
    phase = voice && !typed ? '转写中' : '';
    syncMic();
    try {
      if (voice && !typed && !sendRawAudio) {
        hint.textContent = '正在转写这段录音…';
        try {
          text = await callTranscribe(voice);
        } catch (_) { /* 保留录音，允许手动补文字。 */ }
        if (closed || (automatic && (epoch !== autoEpoch || helpDialog.open || !optionsPanel.hidden || !cameraPanel.hidden || d.hidden || document.hidden))) return;
        if (/^[（(\[【]?\s*(?:听不清|无法转写|没有识别出文字|无语音|静音)\s*[）)\]】]?[。！!]*$/.test(text)) text = '';
        if (!text) {
          hint.textContent = '暂时无法转写，录音已保留。当前模型不支持音频或浏览器识别不稳定时，请打字或用输入法语音转文字后发送。';
          return;
        }
      }
      var parts = [{ type: 'text', text: text || (voice ? '（通话录音）' : '（本轮没有附带文字）') }];
      if (closed) return;
      if (voice && sendRawAudio) parts.push({ type: 'input_audio', _voiceSrc: voice, _transcript: text });
      var shots = photos.slice();
      var frames = shots.length ? shots.slice() : virtualImage ? [virtualImage] : [];
      var sceneText = currentScene();
      if (!frames.length && frameOption.checked && camera) {
        var frame = await captureCallFrame();
        if (frame) frames.push(frame);
      }
      if (closed) return;
      var cameraState = !frames.length ? (editor.hidden && !camera && !virtualImage ? '摄像头关闭，本轮没有附带图像。' : '本轮没有附带图像。') : shots.length ? '本轮附带按拍摄顺序排列的照片，以实际收到的图片为准。' : virtualImage ? '本轮附带虚拟静态图片。' : '本轮附带真实镜头的一帧。';
      frames.forEach(function(src) {
        parts.push({ type: 'image_url', image_url: { url: src }, _imageFallback: '此张图片未送达。' });
      });
      if (sceneText) cameraState += '\n用户填写的文字画面（不是图片）：' + sceneText;
      var voiceState = !voice ? '本轮没有音频。' : sendRawAudio ? '仅在本轮有真实音频附件时才听到了声音；没有附件时，以转写或文字为准。' :
        typed ? '本轮只发了输入的文字，没有发送原音。' : '本轮只有录音转写，没有发送原音。';
      var turnText = parts[0].text;
      parts[0].text = '【本轮通话状态】' + cameraState + voiceState + '\n' + turnText;
      var turn = { role: 'user', content: parts.length === 1 ? parts[0].text : parts };
      if (closed || (automatic && (epoch !== autoEpoch || helpDialog.open || !optionsPanel.hidden || !cameraPanel.hidden || d.hidden || document.hidden))) return;
      if (!text && !voice && !frames.length && !sceneText) { hint.textContent = '暂未取得画面，可以先打字或稍后再试。'; return; }
      var mine = { who: '我', text: typed, transcript: voice && !typed ? text : '', audio: voice || '', audioMs: voice ? takeMs : 0, sceneText: sceneText };
      var row = paint(mine.who, [mine.text || mine.transcript, mine.sceneText && '文字画面：' + mine.sceneText].filter(Boolean).join('\n') , mine.audio);
      var thumbnails = [];
      queuedTurns.push({ turn: turn, line: mine, frames: frames, thumbnails: thumbnails, row: row });
      frames.forEach(function(src) {
        var thumb = document.createElement('img');
        thumb.className = 'private-call-queued-frame'; thumb.src = src; thumb.alt = '此句附带的画面';
        thumbnails.push(thumb);
        row.appendChild(thumb); log.scrollTop = log.scrollHeight;
      });
      if (sceneText) lastScene = sceneText;
      photos.splice(0, shots.length); renderPhotos();
      if (!automatic && input.value.trim() === typed) input.value = '';
      clearTake();
      hint.textContent = '已添加 ' + queuedTurns.length + ' 条，点「请求回复」一起发送。';
    } catch (err) { if (!closed) hint.textContent = '通话消息添加失败：' + explainError(err).title; }
    finally { send.disabled = false; busy = false; phase = ''; if (!closed) syncMic(); }
    if (automatic && !closed && epoch === autoEpoch) await requestCallReply();
  }
  replyButton.onclick = requestCallReply;
  async function requestCallReply() {
    if (busy || closed || !queuedTurns.length) return;
    var cfg = getApiCfg(ctx.char);
    if (!cfg.url || !cfg.key || !cfg.model) { hint.textContent = '请先配置角色使用的模型。'; return; }
    var batch = queuedTurns.slice();
    busy = true; send.disabled = true; phase = '等待回复';
    syncMic();
    hint.textContent = '正在等 TA 回复…';
    try {
      var name = ctx.char.charAlias || ctx.char.charName || 'TA';
      // 【场景规则 · 通话】这一段交代通话方式、收到的媒体范围和口语回复要求。
      var callScene = '你正在和{{user}}进行' + (mode === 'video' ? '视频' : '语音') + '通话。延续聊天中的人设、称呼、亲疏和前情，用简短口语直接回应。不要输出动作描写、状态栏或聊天标签。' +
        '只根据本轮真正附带的画面或原音描述看到或听到的内容。无画面就照常聊，不猜黑屏或镜头被挡，不催用户开镜头。只有文字或转写时，不猜声音和语气。';
      var idx = charList.indexOf(ctx.char);
      if (idx < 0) throw new Error('角色已移除');
      var recent = conversation.slice(-10);
      var sentMedia;
      var needsText = batch.filter(function(item) { return item.line.audio && !item.line.text && !item.line.transcript; });
      function saveTranscript(item, text) {
        item.line.transcript = text;
        var caption = document.createElement('p');
        caption.textContent = '转写：' + text;
        item.row.querySelector('b').after(caption);
      }
      needsText.forEach(function(item) {
        var field = item.row.querySelector('[data-call-caption]');
        if (field?.value.trim()) { saveTranscript(item, field.value.trim()); field.remove(); }
      });
      async function ask(raw) {
        var lookup = recent.concat(batch.map(function(item) {
          return { role: 'user', content: callLineText(Object.assign({}, item.line, { sceneText: '' })) };
        }));
        var unresolved = needsText.filter(function(item) { return !item.line.transcript; });
        var turns = batch.map(function(item, index) {
          if (!Array.isArray(item.turn.content)) return item.turn;
          var parts = item.turn.content.flatMap(function(part) {
            if (part.type !== 'input_audio') return [part];
            if (!raw) return item.line.transcript ? [{ type: 'text', text: '录音转写：' + item.line.transcript }] : [];
            return [Object.assign({}, part, { _voiceNoteId: unresolved.includes(item) ? 'v' + (index + 1) : undefined, _transcript: item.line.transcript || item.line.text })];
          });
          return { role: 'user', content: parts };
        });
        var rules = callScene;
        if (raw && unresolved.length) rules += ' 对确实听清、带编号的录音，在回复末尾附 <语音记录>{"v1":"听到的原话"}</语音记录>。按编号转写，听不清就省略。';
        var context = buildMsgs(idx, getChatHistory(idx), null, false, rules, lookup).concat(recent, turns);
        return String(await llmRequest(context, { cfg: cfg, stream: false, signal: request.signal,
          onVoiceNotes: function(ids) {
            if (!raw || ids.size >= unresolved.length) return;
            var failure = new Error('当前接口没有接收原音');
            failure.callAudioUnavailable = true;
            throw failure;
          },
          onRequestMedia: function(counts) { sentMedia = counts; }
        }) || '').trim();
      }
      var reply;
      try { reply = await ask(true); }
      catch (err) {
        if (!err.callAudioUnavailable || closed) throw err;
        hint.textContent = '原音未送达，正在尝试备用语音识别…';
        for (var item of needsText) {
          if (item.line.transcript || closed) continue;
          var text = await callTranscribe(item.line.audio).catch(function() { return ''; });
          if (closed) return;
          if (text) saveTranscript(item, text);
          else if (!item.row.querySelector('[data-call-caption]')) {
            var field = document.createElement('input');
            field.dataset.callCaption = '';
            field.className = 'field-input';
            field.placeholder = '补上这段录音的文字';
            field.setAttribute('aria-label', field.placeholder);
            item.row.append(field);
          }
        }
        if (needsText.some(function(item) { return !item.line.transcript; })) {
          hint.textContent = '录音已保留。可换备用语音识别预设，或在录音下补文字，再点「请求回复」。';
          return;
        }
        reply = await ask(false);
      }
      if (closed) return;
      reply = reply.replace(/<语音记录>([\s\S]*?)<\/语音记录>/g, function(_, json) {
        try {
          var notes = JSON.parse(json);
          batch.forEach(function(item, index) {
            var text = notes?.['v' + (index + 1)];
            if (needsText.includes(item) && !item.line.transcript && typeof text === 'string' && text.trim()) saveTranscript(item, text.trim());
          });
        } catch (_) {}
        return '';
      }).trim();
      reply = reply.replace(/<记忆(?=[\s>])[^>]*>[\s\S]*?(?:<\/记忆\s*>|$)/g, '').trim();
      if (!reply) throw new Error('没有回复');
      var theirs = { who: name, text: reply };
      batch.forEach(function(item) {
        item.line.frames = sentMedia?.images ? item.frames : [];
        if (!sentMedia?.images && item.thumbnails.length) {
          item.thumbnails[0].replaceWith(document.createTextNode('本轮画面未发送'));
          item.thumbnails.slice(1).forEach(function(img) { img.remove(); });
        }
        callLines.push(item.line);
        conversation.push({ role: 'user', content: callLineText(Object.assign({}, item.line, { sceneText: '' })) || '（本句没有附加文字）' });
      });
      queuedTurns.splice(0, batch.length);
      callLines.push(theirs);
      conversation.push({ role: 'assistant', content: reply });
      var replyLine = paint(name, reply);
      hint.textContent = '可以继续说话或打字。';
      if (ctx.char.chatCfg?.voiceApi && ttsActive().key) {
        try {
          var blob = await ttsSynthesize(reply, '', null, ctx.char);
          theirs.audio = await callMediaDataUrl(blob);
          if (closed) { saveHistories(); return; }
          var url = URL.createObjectURL(blob);
          voiceUrls.push(url);
          theirs.audioMs = 0;
          var talk = document.createElement('audio');
          talk.addEventListener('loadedmetadata', function() {
            if (Number.isFinite(talk.duration)) theirs.audioMs = talk.duration * 1000;
          });
          talk.controls = true; talk.src = url;
          replyLine.appendChild(talk);
          phase = '播放中';
          syncMic();
          await talk.play();
        } catch (_) { if (!closed) hint.textContent = '语音播放不可用，文字回复已显示。'; }
      }
    } catch (err) { if (!closed) hint.textContent = '通话消息发送失败：' + explainError(err).title; }
    finally { send.disabled = false; busy = false; phase = ''; if (!closed) syncMic(); }
  }
}
function openPrivatePlus(kind) {
  var ctx = privatePlusContext();
  if (!ctx) { showToast('这个功能先在私聊里使用', 'plain'); return; }
  closeCrPlusPanel();
  ({ '位置': privatePlusLocation, '礼物': privatePlusGift, '转账': privatePlusTransfer, '通话': privatePlusCall })[kind](ctx);
}
