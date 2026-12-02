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

// 同文档历史按页面和弹层逐级返回，关闭优先走原有控件的清理逻辑。
onMphoneReady(function() {
  var layerBack = {
    '.private-call-screen:not([hidden])': function(layer) { layer.querySelector('[data-minimize]').click(); },
    '.private-call-options:not([hidden])': function(layer) { layer.querySelector('[data-options-done], [data-camera-done]').click(); },
    '.private-call-help[open]': function(layer) { layer.close(); },
    '.wb-ctx-overlay': function() { wbCloseMenu(); },
    '#appReader.chat-open #readerChat': function() { setReaderChat(false); }
  };
  var layerSelectors = Object.keys(layerBack);
  var selector = [
    '.app-screen.active', '#settingsScreen.active', '.pf-detail-view.open',
    '.mine-acc-overlay.open', '.new-chat-overlay.open', '.modal-overlay.open',
    '.book-new-overlay.open', '.book-del-confirm-overlay.open',
    '.shelf-full-overlay.open', '.img-picker-overlay.open',
    '.book-viewer-backdrop.open', '.img-viewer.open', '.cr-status-panel.open',
    '[data-mphone-back]:not([hidden])',
    '.msg-ctx-menu.open', '.cr-select-bar.open', '.notes-popup.open', '.album-pop.open',
    '.feed-comment-bar.open', '#crPlusPanel.open', '#crEmojiPanel.open', '#crQuickPop.open', '#voicePop.open'
  ].concat(layerSelectors).join(',');
  var dismissSelector = [
    '.back-btn', '.pf-back-btn', '.btn-cancel', '[data-close]',
    '[data-act="cancel"]', '[aria-label="关闭"]', '[aria-label="取消"]', 'button[id$="Close"]', 'button[id$="Cancel"]'
  ].join(',');
  var path = [], traversing = false, serial = 0;
  var virtualIds = new WeakMap(), knownLayers = new Map(), observedLayers = new WeakSet();
  var dismiss = {
    crQuickPop: function() { closeQuickPop(); },
    crPlusPanel: function() { closeCrPlusPanel(); },
    crEmojiPanel: function() { closeCrPlusPanel(); },
    crStatusPanel: function() { closeStatusPanel(); },
    voicePop: function() { closeVoicePop(); },
    msgCtxMenu: function() { closeMsgCtx(); },
    crSelectBar: function() { exitMsgSelect(); },
    albumPop: function() { closeAlbumPick(); },
    callPop: function() { closeCallPick(); },
    feedCommentBar: function() { closeFeedComment(); }
  };

  function layerKey(layer) {
    if (layer.id) return layer.id;
    if (!virtualIds.has(layer)) virtualIds.set(layer, 'transient-layer-' + (++serial));
    return virtualIds.get(layer);
  }
  function getEntry(layer) {
    var item = { page: layerKey(layer) };
    if (layer === appChatRoom) item.charId = (charList[openingChatCharIdx] || {}).id;
    if (layer === appCharSetting) {
      item.charId = (charList[editingCharIndex] || {}).id || null;
      item.view = csRoomLookView;
    }
    return item;
  }
  function visible(layer) {
    if (!layer.isConnected || !layer.matches(selector)) return false;
    var parent = layer.parentElement && layer.parentElement.closest('.app-screen, #settingsScreen, .pf-detail-view');
    if (parent && !parent.matches(selector)) return false;
    return !layer.closest('[hidden]') && getComputedStyle(layer).display !== 'none';
  }
  function readLayers() {
    var active = new Map();
    document.querySelectorAll(selector).forEach(function(layer) {
      if (!visible(layer)) return;
      var entry = getEntry(layer);
      active.set(entry.page, entry);
      observedLayers.add(layer);
      knownLayers.set(entry.page, layer);
    });
    var sequence = [];
    path.forEach(function(entry) {
      if (!active.has(entry.page)) return;
      sequence.push(active.get(entry.page));
      active.delete(entry.page);
    });
    // 外层页面与其局部弹窗在同一事件中打开时，DOM 顺序会先记录外层。
    active.forEach(function(value) { sequence.push(value); });
    knownLayers.forEach(function(layer, key) { if (!layer.isConnected) knownLayers.delete(key); });
    return sequence;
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
  function append(current, next) {
    for (var i = current.length + 1; i <= next.length; i++) write('pushState', next.slice(0, i));
    path = next;
  }
  function update() {
    if (traversing) return;
    var next = readLayers(), common = prefix(path, next);
    if (common === path.length) { append(path, next); return; }
    // 同一层切角色或弹窗换页，沿用已经建立的历史位置。
    if (common === path.length - 1 && next.length >= path.length) {
      path = next.slice(0, path.length);
      write('replaceState', path);
      append(path, next);
      return;
    }
    traversing = true;
    window.history.go(common - path.length);
  }
  function close(entry) {
    var layer = knownLayers.get(entry.page) || document.getElementById(entry.page);
    if (!layer || !visible(layer)) return;
    // 通话全屏返回等同于点「收起」。状态栏和视频小窗不进入返回栈。
    var layerSelector = layerSelectors.find(function(match) { return layer.matches(match); });
    if (layerSelector) { layerBack[layerSelector](layer); return; }
    if (Object.prototype.hasOwnProperty.call(dismiss, entry.page)) {
      dismiss[entry.page]();
      return;
    }
    if (layer.dataset.mphoneBack) {
      document.getElementById(layer.dataset.mphoneBack).click();
      return;
    }
    // 弹窗可以直接提供自己的返回行为。按钮的样式不代表动作。
    if (!layer.dispatchEvent(new Event('mphone:back', { cancelable: true }))) return;
    var controls = layer.querySelectorAll(dismissSelector + ', button');
    var closeLabel = /^(取消|关闭|返回|收好|知道了)$/;
    var button = Array.from(controls).find(function(control) {
      var owner = control.closest(selector);
      return owner === layer && !control.disabled && control.getClientRects().length &&
        (control.matches(dismissSelector) || closeLabel.test(control.textContent.trim()));
    });
    if (button) button.click();
    if (visible(layer) && layer.classList.contains('open')) {
      // 有些弹窗只注册了点遮罩关闭，必须触发其清理回调。
      layer.click();
      if (visible(layer) && layer.classList.contains('open')) layer.classList.remove('open');
    }
  }
  function open(entry) {
    var idx = entry.charId == null ? -1 : findCharIdx(entry.charId);
    if (entry.page === 'appChatRoom' && idx >= 0) {
      renderChatCharList();
      var card = document.querySelector('#chatCharList .chat-char-card[data-index="' + idx + '"]');
      if (card) card.click();
    } else if (entry.page === 'appCharSetting' && (idx >= 0 || entry.charId == null)) {
      openCharSetting(idx, null, true, entry.view || null);
    } else {
      var layer = document.getElementById(entry.page);
      if (!layer || !layer.matches('.app-screen, #settingsScreen')) return;
      var dock = document.getElementById(entry.page === 'settingsScreen' ? 'dockSettings' : entry.page.replace(/^app/, 'dock'));
      if (dock) dock.click();
    }
  }
  function restore(target) {
    var current = readLayers(), common = prefix(current, target);
    current.slice(common).reverse().forEach(close);
    for (var i = common; i < target.length; i++) {
      open(target[i]);
      if (readLayers().length < i + 1) break;
    }
    path = readLayers();
    if (prefix(path, target) !== target.length || path.length !== target.length) write('replaceState', path);
  }
  function pathFrom(state) {
    var aliases = { chat: 'appChat', room: 'appChatRoom', settings: 'appCharSetting' };
    var saved = state && state.mphoneChatPath;
    return Array.isArray(saved) ? saved.filter(function(entry) {
      return entry && typeof entry.page === 'string';
    }).map(function(entry) {
      return Object.assign({}, entry, { page: aliases[entry.page] || entry.page });
    }) : [];
  }

  var saved = pathFrom(window.history.state);
  if (saved.length) restore(saved);
  else write('replaceState', path);
  var observer = new MutationObserver(function(records) {
    if (records.some(function(record) {
      if (record.type === 'attributes') return record.target.matches(selector) || observedLayers.has(record.target);
      return Array.from(record.addedNodes).concat(Array.from(record.removedNodes)).some(function(node) {
        return node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector));
      });
    })) update();
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'data-mphone-back'] });
  window.addEventListener('popstate', function(event) {
    var target = pathFrom(event.state);
    if (traversing) {
      // 页面按钮已完成关闭，保留同一动作中随后打开的页面。
      traversing = false;
      path = target;
      update();
      return;
    }
    restore(target);
  });
});
