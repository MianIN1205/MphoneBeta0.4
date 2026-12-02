// 眠花糖机 — 更新提示（用户要的），还有给小梦的「用户还没用过的玩法」；更新提示：第一次打开时一段整体介绍，之后每次更新弹一个小窗简单说说更新了什么，样子和备份提醒一样。
// 能关、能「不再弹出更新通知」（设置 → 辅助功能里能再打开、能再看介绍）。只留最近几次的说明，不占地方。
// 进度只记在这台手机的 localStorage：mphoneSeenV（看过哪一版）、mphoneNoteOff（不再弹出）
// 每次推有用户看得到的变化时：在 WN_NOTES 最前面加一条（v 写 bump 之后的版本号，d 写日期「M月D日」），旧的超过 5 条就删掉

var WN_INTRO = [
  '眠花糖机 · Muse 是一台和角色们一起生活的小手机。',
  '· 先去「设置」填好 API，才能和角色聊天',
  '· Chat：和角色私聊、建群；聊天窗口像微信，剧情窗口一起演一段故事；打完字点 ❄️ 请 TA 回复',
  '· 桌面上的书架、花房、星星瓶、慢信、盲盒、桌宠、记忆库……都是和角色有关的小地方',
  '· Prompt 页放世界书、预设和文风',
  '· 不懂的可以问消息列表最上面的 MianIN',
  '· 记得常备份：iPhone 删掉桌面图标会连数据一起清空'
];
var WN_NOTES = [
  { v: 206, d: "12月2日", items: ["启动反馈｜打开小手机时，脚本下载和本地数据读取可以同时开始。桌面出现后，点图标会显示「正在打开」，准备好后进入选中的应用。","修改资料｜键盘弹出后，可滚动中间的表单。标题、取消和保存留在框内。","更新提醒｜「拒收TD」退订通知。「知道了」确认本版。「关闭」会在下次打开时再提醒。已进入应用时，通知会等回到桌面再弹。"] },
  { v: 205, d: '12月2日', items: ['侧滑关闭弹窗时走取消或关闭，剧情存档编辑先退回列表。', '停在聊天室切到后台后可触发主动消息，查看聊天不会重算间隔。'] },
  { v: 204, d: '12月2日', items: ['应用、子页与弹窗统一逐层返回。', '语音和视频通话侧滑收起，保留状态栏入口或视频浮窗。'] },
  { v: 203, d: '12月2日', items: ['Chat 内支持按页面层级返回，从角色设置回到对话、聊天列表和桌面。', '「见面」加上 Live2D 页签，模型功能待开发。'] },
  { v: 202, d: '12月2日', items: ['桌面沙漏「见面」开放草稿，包含相机头像叠加与 StackChan 设备页。实体配对暂未开放。'] },
  { v: 201, d: '12月2日', items: ['私聊恢复按分隔符分条，HTML 和表情包去掉外框。', '主 API 整理语音识别和测试入口，新增可选的副识图模型。', '主动消息遇到临时连接问题会补试，报错会标明来源。'] },
  { v: 200, d: '12月2日', items: ['私聊试跑更口语的接话、主动分享和回复长度规则。', '世界书可以随当前模型匹配，拓展栏简化展开和批量关联。'] },
  { v: 199, d: '12月1日', items: ['新增外链分享卡片、网页读取工具和聊天内互动网页。', '日记可以导出长图，备份支持分区导出。', '安卓系统分享入口开始内测。'] },
  { v: 198, d: '11月30日', items: ['更新提醒的标题会显示当前版本号。'] },
  { v: 197, d: '11月30日', items: ['角色发新动态时，底栏「动态」会亮红点。可以从动态页或「此刻」看掉提醒。', '群聊显示群昵称，支持分别引用角色本名、备注和群昵称。', '长按菜单的文字保持一行，报错菜单会收窄。'] },
  { v: 196, d: '11月30日', items: ['普通角色资料新增网名，支持手动填写或由角色在私聊里更新。', '角色名称宏优先使用本名，空着时沿用备注。'] },
  { v: 195, d: '11月30日', items: ['修复关闭载入页后刷新时的闪屏。', '修正通话播放器宽度、镜头状态和角色语音开关，避免显示或朗读内部记忆标签。'] },
  { v: 194, d: '11月30日', items: ['视频通话支持连续拍照、实时编辑文字画面和查看通话说明。', '原音模式优先让角色听录音，并可选择本次通话的备用语音识别。', '通话按当前对话检索世界书和记忆，系统提示更易区分。'] },
  { v: 193, d: '11月30日', items: ['语音和视频通话延续角色人设与聊天前情，支持开麦自动拾音和手动攒消息后请求回复。', '视频通话可选前后置、虚拟图片或文字画面，收起后可拖动浮窗。', '通话记录按句保留文字、原音和发出的画面，后续聊天可接上通话文字。'] },
  { v: 192, d: '11月29日', items: ['设置各分栏、外观和 Prompt 的底部现在会显示当前版本号。'] },
  { v: 191, d: '11月29日', items: ['后台保活撤下系统媒体控制，并补充安卓后台设置提示。', '短屏桌面适配，优化表情包导入与批量管理。', '更新聊天长按菜单，报错提示可多选删除。', '调整语音识别预设和默认设置，更新大锅饭直连饭票与领取界面。'] },
  { v: 189, d: '11月29日', items: ['使用独立语音识别配置时，识别失败会在原接口报错。修正语音未播出时的按钮状态。'] },
  { v: 188, d: '11月28日', items: ['没开「使用语音模型」也能发语音条，只是文字。打开以后点播放才转成声音，以前的文字语音条也能再转。语音识别可以拉取能听声音的模型。聊天里没转全时，会提醒去那里填。'] },
  { v: 187, d: '11月28日', items: ['角色扩展里，声音卡片有「使用语音模型」，打开后点语音条的播放才朗读，读过的声音会留下。旁边有生图卡片，写这个人长什么样，中文英文都行。语音和照片都是想发才发。角色的语音条和自己发的是同一种。'] },
  { v: 186, d: '11月28日', items: ['语音 API 打开默认 MiniMax。角色扩展里有声音卡片。生图可以分开存画师串和负面，测试图能存原图。时间和电量分开，电量感知默认开着，不想被盯可以关掉。'] },
  { v: 185, d: '11月28日', items: ['通话改成小菜单，语音和视频分开。私聊不加红包，群聊不加转账，群红包可以拼手气、均分或专属。骰子、猜拳和硬币在自带表情里。美化可以改小字背景的颜色和透明度。'] },
  { v: 184, d: '11月28日', items: ['群设置补上总结、翻译和时区，美化跟私聊同一套。世界书抽屉改成和拓展栏一样。小梦开场不再挂「打开使用指南」。'] },
];

// 好几次更新没看：合成一个，按日期排成时间线（同一天的放一起，新的在上面；用户要的，不一条条弹、也不只弹最后一次）
function wnTimeline(notes) {
  var out = [], last = null;
  notes.forEach(function(n) {
    if (n.d !== last) { if (out.length) out.push(''); out.push('【' + (n.d || '更新') + '】'); last = n.d; }
    n.items.forEach(function(t) { out.push('· ' + t); });
  });
  return out;
}
function wnGet(k) { try { return mphoneLocal.getItem(k); } catch (_) { return null; } }
function wnSet(k, v) { try { if (v === null) mphoneLocal.removeItem(k); else mphoneLocal.setItem(k, v); } catch (_) {} }
function wnSetEnabled(enabled) {
  wnSet('mphoneNoteOff', enabled ? null : '1');
  var toggle = document.getElementById('wnNotesOn');
  if (toggle) toggle.checked = enabled;
}
function wnShow(title, lines, okText, offText, onOff, onRead) {
  var ov = document.createElement('div');
  ov.className = 'mine-acc-overlay open';
  ov.innerHTML = '<div class="mine-acc-modal"><div class="mine-acc-title"></div><div class="stk-hint wn-text"></div>' +
    '<div class="mine-acc-actions"><button class="mine-acc-btn mine-acc-btn-close"></button><button class="mine-acc-btn mine-acc-btn-add"></button></div></div>';
  ov.querySelector('.mine-acc-title').textContent = title;
  var content = ov.querySelector('.wn-text');
  content.textContent = lines.join('\n');
  ov.querySelector('.wn-text').style.cssText = 'white-space:pre-line;font-size:12.5px;color:#776;max-height:50vh;overflow-y:auto;';
  var off = ov.querySelector('.mine-acc-btn-close'), ok = ov.querySelector('.mine-acc-btn-add');
  off.textContent = offText; ok.textContent = okText;
  ok.addEventListener('click', function() { ov.remove(); if (onRead) onRead(); });
  if (onRead) {
    ov.classList.add('wn-update-overlay');
    content.replaceChildren();
    lines.forEach(function(line) {
      if (!line) return;
      var item = document.createElement('div');
      var split = line.indexOf('｜');
      if (split >= 0) {
        var heading = document.createElement('strong');
        heading.textContent = line.slice(0, split).replace(/^· /, '');
        item.append(document.createTextNode('· '), heading, document.createTextNode('  ' + line.slice(split + 1)));
      } else {
        item.textContent = line;
        if (line.startsWith('【')) item.className = 'wn-date';
      }
      content.appendChild(item);
    });
    off.setAttribute('aria-label', '拒收TD，退订更新通知');
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'mine-acc-btn wn-close';
    close.textContent = '关闭';
    close.title = '下次打开时再提醒';
    close.addEventListener('click', function() { ov.remove(); });
    ok.parentElement.appendChild(close);
  }
  off.addEventListener('click', function() { ov.remove(); if (onOff) onOff(); });
  (document.querySelector('.phone') || document.body).appendChild(ov);
}
// 打开时看一次：没看过介绍 → 介绍（带上这次的更新）；看过 → 只说比上次新的那几条
function wnCheck() {
  var cur = parseInt(MPHONE_V, 10), seen = parseInt(wnGet('mphoneSeenV'), 10);
  var fresh = WN_NOTES.filter(function(n) { return !(n.v <= seen); });
  if (seen >= cur) return;
  if (!seen) {
    wnSet('mphoneSeenV', String(cur));
    var lines = WN_INTRO.concat(fresh.length ? ['', '最近更新：'].concat(wnTimeline(fresh)) : []);
    wnShow('欢迎来到眠花糖机', lines, '确认', '拒收', function() { wnSetEnabled(false); });
    return;
  }
  if (!fresh.length || wnGet('mphoneNoteOff')) return;
  if (document.querySelector('.wn-update-overlay.open')) return;
  function markRead() { wnSet('mphoneSeenV', String(cur)); }
  wnShow('眠花糖机更新 · v' + cur, wnTimeline(fresh), '知道了', '拒收TD', function() {
    markRead();
    wnSetEnabled(false);
    showToast('已退订更新通知，设置 → 辅助功能里可以重新开启', 'plain');
  }, markRead);
}
onMphoneReady(function() {
  mphoneBootVisible.then(function() {
    function occupied() {
      return document.querySelector('#backupRemindOverlay.open, .app-screen.active, #settingsScreen.active');
    }
    if (!occupied()) { wnCheck(); return; }
    var observer = new MutationObserver(function() {
      if (occupied()) return;
      observer.disconnect();
      wnCheck();
    });
    observer.observe(document.querySelector('.phone'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
});

// 设置 → 辅助功能：更新后告诉我 / 再看一次介绍
(function() {
  var t = document.getElementById('wnNotesOn'), b = document.getElementById('wnIntroBtn');
  if (t) {
    t.checked = !wnGet('mphoneNoteOff');
    t.addEventListener('change', function() { wnSetEnabled(this.checked); });
  }
  if (b) b.addEventListener('click', function() {
    wnShow('眠花糖机', WN_INTRO.concat(WN_NOTES.length ? ['', '最近更新：'].concat(wnTimeline(WN_NOTES)) : []), '确认', '关闭');
  });
})();

// 给小梦：用户还没用过的玩法（用户问「有什么好玩的」时祂挑几个介绍）
function wnUnusedFeatures() {
  var out = [];
  if (!charList.some(function(c) { return c.isGroup; })) out.push('群聊（消息页右上 + →「新建群聊」，能投票、抽奖、发红包、说悄悄话）');
  if (typeof assetStore !== 'undefined' && !assetStore.cyber.length) out.push('盲盒（桌面「盲盒」，用钱包里的钱抽，也能让 AI 做一套某部番的周边）');
  if (typeof letters !== 'undefined' && !letters.length) out.push('慢信（桌面「慢信」，写给未来的自己或角色，到日子才能拆）');
  if (typeof garden !== 'undefined' && !(garden && garden.species)) out.push('花房（桌面「花房」，养一盆花，还能分享给角色让 TA 悄悄来照顾）');
  if (typeof bookMetas !== 'undefined' && !bookMetas.length) out.push('一起看（书架右上「导入图书」放一本小说，聊天加号第二页「一起看」，边看边聊）');
  if (typeof petCfg !== 'undefined' && !(petCfg.pets || []).length) out.push('桌宠（桌面「桌宠」，捏一只像素小动物，或者用 Q 版的 TA）');
  if (typeof stars !== 'undefined' && !stars.length) out.push('星星瓶（角色每天会折一颗星星写给你，偶尔还有匿名的）');
  if (typeof assetStore !== 'undefined' && !assetStore.real.length) out.push('现实持有（我的 → 资产，记下现实里的东西，聊天时角色也能帮你记）');
  return out;
}
