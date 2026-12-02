// 眠花糖机 — 桌面图标打开各个界面：外观、Chat、书架、Prompt

// =============================================
// 外观界面
// =============================================
const appAppearance  = document.getElementById('appAppearance');
const dockAppearance = document.getElementById('dockAppearance');
const backAppearance = document.getElementById('backAppearance');

dockAppearance.addEventListener('click', function() {
  appAppearance.classList.add('active');
});
backAppearance.addEventListener('click', function() {
  appAppearance.classList.remove('active');
});

// =============================================
// Chat 界面
// =============================================
const appChat  = document.getElementById('appChat');
const dockChat = document.getElementById('dockChat');
const backChat = document.getElementById('backChat');

dockChat.addEventListener('click', function() {
  appChat.classList.add('active');
  // 每次打开重置到消息页
  document.querySelectorAll('.chat-tab-item').forEach(function(t) {
    t.classList.remove('active');
  });
  document.querySelector('.chat-tab-item[data-tab="messages"]').classList.add('active');
  document.querySelectorAll('.chat-panel').forEach(function(p) {
    p.classList.remove('active');
  });
  document.querySelector('.chat-panel[data-panel="messages"]').classList.add('active');
  chatNavIcon.querySelector('svg').innerHTML = chatNavIconSVGs['messages'];
});
backChat.addEventListener('click', function() {
  appChat.classList.remove('active');
});

// =============================================
// 笔记界面（桌面程序）
// =============================================
const appNotes  = document.getElementById('appNotes');
const dockNotes = document.getElementById('dockNotes');
const backNotes = document.getElementById('backNotes');

dockNotes.addEventListener('click', function() {
  appNotes.classList.add('active');
});
backNotes.addEventListener('click', function() {
  exitDeleteMode();
  notesPopup.classList.remove('open');
  appNotes.classList.remove('active');
});

// =============================================
// Prompt 界面
// =============================================
const appPrompt  = document.getElementById('appPrompt');
const dockPrompt = document.getElementById('dockPrompt');
const backPrompt = document.getElementById('backPrompt');

dockPrompt.addEventListener('click', function() {
  appPrompt.classList.add('active');
  // 世界书列表每次打开都收着，点文件夹才展开
  if (typeof wbOpenFolders !== 'undefined') {
    Object.keys(wbOpenFolders).forEach(function(k) { delete wbOpenFolders[k]; });
    if (typeof renderWbList === 'function') renderWbList();
  }
});
backPrompt.addEventListener('click', function() {
  appPrompt.classList.remove('active');
});

// 用浏览器的同文档历史承接 Android 系统返回。页面内返回继续走原有的清理逻辑。
onMphoneReady(function() {
  var routes = {
    chat: { screen: appChat, back: backChat },
    room: { screen: appChatRoom, back: backChatRoom },
    settings: { screen: appCharSetting, back: backCharSetting }
  };
  var path = [], movingBack = false;
  function visiblePath() {
    var result = [];
    if (appChat.classList.contains('active')) result.push({ page: 'chat' });
    if (appChatRoom.classList.contains('active')) {
      var roomChar = charList[openingChatCharIdx];
      if (roomChar) result.push({ page: 'room', charId: roomChar.id });
    }
    if (appCharSetting.classList.contains('active')) {
      var editChar = charList[editingCharIndex];
      result.push({ page: 'settings', charId: editChar ? editChar.id : null, view: csRoomLookView });
    }
    return result;
  }
  function prefix(a, b) {
    var count = 0;
    while (count < a.length && count < b.length &&
      a[count].page === b[count].page && a[count].charId === b[count].charId) count++;
    return count;
  }
  function write(method, next) {
    window.history[method](Object.assign({}, window.history.state, { mphoneChatPath: next }), '');
  }
  function update() {
    if (movingBack) return;
    var next = visiblePath(), common = prefix(path, next);
    if (common < path.length) {
      if (next.length < path.length) {
        movingBack = true;
        window.history.go(common - path.length);
        return;
      }
      // 同一层替换角色时，沿用这层历史位置。
      if (next.length === path.length) {
        path = next;
        write('replaceState', path);
        return;
      }
      path = next.slice(0, path.length);
      write('replaceState', path);
    }
    for (var length = path.length + 1; length <= next.length; length++) write('pushState', next.slice(0, length));
    path = next;
  }
  function open(entry) {
    if (entry.page === 'chat') { dockChat.click(); return; }
    var idx = entry.charId == null ? -1 : findCharIdx(entry.charId);
    if (entry.page === 'room' && idx >= 0) {
      renderChatCharList();
      var card = document.querySelector('#chatCharList .chat-char-card[data-index="' + idx + '"]');
      if (card) card.click();
    } else if (entry.page === 'settings' && (idx >= 0 || entry.charId == null)) {
      openCharSetting(idx, null, true, entry.view || null);
    }
  }
  function restore(target) {
    movingBack = false;
    var current = visiblePath(), common = prefix(current, target);
    current.slice(common).reverse().forEach(function(entry) { routes[entry.page].back.click(); });
    for (var i = common; i < target.length; i++) {
      open(target[i]);
      if (visiblePath().length < i + 1) break;
    }
    path = visiblePath();
    if (prefix(path, target) !== target.length || path.length !== target.length) write('replaceState', path);
  }
  function pathFrom(state) {
    var saved = state && state.mphoneChatPath;
    return Array.isArray(saved) && saved.length <= 3 && saved.every(function(entry) {
      return entry && Object.prototype.hasOwnProperty.call(routes, entry.page);
    }) ? saved : [];
  }

  var saved = pathFrom(window.history.state);
  if (saved.length) restore(saved);
  else write('replaceState', path);
  var observer = new MutationObserver(update);
  Object.keys(routes).forEach(function(key) {
    observer.observe(routes[key].screen, { attributes: true, attributeFilter: ['class'] });
  });
  window.addEventListener('popstate', function(event) { restore(pathFrom(event.state)); });
});
