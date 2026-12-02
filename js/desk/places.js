// 眠花糖机 — 桌面上的花房、星星瓶、灯塔、见面：打开 / 返回（花房内容在 greenhouse.js，星星瓶在 starjar.js；灯塔尚未开放）

// 桌面编辑模式下点图标不会打开（见 js/desk/widgets.js）
['Greenhouse', 'StarJar'].forEach(function(name) {
  var screen = document.getElementById('app' + name);
  document.getElementById('dock' + name).addEventListener('click', function() { screen.classList.add('active'); });
  document.getElementById('back' + name).addEventListener('click', function() { screen.classList.remove('active'); });
});
// 灯塔暂未开放（盲盒在 blindbox.js）：点了不进去，弹个小提示（用户要的）。做好了再改回上面那样打开
['Lighthouse'].forEach(function(name) {
  document.getElementById('dock' + name).addEventListener('click', function() { showToast('还在开发中，敬请期待～', 'plain'); });
});

// 「见面」的 AR 画面只留在本机。离开页面或切换标签时关闭摄像头。
(function() {
  var screen = document.getElementById('appMeet');
  var stage = document.getElementById('meetStage');
  var tabs = screen.querySelectorAll('[data-meet]');
  var characters = document.getElementById('meetCharacters');
  var currentCharacter = '';
  var presence = document.getElementById('meetPresence');
  var avatar = document.getElementById('meetAvatar');
  var name = document.getElementById('meetName');
  var scale = document.getElementById('meetScale');
  var video = document.getElementById('meetCamera');
  var toggle = document.getElementById('meetCameraToggle');
  var status = document.getElementById('meetCameraStatus');
  var activePage = 'ar', cameraRequest = 0, pointer = null;
  var scheduleHint = '可以拖动头像。相机画面仅在本机预览。';

  function stopCamera() {
    cameraRequest++;
    if (video.srcObject) video.srcObject.getTracks().forEach(function(track) { track.stop(); });
    video.srcObject = null;
    video.hidden = true;
    toggle.disabled = false;
    toggle.textContent = '打开相机';
    status.textContent = scheduleHint;
  }

  function paintCharacter() {
    var char = charList.find(function(item) { return String(item.id) === currentCharacter; });
    Array.from(characters.querySelectorAll('button')).forEach(function(button) {
      button.setAttribute('aria-pressed', String(button.dataset.character === currentCharacter));
    });
    presence.hidden = !char;
    scale.disabled = !char;
    if (!char) return;
    paintCharAvatar(avatar, char);
    name.textContent = char.charAlias || char.charName || '未命名';
    avatar.textContent = char.charAvatar ? '' : Array.from(name.textContent)[0];
  }

  function selectPage(page) {
    activePage = page;
    document.getElementById('meetAr').hidden = page !== 'ar';
    document.getElementById('meetStackChan').hidden = page !== 'stackchan';
    document.getElementById('meetLive2D').hidden = page !== 'live2d';
    screen.querySelector('.meet-nav').dataset.page = page;
    tabs.forEach(function(tab) {
      tab.setAttribute('aria-pressed', String(tab.dataset.meet === page));
    });
    if (page !== 'ar') stopCamera();
  }

  document.getElementById('dockMeet').addEventListener('click', function() {
    var choices = charList.filter(function(char) { return !char.isGroup && !char.builtinAssistant; });
    if (!choices.some(function(char) { return String(char.id) === currentCharacter; })) {
      currentCharacter = choices.length ? String(choices[0].id) : '';
    }
    characters.replaceChildren();
    characters.hidden = !choices.length;
    choices.forEach(function(char) {
      var label = char.charAlias || char.charName || '未命名';
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'meet-character';
      button.dataset.character = String(char.id);
      button.title = label;
      button.setAttribute('aria-label', label);
      paintCharAvatar(button, char);
      if (!char.charAvatar) button.textContent = Array.from(label)[0];
      button.addEventListener('click', function() {
        currentCharacter = button.dataset.character;
        paintCharacter();
      });
      characters.appendChild(button);
    });
    paintCharacter();
    screen.classList.add('active');
  });
  document.getElementById('backMeet').addEventListener('click', function() {
    stopCamera();
    screen.classList.remove('active');
  });
  tabs.forEach(function(tab) {
    tab.addEventListener('click', function() { selectPage(tab.dataset.meet); });
  });
  scale.addEventListener('input', function() { stage.style.setProperty('--meet-avatar-size', scale.value + 'px'); });

  function position(event) {
    var rect = stage.getBoundingClientRect();
    var x = Math.max(10, Math.min(90, (event.clientX - rect.left) / rect.width * 100));
    var y = Math.max(12, Math.min(86, (event.clientY - rect.top) / rect.height * 100));
    presence.style.left = x + '%';
    presence.style.top = y + '%';
  }
  presence.addEventListener('pointerdown', function(event) {
    if (pointer !== null) return;
    pointer = event.pointerId;
    presence.setPointerCapture(pointer);
  });
  presence.addEventListener('pointermove', function(event) {
    if (event.pointerId === pointer) position(event);
  });
  presence.addEventListener('lostpointercapture', function() { pointer = null; });
  document.addEventListener('visibilitychange', function() {
    if (document.hidden && screen.classList.contains('active')) stopCamera();
  });

  toggle.addEventListener('click', async function() {
    if (video.srcObject) { stopCamera(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status.textContent = '当前浏览器或页面无法使用相机。';
      return;
    }
    var request = ++cameraRequest;
    toggle.disabled = true;
    status.textContent = '正在请求相机权限…';
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (request !== cameraRequest || activePage !== 'ar' || !screen.classList.contains('active')) {
        stream.getTracks().forEach(function(track) { track.stop(); });
        return;
      }
      video.srcObject = stream;
      video.hidden = false;
      toggle.textContent = '关闭相机';
      status.textContent = scheduleHint;
    } catch (error) {
      if (request === cameraRequest) status.textContent = error.name === 'NotAllowedError' ? '相机权限未开启。' : '无法打开相机，请检查设备。';
    } finally {
      if (request === cameraRequest) toggle.disabled = false;
    }
  });
})();
