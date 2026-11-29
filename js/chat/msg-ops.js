// 眠花糖机 — 消息操作：多选（批量删除 / 收藏 / 截图，截图在 js/chat/msg-shot.js）、删除本轮、从这里重新生成、清空记录

// =============================================
// 一轮回复 = 角色同一次回复拆成的几条（时间相同的连续角色消息）
// =============================================
function replyGroupOf(hist, m) {
  var i = hist.indexOf(m);
  if (i < 0) return null;
  var s = i, e = i;
  while (s > 0 && m.time && hist[s - 1].role === 'assistant' && hist[s - 1].time === m.time) s--;
  while (e < hist.length - 1 && m.time && hist[e + 1].role === 'assistant' && hist[e + 1].time === m.time) e++;
  return { start: s, end: e };
}

// 删除本轮：把这条所在的整轮回复删掉
function deleteRound(listId, m) {
  var hist = histOfList(listId), g = replyGroupOf(hist, m);
  if (!g) return;
  var n = g.end - g.start + 1;
  openConfirm('删除这一轮回复（' + n + ' 条）？删除后 TA 也不会再看到', function() {
    hist.splice(g.start, n);
    saveHistories();
    renderRoomLists(openingChatCharIdx);
  });
}

// 从这里重新生成：删掉这一轮回复和之后的所有消息，再请 TA 重新回复这一轮
function regenerateFrom(listId, m) {
  if (genHere()) { showToast('正在回复中', 'error'); return; }
  var hist = histOfList(listId), g = replyGroupOf(hist, m);
  if (!g) return;
  var after = hist.length - g.start;
  openConfirm('从这一轮重新生成？这一轮回复和之后的 ' + after + ' 条消息都会删掉', function() {
    hist.splice(g.start);
    saveHistories();
    renderRoomLists(openingChatCharIdx);
    sendMsg('', true);
  });
}

// =============================================
// 多选：长按消息选「多选」进入，点消息勾选；底部换成 全选 / 收藏 / 删除 / 完成
// =============================================
var msgSel = null;   // { list, listId, picked: [元素] }
var crSelectBar = document.getElementById('crSelectBar');
function msgSelecting() { return !!msgSel; }

// 消息和报错提示都是列表的直接子元素。报错另有独立删除操作。
function selectableEls(list) {
  return Array.prototype.filter.call(list.children, function(el) { return !!(el._msg || el._deleteError); });
}
function paintSelectBar() {
  var n = msgSel ? msgSel.picked.length : 0;
  document.getElementById('crSelCount').textContent = '已选 ' + n + ' 条';
  document.getElementById('crSelDel').disabled = !n;
  var hasMessages = msgSel && msgSel.picked.some(function(el) { return !!el._msg; });
  document.getElementById('crSelFav').disabled = !hasMessages;
  document.getElementById('crSelForward').disabled = !hasMessages;
  var shot = document.getElementById('crSelShot');
  if (shot) shot.disabled = !hasMessages;
  var all = msgSel && n && n === selectableEls(msgSel.list).length;
  document.getElementById('crSelAll').textContent = all ? '全不选' : '全选';
}
function togglePick(el, on) {
  var i = msgSel.picked.indexOf(el);
  if (on === undefined) on = i < 0;
  if (on && i < 0) msgSel.picked.push(el);
  if (!on && i >= 0) msgSel.picked.splice(i, 1);
  el.classList.toggle('cr-sel', on);
}
function enterMsgSelect(listId, firstEl) {
  exitMsgSelect();
  var list = document.getElementById(listId);
  msgSel = { list: list, listId: listId, picked: [] };
  list.classList.add('cr-selecting');
  if (firstEl && (firstEl._msg || firstEl._deleteError)) togglePick(firstEl, true);
  closeCrPlusPanel();
  if (typeof stkSuggest !== 'undefined') stkSuggest.classList.remove('open');
  crBottomBar.style.display = 'none';
  crSelectBar.classList.add('open');
  paintSelectBar();
}
function selectFromHere(listId, row) {
  enterMsgSelect(listId, null);
  var list = msgSel.list;
  while (row && row.parentNode !== list) row = row.parentNode;
  var els = selectableEls(list), i = els.indexOf(row);
  if (i < 0) { paintSelectBar(); return; }
  els.slice(i).forEach(function(el) { togglePick(el, true); });
  paintSelectBar();
  showToast('已选中从这条往后的 ' + (els.length - i) + ' 条，点下面「删除」', 'plain');
}
function exitMsgSelect() {
  if (!msgSel) return;
  msgSel.list.classList.remove('cr-selecting');
  msgSel.picked.forEach(function(el) { el.classList.remove('cr-sel'); });
  msgSel = null;
  crSelectBar.classList.remove('open');
  crBottomBar.style.display = '';
}

// 多选时点消息 = 勾选（拦在气泡自己的点击前面，比如点图片看大图、点语音播放）
['chatMsgList', 'dramaMsgList'].forEach(function(id) {
  var list = document.getElementById(id);
  if (!list) return;
  list.addEventListener('click', function(e) {
    if (!msgSel || msgSel.list !== list) return;
    e.stopPropagation();
    e.preventDefault();
    var el = e.target;
    while (el && el.parentNode !== list) el = el.parentNode;
    if (!el || (!el._msg && !el._deleteError)) return;
    togglePick(el);
    paintSelectBar();
  }, true);
  // 多选时双击头像不拍一拍
  list.addEventListener('dblclick', function(e) { if (msgSel && msgSel.list === list) e.stopPropagation(); }, true);
});

document.getElementById('crSelAll').addEventListener('click', function() {
  if (!msgSel) return;
  var els = selectableEls(msgSel.list), all = msgSel.picked.length === els.length;
  els.forEach(function(el) { togglePick(el, !all); });
  paintSelectBar();
});
document.getElementById('crSelDone').addEventListener('click', exitMsgSelect);

document.getElementById('crSelDel').addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.length) return;
  var sel = msgSel, n = sel.picked.length;
  var includesErrors = sel.picked.some(function(el) { return !!el._deleteError; });
  var title = '删除选中的 ' + n + (includesErrors ? ' 条记录？' : ' 条消息？删除后 TA 也不会再看到');
  openConfirm(title, function() {
    var hist = histOfList(sel.listId);
    sel.picked.forEach(function(el) {
      if (el._deleteError) { el._deleteError(false); return; }
      var i = hist.indexOf(el._msg);
      if (i >= 0) hist.splice(i, 1);
    });
    exitMsgSelect();
    saveHistories();
    renderRoomLists(openingChatCharIdx);
    showToast('✓ 已删除 ' + n + ' 条', 'success');
  });
});

// 按原顺序整理选中的消息，供收藏和转发使用。
function selectedChatRecord() {
  var char = charList[openingChatCharIdx] || {};
  var charName = char.charAlias || char.charName || '角色';
  var myName = resolveCharAccount(char).nickname || '我';
  var lines = [], images = [];
  selectableEls(msgSel.list).filter(function(el) { return el._msg && msgSel.picked.indexOf(el) >= 0; }).forEach(function(el) {
    var m = el._msg;
    if (m.imgSrc && !m.recalled) images.push(m.imgSrc);
    var text = m.recalled ? '[撤回了一条消息]' : m.pat ? '[拍一拍]' : m.action ? '[操作]' : m.cal ? '[' + m.cal.kind + '] ' + m.cal.title : m.imgSrc ? '[图片]'
      : m.voice ? '[语音]' + (m.transcript ? ' ' + m.transcript : '') : String(m.content || '').replace(/〔译〕/, '\n（译）');
    if (m.role === 'assistant') text = fillMacros(text, char);
    var speaker = m.speaker && charList.find(function(c) { return c.id === m.speaker; });
    lines.push((m.role === 'user' ? myName : speaker ? (speaker.charAlias || speaker.charName || '角色') : charName) + '：' + text);
  });
  return { text: lines.join('\n'), images: images,
    source: '与 ' + charName + (msgSel.listId === 'dramaMsgList' ? ' 的剧情' : ' 的聊天') };
}

document.getElementById('crSelFav').addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.some(function(el) { return el._msg; })) return;
  addFav(Object.assign({ kind: 'text', author: '聊天记录', time: Date.now() }, selectedChatRecord()));
  exitMsgSelect();
});

var crForwardOverlay = document.getElementById('crForwardOverlay');
var crForwardTarget = document.getElementById('crForwardTarget');
closeOnBackdrop(crForwardOverlay);
document.getElementById('crForwardCancel').addEventListener('click', function() {
  crForwardOverlay.classList.remove('open');
});
document.getElementById('crSelForward').addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.some(function(el) { return el._msg; })) return;
  crForwardTarget.replaceChildren();
  var placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '请选择';
  crForwardTarget.appendChild(placeholder);
  charList.forEach(function(c) {
    if (!c || !c.id) return;
    var option = document.createElement('option');
    option.value = c.id;
    option.textContent = c.charAlias || c.charName || '未命名';
    crForwardTarget.appendChild(option);
  });
  crForwardOverlay.classList.add('open');
});
document.getElementById('crForwardForm').addEventListener('submit', function(event) {
  event.preventDefault();
  var index = charList.findIndex(function(c) { return c.id === crForwardTarget.value; });
  if (index < 0 || !msgSel) return;
  var record = selectedChatRecord();
  if (!record.text) return;
  var char = charList[index], hist = getChatHistory(index), time = Date.now();
  hist.push({ role: 'user', content: '【转发聊天记录】\n' + record.source + '\n' + record.text, time: time });
  record.images.forEach(function(src) {
    hist.push({ role: 'user', content: '[图片消息]', imgSrc: src, time: time });
  });
  char.inChat = true;
  char.chatTouchedAt = time;
  saveCharList();
  saveHistories();
  crForwardOverlay.classList.remove('open');
  var showingTarget = openingChatCharIdx === index && msgSel.listId === 'chatMsgList';
  exitMsgSelect();
  if (showingTarget) renderRoomLists(index);
  renderChatCharList();
  showToast('✓ 已转发', 'success');
});

// 离开聊天窗口、切换聊天 / 剧情时退出多选
(function() {
  var back = document.querySelector('#appChatRoom .back-btn');
  if (back) back.addEventListener('click', exitMsgSelect);
  [msgBtnChat, msgBtnContacts].forEach(function(b) { b.addEventListener('click', exitMsgSelect); });
})();

// =============================================
// 清空记录（角色设置「聊天」页）
// =============================================
function clearCharHistory(kind) {
  if (editingCharIndex < 0) { showToast('请先保存角色', 'error'); return; }
  var char = charList[editingCharIndex];
  var store = kind === 'drama' ? dramaHistories : chatHistories;
  var n = (store[char.id] || []).length;
  var label = kind === 'drama' ? '剧情' : '聊天';
  if (!n) { showToast('还没有' + label + '记录', 'success'); return; }
  openConfirm('清空和「' + (char.charAlias || char.charName || '这个角色') + '」的全部' + label + '记录（' + n + ' 条）？清空后找不回来', function() {
    store[char.id] = [];
    saveHistories();
    if (openingChatCharIdx === editingCharIndex) { exitMsgSelect(); renderRoomLists(openingChatCharIdx); }
    if (typeof renderChatCharList === 'function') renderChatCharList();
    showToast('✓ 已清空' + label + '记录', 'success');
  });
}
document.getElementById('csClearChat').addEventListener('click', function() { clearCharHistory('chat'); });
document.getElementById('csClearDrama').addEventListener('click', function() { clearCharHistory('drama'); });
