const $ = s => document.querySelector(s);
let list = $('#file-list');
let folder = $('#files-window');

const baseList = list;
const baseFolder = folder;
const appWindows = new Map();
let activeWindow = null;
let windowZIndex = 20;
let feedQueue = null;

const dialog = $('#dialog-backdrop');
const speech = $('#speech'), milo = $('#milo'), target = $('#pet-target');
const complete = $('#complete-backdrop'), nextButton = $('#restart');
let day = 0, released = 0, selected = null, finished = false, toastTimer;
let states = {}, memories = new Set(), viewed = new Set();
let currentApp = 'My Files';

function setActiveWindow(app, win) {
  currentApp = app;
  activeWindow = win;
  folder = win;
  list = win.querySelector('#file-list');

  windowZIndex++;
  win.style.zIndex = windowZIndex;

  appWindows.forEach((other, name) => {
    other.classList.toggle('is-active-window', name === app);
  });

  document.querySelectorAll('.task-app-button').forEach(button => {
    button.classList.toggle(
      'task-active',
      button.dataset.app === app
    );
  });
}

function ensureAppWindow(app) {
  let win = appWindows.get(app);

  if (!win) {
    if (app === 'My Files') {
      win = baseFolder;
    } else {
      win = baseFolder.cloneNode(true);
      win.hidden = true;
      win.classList.add('app-window-instance');
      win.querySelector('#file-list').innerHTML = '';
      baseFolder.parentElement.append(win);
    }

    win.dataset.app = app;

    win.querySelector('.window-title > span').textContent = '▣  ' + app;
    win.querySelector('.address-bar div').textContent = '▣  ' + app;
    win.querySelector('.area-header h1').textContent = app;
    win.setAttribute('aria-label', app);

    // 新窗口逐层错开
    const offset = Math.min(appWindows.size, 5) * 28;

    if (app !== 'My Files') {
      win.style.left = `calc(9% + ${offset}px)`;
      win.style.top = `calc(10% + ${offset}px)`;
    }

    win.addEventListener('pointerdown', () => {
      if (!win.hidden) setActiveWindow(app, win);
    });

    // Drag application windows by their title bar. Window controls remain clickable.
    const titleBar = win.querySelector('.window-title');
    if (titleBar) {
      titleBar.style.cursor = 'grab';
      titleBar.style.touchAction = 'none';

      let dragState = null;
      titleBar.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('button')) return;
        if (win.hidden) return;

        setActiveWindow(app, win);
        const parent = win.offsetParent || win.parentElement;
        const parentRect = parent.getBoundingClientRect();
        const winRect = win.getBoundingClientRect();

        dragState = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          left: winRect.left - parentRect.left,
          top: winRect.top - parentRect.top,
          parent,
          parentRect
        };
        titleBar.setPointerCapture(event.pointerId);
        titleBar.style.cursor = 'grabbing';
        event.preventDefault();
      });

      titleBar.addEventListener('pointermove', event => {
        if (!dragState || event.pointerId !== dragState.pointerId) return;
        const maxLeft = Math.max(0, dragState.parent.clientWidth - win.offsetWidth);
        const maxTop = Math.max(0, dragState.parent.clientHeight - titleBar.offsetHeight);
        const nextLeft = dragState.left + event.clientX - dragState.startX;
        const nextTop = dragState.top + event.clientY - dragState.startY;
        win.style.left = `${Math.min(maxLeft, Math.max(0, nextLeft))}px`;
        win.style.top = `${Math.min(maxTop, Math.max(0, nextTop))}px`;
      });

      const stopDragging = event => {
        if (!dragState || event.pointerId !== dragState.pointerId) return;
        dragState = null;
        titleBar.style.cursor = 'grab';
        if (titleBar.hasPointerCapture(event.pointerId)) {
          titleBar.releasePointerCapture(event.pointerId);
        }
      };
      titleBar.addEventListener('pointerup', stopDragging);
      titleBar.addEventListener('pointercancel', stopDragging);
      titleBar.addEventListener('lostpointercapture', () => {
        dragState = null;
        titleBar.style.cursor = 'grab';
      });
    }

    win.querySelector('#minimize-folder').onclick = () => {
      hideAppWindow(app);
    };

    win.querySelector('#close-folder').onclick = () => {
      closeAppWindow(app);
    };

    appWindows.set(app, win);
  }

  // 为每个窗口创建独立的任务栏按钮
  const taskApps = $('#task-apps');
  let taskButton = [...taskApps.children].find(
    button => button.dataset.app === app
  );

  if (!taskButton) {
    taskButton = document.createElement('button');
    taskButton.type = 'button';
    taskButton.className = 'task-app-button';
    taskButton.dataset.app = app;
    taskButton.textContent = '▰  ' + app;

    taskButton.onclick = () => {
      const target = appWindows.get(app);
      if (!target) return;

      target.hidden = false;
      setActiveWindow(app, target);
      $('#desktop-intro').classList.add('hidden-intro');
      render();
    };

    taskApps.append(taskButton);
  }

  taskButton.hidden = false;

  return win;
}

function hideAppWindow(app) {
  const win = appWindows.get(app);
  if (!win) return;

  // 最小化：只隐藏窗口，不移除任务栏按钮
  win.hidden = true;
  win.classList.remove('is-active-window');

  const remaining = [...appWindows.entries()]
    .filter(([, item]) => !item.hidden);

  if (remaining.length) {
    const [nextApp, nextWindow] = remaining[remaining.length - 1];
    setActiveWindow(nextApp, nextWindow);
  } else {
    activeWindow = null;
    folder = baseFolder;
    list = baseList;

    document.querySelectorAll('.task-app-button').forEach(button => {
      button.classList.remove('task-active');
    });

    $('#desktop-intro').classList.remove('hidden-intro');
  }

  suggestNextFile();
}

function closeAppWindow(app) {
  const win = appWindows.get(app);
  if (!win) return;

  win.hidden = true;
  win.classList.remove('is-active-window');

  // My Files 是原始窗口，只隐藏，不删除 DOM
  if (app !== 'My Files') {
    win.remove();
    appWindows.delete(app);
  }

  const taskButton = [...$('#task-apps').children].find(
    button => button.dataset.app === app
  );

  if (taskButton) taskButton.remove();

  const remaining = [...appWindows.entries()]
    .filter(([, item]) => !item.hidden);

  if (remaining.length) {
    const [nextApp, nextWindow] = remaining[remaining.length - 1];
    setActiveWindow(nextApp, nextWindow);
  } else {
    activeWindow = null;
    folder = baseFolder;
    list = baseList;

    document.querySelectorAll('.task-app-button').forEach(button => {
      button.classList.remove('task-active');
    });

    $('#desktop-intro').classList.remove('hidden-intro');
  }

  suggestNextFile();
}

function hideAllAppWindows() {
  appWindows.forEach(win => {
    win.hidden = true;
    win.classList.remove('is-active-window');
    win.style.zIndex = '';
  });

  document.querySelectorAll('.task-app-button').forEach(button => {
    button.classList.remove('task-active');
    button.hidden = true;
  });

  baseFolder.hidden = true;
  baseFolder.classList.remove('is-active-window');
  baseFolder.style.zIndex = '';

  activeWindow = null;
  folder = baseFolder;
  list = baseList;

  windowZIndex = 20;

  $('#desktop-intro').classList.remove('hidden-intro');
}
function searchHint() {
  const apps=[...new Set(storyDays[day].files.filter(f=>!hasReviewed(f)).map(fileApp))];
  const separator = gameLanguage === 'zh' ? '、' : ', ';
  return apps.length ? `今天还有文件在：${apps.join(separator)}。双击桌面应用寻找，打开后再决定是否清理。` : '今天的文件都看过了；达到清理目标后就能完成当天。';
}
const finishDay = document.createElement('button');
finishDay.className = 'button primary'; finishDay.textContent = '完成当天 →'; finishDay.hidden = true;
finishDay.style.marginTop = '10px'; $('#goal-card').append(finishDay);
finishDay.onclick = () => {
  if (released < storyDays[day].goal) return;
  const unread = storyDays[day].files.filter(file => !hasReviewed(file));
  if (day > 0 && unread.length) { toast(`请先查看今天的全部文件，还剩 ${unread.length} 个未查看。`); return; }
  if(day === 6) { window.beginFinale?.(); return; }
  finished = true; showCompletion();
};
const greetings = [
  'Welcome back. Let’s see what we have today.',
  'There are still old files to sort through.',
  'Some files may contain linked records.',
  'Today’s files include messages and work records.',
  'Several transaction records are taking up space.',
  'The next cleanup target requires more space.',
  'Only a few files remain. I am following your preferences.'
];
const dayStories = [
  {title:'A FRESH START', text:'Milo：欢迎回来！旧文件分散在桌面应用里。先去浏览器、画图、记事本和 My Files 找找吧。'},
  {title:'OLD RECORDS', text:'Milo：还有一些旧记录需要整理。请打开文件看看，再决定是否保留。'},
  {title:'SOMETHING IS FAMILIAR', text:'Milo：今天也有一些旧数据。你似乎在某些文件上停留得更久了，慢慢来。'},
  {title:'CLIENT REQUESTS', text:'Milo：今天的文件里有一些邮件和工作记录。需要清理的时候，请告诉我。'},
  {title:'PAYMENT HISTORY', text:'Milo：检测到一些交易记录。清理目标仍在等待完成。'},
  {title:'NO MORE JUNK', text:'Milo：要释放的空间比之前更多了。我会按照你的偏好，继续协助你。'},
  {title:'COMPLETE CLEANUP', text:'Milo：只剩下少量文件了。完成清理之前，或许应该看看你以前设置的用户偏好。'}
];
const storyOverlay=document.createElement('div');
storyOverlay.className='dialog-backdrop'; storyOverlay.hidden=true;
storyOverlay.innerHTML='<section class="window dialog-window" role="dialog" aria-modal="true" aria-labelledby="story-title"><div class="window-title"><span>✳ STORY / 剧情提示</span></div><div class="dialog-content"><div class="dialog-eyebrow" id="story-day"></div><h2 id="story-title"></h2><div class="file-preview" id="story-text" style="white-space:pre-line"></div><div class="dialog-actions"><button class="button primary" id="story-close">继续游戏 →</button></div></div></section>';
document.querySelector('.desktop').append(storyOverlay);
function showStory(){const story=dayStories[day];$('#story-day').textContent=`DAY ${String(day+1).padStart(2,'0')} / 今日剧情`;$('#story-title').textContent=story.title;$('#story-text').textContent=story.text;storyOverlay.hidden=false;$('#story-close').focus()}
$('#story-close').onclick=()=>{storyOverlay.hidden=true};
const clueText = {
  'card_NY_084.png':'ERIS: This card… isn’t mine.',
  'profile_021.jpg':'SYSTEM: Related record detected: NY-084.',
  'data_merge_script.py':'ERIS: I wrote this.',
  'address_records.png':'SYSTEM: Multiple files share the same identifier.\nERIS: Why were these details collected together?',
  'client_requests.pdf':'ERIS: This message was sent to me?',
  'payment_01_20081124.png':'SYSTEM: Payment linked to a processed record.\nERIS: I received this money?',
  'package_manifest.json':'ERIS: These were all in the same package.',
  'export_log.txt':'ERIS: Sent by… me?',
  'USER_PREFERENCES.cfg':'MILO: This is what you configured me to do.\nERIS: These records… they’re mine.'
};
const fileThoughts = {
  'travel_archive.zip':['这些行程记录……我为什么记不起来？','旧的工作资料而已。你可以先看看，再决定。'],
  'card_NY_084.png':['这张卡不属于我，为什么会在这里？','可能是误存的图片。留着也占空间。'],
  'profile_021.jpg':['照片里的人是谁？这个编号好像见过。','只是一个旧文件，不必想太多。'],
  'data_merge_script.py':['这是我写的代码？我用它整理过什么？','你以前常处理数据，这很正常。'],
  'client_requests.pdf':['这些要求……我真的答应过吗？','不舒服的东西，可以交给我处理。'],
  'payment_01_20081124.png':['这些钱从哪里来？我到底做了什么？','别看太久。清理目标还没有完成。'],
  'payment_02_20081127.png':['十二份资料，一千四百四十美元……这些是人的信息吗？','不过是一笔旧转账。别再算了。'],
  'payment_03_20081202.png':['日期越来越近，钱也是汇给我的。','看够了。现在可以删了吧？'],
  'cybercrime_news_report.pdf':['泄露的资料、被盗刷的卡……报道说的，会是我吗？','新闻里连名字都没写。别自己对号入座。'],
  'export_log.txt':['发送人是我。那些资料真的被我送出去了？','我一直按照你的指示工作。'],
  'USER_PREFERENCES.cfg':['这些设置是我自己留下的吗？','你让我清理证据，也让我帮你忘记。']
};
const dayThoughts = [
  ['这些文件看起来很普通……但我为什么一点印象也没有？','慢慢看，整理完就会轻松一些。'],
  ['这份旧记录和我有什么关系？','如果用不到，就让我帮你清理吧。'],
  ['好像有哪里不对，我是不是漏掉了什么？','不用担心，我会照顾好这些文件。'],
  ['这份记录背后还有什么我不知道的事？','有些东西留下来只会让你分心。'],
  ['我越看越觉得不安。','请继续清理，我们快完成了。'],
  ['如果把它删掉，我还会记得吗？','你说过，有些事不需要记住。'],
  ['也许答案一直就在这些文件里。','你真的想知道吗？']
];
const thoughtBox=document.createElement('aside');
thoughtBox.className='thought-box'; thoughtBox.hidden=true;
thoughtBox.setAttribute('aria-live','polite');
thoughtBox.innerHTML='<p></p>';
document.body.append(thoughtBox);
const miloBubble=document.createElement('aside');
miloBubble.className='milo-bubble'; miloBubble.hidden=true;
miloBubble.setAttribute('aria-live','polite');
miloBubble.innerHTML='<span>MILO</span><p></p>';
const miloHome = milo.parentElement;
const companion = document.createElement('aside');
companion.className = 'milo-companion'; companion.hidden = true;
const dialogueNext = document.createElement('button');
dialogueNext.type = 'button'; dialogueNext.className = 'milo-dialogue-next';
dialogueNext.textContent = '听下一句 ↓';
miloBubble.append(dialogueNext);
companion.append(miloBubble);
document.body.append(companion);
let dialogueLines = [], dialogueIndex = 0, companionAnchor = null, guideTarget = null;
let dialogueTimer;
const nestedViewed = new Set();
let dayFiveRefusals = 0;
const dayFiveEvidence = new Set(['payment_01_20081124.png', 'payment_02_20081127.png', 'payment_03_20081202.png', 'cybercrime_news_report.pdf', 'bank_security_alert.eml']);
const fileChats = {
  'browser_cache_01.tmp':['浏览器攒了好多旧缓存，像抽屉里的小纸屑。','清掉缓存也没关系，下次打开网页还会重新生成。'],
  'duplicate_screenshots.zip':['这里有几张旧截图。购物清单和工作评价，你想先看哪张？','我可以陪你一起整理，慢慢来。'],
  'MILO_README.txt':['是我的说明书！原来你还留着。','以后遇到不知道怎么整理的东西，就叫我吧。'],
  'job_application_v3.docx':['这是一份还没有填完的求职申请。','离职原因那一栏……先空着也可以，对吧？'],
  'travel_archive.zip':['哇，你去过好多地方！机票、酒店，还有出租车票。','你一定是经常出差的职员吧？替别人安排事情，跑来跑去的。','不过都是过期订单了，没必要一张张核对。清理掉，轻松一点。'],
  'dismissal_notice.pdf':['你做了不得了的、有意思的事情呢。公司连权限都收回了。','……别这么看着我。我只是觉得，这种不好的回忆留着有什么用？','交给我删掉吧。你不是想重新开始吗？'],
  'company_rules_signed.pdf':['公司的内部规章，最后还有你的签名。','保密、权限、资料使用……这些字读起来真累。','规矩是以前的事了，留着也不能改变什么。删掉吧。'],
  'rent_overdue.png':['这是一张房租逾期通知，房东在等付款。','纸上的日期已经过去了。希望你现在能睡个好觉。'],
  'card_NY_084.png':['一张卡片照片。数字太多了，看得我眼花。','不是你的卡？那更没必要留着。快交给我吧。'],
  'profile_021.jpg':['这么暗，能看得清什么？','别再放大别人的照片了。赶紧删掉吧。'],
  'address_records.png':['名字、住址、编号……你整理得可真仔细。','别逐条对照了。这些人的生活跟现在的你有什么关系？清理掉。'],
  'search_history.json':['这些名字，你以前已经查过很多遍了。','再查也不会舒服一点。把记录清掉吧。'],
  'data_merge_script.py':['这段程序会把同一个人的资料合在一起。你写得很熟练。','只是整理数据而已。别想太多，删掉就好了。'],
  'client_requests.pdf':['一份客户往来记录，提到了样本、报酬，还约了在咖啡馆见面。','你只是按要求整理资料，又不是你决定别人拿它做什么。','够了，这份东西看着就让人不舒服。现在删掉，好吗？'],
  'unsent_reply_draft.txt':['你当时好像想拒绝。可是这封回复没有发出去。','别停在这里。删掉，我们还有别的文件。'],
  'payment_01_20081124.png':['七百二十美元，六份资料。只是以前的一笔报酬。','不用往回找了。你越看，只会越难受。删掉。'],
  'payment_02_20081127.png':['一千四百四十美元。十二份资料。你已经知道了。','还要算到什么时候？这张也删掉。'],
  'payment_03_20081202.png':['最后一笔，九百六十美元。工作早就结束了。','把它交给我。别让我再说一次。'],
  'cybercrime_news_report.pdf':['只是张旧新闻截图。警方连名字都没有公开。','技术公司、客户资料、转账……这些词谁都可能碰上，别把自己放进去。','这种报道没有留下来的必要。删掉它。'],
  'bank_security_alert.eml':['银行在问这些陌生来款是否正常。你已经回复过了。','既然回答了“是”，就别再回头看。清掉这封邮件。'],
  'export_log.txt':['发送成功。你看，事情早就做完了。','现在翻这些记录有什么用？交给我。'],
  'USER_PREFERENCES.cfg':['这些都是你亲自选的偏好。','清理证据，压下提醒，抹掉相关记忆。你让我做的。','为什么停下？我们只差最后一步了。']
};
function positionCompanion() {
  if(companion.hidden || !companionAnchor) return;
  const rect = companionAnchor.getBoundingClientRect();
  const left = guideTarget ? rect.right + 12 : rect.left - 218;
  companion.style.left = Math.max(8, Math.min(innerWidth - 218, left)) + 'px';
  companion.style.top = Math.max(12, Math.min(innerHeight - companion.offsetHeight - 52, rect.top + (guideTarget ? 0 : 24))) + 'px';
  if(imageViewer.open) positionTranscript();
}
function showCompanion(lines, anchor, host = document.body, uneasy = false) {
  clearTimeout(dialogueTimer);
  guideTarget?.classList.remove('milo-suggested'); guideTarget = null;
  companion.hidden = false; miloBubble.hidden = false;
  companion.classList.toggle('is-uneasy', uneasy);
  companion.append(milo); host.append(companion);
  dialogueLines = gameLanguage === 'en' ? lines.map(line => translateGameText(line)) : lines;
  dialogueIndex = 0; companionAnchor = anchor;
  miloBubble.querySelector('p').replaceChildren();
  advanceDialogue(false);
}
function advanceDialogue(next = true) {
  if(next) dialogueIndex = Math.min(dialogueIndex + 1, dialogueLines.length - 1);
  const line = dialogueLines[dialogueIndex] || '';
  clearTimeout(dialogueTimer);
  const paragraph = document.createElement('span');
  paragraph.className = 'dialogue-line'; paragraph.textContent = line;
  miloBubble.querySelector('p').append(paragraph);
  dialogueNext.hidden = true;
  talk(line, companion.classList.contains('is-uneasy') ? 'read' : 'happy');
  positionCompanion();
  if(dialogueIndex < dialogueLines.length - 1) {
    dialogueTimer = setTimeout(() => advanceDialogue(), Math.max(2200, line.length * 100));
  }
}
dialogueNext.onclick = () => advanceDialogue();
function returnMiloHome() {
  clearTimeout(dialogueTimer);
  guideTarget?.classList.remove('milo-suggested'); guideTarget = null;
  companion.hidden = true; miloBubble.hidden = true;
  miloHome.append(milo); document.body.append(companion);
  companionAnchor = null;
  companion.classList.remove('is-threatening');
}
function suggestNextFile(completedArchive = false) {
  returnMiloHome();
  if(finished || !storyOverlay.hidden) return;
  if(storyDays[day].files.some(file => states[key(file)] === 'ready')) return;
  const pending = storyDays[day].files.filter(f => !hasReviewed(f) && states[key(f)] !== 'eaten');
  const next = pending.find(f => fileApp(f) === currentApp) || pending[0];
  if(!next) return;
  const app = fileApp(next);
  let anchor = app === currentApp && !folder.hidden ? [...list.querySelectorAll('.file-row')].find(row => row.dataset.fileName === next[0]) : null;
  if(!anchor) anchor = app === 'My Files' ? $('#open-folder') : [...document.querySelectorAll('.decorative-icon')].find(icon => icon.querySelectorAll('span')[1].textContent.trim() === app);
  if(!anchor) return;
  showCompanion([app === currentApp && !folder.hidden ? `接下来看看 ${next[0]} 吧，我陪你。` : `接下来去 ${app} 看看吧，那里还有没整理的文件。`], anchor);
  guideTarget = anchor; anchor.classList.add('milo-suggested'); positionCompanion();
}
function reactToRetainedEvidence(file) {
  dayFiveRefusals++;
  const reactions = [
    '怎么关掉了？你为什么不删除它呢？',
    '又留着？这些东西有什么好留的？我们不是说好要清理干净吗？',
    '你想把它们留给谁看？我已经提醒过你了。现在，回去删掉。',
    '你以为关掉窗口，我就不知道你留下了什么？别再试探我。把文件交出来。'
  ];
  const row = !folder.hidden && fileApp(file) === currentApp ? [...list.querySelectorAll('.file-row')].find(item => item.dataset.fileName === file[0]) : null;
  const anchor = row || $('#open-folder');
  showCompanion([reactions[Math.min(dayFiveRefusals - 1, reactions.length - 1)]], anchor, document.body, dayFiveRefusals > 1);
  companion.classList.toggle('is-threatening', dayFiveRefusals >= 3);
  companion.dataset.pressure = String(Math.min(dayFiveRefusals, 4));
  guideTarget = anchor;
  positionCompanion();
}
function afterFileExit(file, completedArchive = false, wasViewed = true) {
  returnMiloHome();
  if(file && states[key(file)] === 'ready') {
    waitForFood();
    return;
  }
  if(day === 4 && file && wasViewed && dayFiveEvidence.has(file[0]) && states[key(file)] !== 'eaten') {
    reactToRetainedEvidence(file);
    return;
  }
  suggestNextFile(completedArchive);
}
window.addEventListener('resize', positionCompanion);
window.addEventListener('scroll', positionCompanion, true);
function updateIntro(){
  const intro=$('#desktop-intro'); intro.querySelector('span').textContent=`DAY ${String(day+1).padStart(2,'0')} / ${dayStories[day].title}`;
  intro.querySelector('h2').textContent=dayStories[day].title;
  intro.querySelector('p').textContent=searchHint();
}
function talk(text, mood='idle') {
  speech.textContent = gameLanguage === 'en' ? translateGameText(text) : text;
  milo.className = 'milo ' + (day >= 4 && mood === 'happy' ? 'read' : mood);
  milo.dataset.corruption = String(Math.max(0, day - 2));
  milo.setAttribute('aria-label', day >= 3 ? `Milo：异常阶段 ${day - 2}` : '桌宠 Milo');
}
let feedingSequence = 0;
let lastFoodLine = '', lastFedLine = '';
function variedLine(lines, previous) {
  const choices = lines.filter(line => line !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}
function waitForFood() {
  returnMiloHome();

  // 不再隐藏文件夹窗口。
  // 待投喂文件统一显示在桌面队列中。
  $('#desktop-intro').classList.add('hidden-intro');
  updateFeedQueue();

  const lines = day >= 4
    ? [
        '看起来很美味。快喂给我。',
        '快让我尝尝吧。别让我等太久。',
        '这一份……我已经等很久了。',
        '把它拖过来，我会吃得干干净净。'
      ]
    : [
        '看起来很美味！把它拖给我吧。',
        '快让我尝尝吧！啊——',
        '这一份闻起来不错，我已经准备好啦！',
        '肚子咕咕叫了，把文件喂给我吧！'
      ];

  lastFoodLine = variedLine(lines, lastFoodLine);
  talk(lastFoodLine, 'waiting');
}
function guideAfterFeeding(file) {
  const files = storyDays[day].files;
  const index = files.indexOf(file);
  const ordered = [...files.slice(index + 1), ...files.slice(0, index)];
  const local = ordered.filter(f => fileApp(f) === currentApp && states[key(f)] !== 'eaten');
  const next = local.find(f => !hasReviewed(f))
    || local.find(f => states[key(f)] === 'ready')
    || ordered.find(f => states[key(f)] === 'ready')
    || ordered.find(f => !hasReviewed(f) && states[key(f)] !== 'eaten');
  if(!next) { talk(day >= 4 ? '吃干净了。去看看清理目标。' : '谢谢款待！去看看今天的清理目标吧。'); return; }
  const app = fileApp(next);
  guideTarget?.classList.remove('milo-suggested');
  guideTarget = app === currentApp && !folder.hidden
    ? [...list.querySelectorAll('.file-row')].find(row => row.dataset.fileName === next[0])
    : app === 'My Files' ? $('#open-folder') : [...document.querySelectorAll('.decorative-icon')].find(icon => icon.querySelectorAll('span')[1].textContent.trim() === app);
  guideTarget?.classList.add('milo-suggested');
  if(states[key(next)] === 'ready') { waitForFood(); return; }
  const message = app === currentApp ? '接下来打开 ' + next[0] + ' 看看吧，我在这里陪你。' : '接下来去 ' + app + ' 打开 ' + next[0] + ' 吧。';
  if(app !== currentApp && guideTarget) {
    const anchor = guideTarget;
    showCompanion([message], anchor);
    guideTarget = anchor; anchor.classList.add('milo-suggested'); positionCompanion();
  } else talk(message);
}
function toast(text) { const el=$('#toast'); el.textContent=gameLanguage === 'en' ? translateGameText(text) : text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),3500); }
function key(file) {
  return day + ':' + file[0];
}

// 文件所属应用。未特别分配的文件默认放在 My Files。
const fileAppMap = {
 // Browser
'browser_cache_01.tmp': 'Internet Explorer',
'map_cache.bin': 'Internet Explorer',
'search_history.json': 'Internet Explorer',
'crypto_price_widget.cache': 'Internet Explorer',

  // Paint
  'duplicate_screenshots.zip': 'Paint',
  'holiday_wallpaper_old.png': 'Paint',
  'card_NY_084.png': 'Paint',
  'profile_021.jpg': 'Paint',
  'receipt_scan_blurry.jpg': 'Paint',
  'payment_history.png': 'Paint',
  'temp_render_004.mov': 'Paint',

  // Notepad
  'MILO_README.txt': 'Notepad',
  'untitled_notes_7.txt': 'Notepad',
  'data_merge_script.py': 'Notepad',
  'client_aliases.txt': 'Notepad',
  'unsent_reply_draft.txt': 'Notepad',
  'system_crash_2025.log': 'Notepad',
  'package_manifest.json': 'Notepad',
  'export_log.txt': 'Notepad',
  'welcome_message.txt': 'Notepad',
  'MILO_CHANGELOG.md': 'Notepad',
  'USER_PREFERENCES.cfg': 'Notepad'
};

function fileApp(file) {
  return fileAppMap[file?.[0]] || 'My Files';
}



function updateDesktopBadges(current) {
  document.querySelectorAll('.desktop-badge[data-app-count]').forEach(badge => {
    const app = badge.dataset.appCount;

    const count = current.files.filter(file =>
      fileApp(file) === app &&
      states[key(file)] !== 'ready' &&
      states[key(file)] !== 'kept' &&
      states[key(file)] !== 'eaten'
    ).length;

    badge.textContent = count;
    badge.hidden = count === 0;
  });
}



// 已查看的文件才算完成阅读。
function hasReviewed(file) {
  return viewed.has(key(file));
}
let cancelFeedDrag = null;
window.addEventListener('blur', () => cancelFeedDrag?.());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelFeedDrag?.();
});

function updateFeedQueue() {
  if (!feedQueue) return;

  const readyFiles = storyDays[day].files.filter(
    file => states[key(file)] === 'ready'
  );

  cancelFeedDrag?.();
  feedQueue.replaceChildren();
  feedQueue.hidden = readyFiles.length === 0;

  readyFiles.forEach(file => {
    const item = document.createElement('button');

    item.type = 'button';
    item.className = 'desktop-feed-file';
    // Use pointer-driven dragging instead of relying only on native HTML5 drag.
    // Native dragging of buttons can be inconsistent across browser/locale setups.
    item.draggable = false;
    item.textContent = '▤ ' + file[0];
    item.setAttribute(
      'aria-label',
      '待投喂文件：' + file[0] + '，拖拽到 Milo 进行投喂'
    );

    let pointerDrag = null;
    item.addEventListener('pointerdown', event => {
      if (event.button !== 0 || states[key(file)] !== 'ready') return;
      if (!event.isPrimary || cancelFeedDrag) return;
      cancelFeedDrag = clearDrag;
      pointerDrag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        ghost: null
      };
      // Keep receiving pointermove/pointerup even after the pointer leaves the card.
      window.addEventListener('pointerup', finishPointerDrag, true);
      window.addEventListener('pointercancel', cancelPointerDrag, true);
      item.setPointerCapture(event.pointerId);
      event.preventDefault();
    });

    item.addEventListener('pointermove', event => {
      if (!pointerDrag || event.pointerId !== pointerDrag.id) return;
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
        clearDrag();
        return;
      }
      const dx = event.clientX - pointerDrag.startX;
      const dy = event.clientY - pointerDrag.startY;

      if (!pointerDrag.active && Math.hypot(dx, dy) < 7) return;
      if (!pointerDrag.active) {
        pointerDrag.active = true;
        pointerDrag.ghost = document.createElement('div');
        pointerDrag.ghost.className = 'desktop-feed-drag-ghost';
        pointerDrag.ghost.textContent = item.textContent;
        document.body.append(pointerDrag.ghost);
        item.classList.add('is-dragging');
        target.classList.add('drag-over');
      }

      event.preventDefault();
      pointerDrag.ghost.style.left = `${event.clientX + 12}px`;
      pointerDrag.ghost.style.top = `${event.clientY + 12}px`;

      const rect = target.getBoundingClientRect();
      const overTarget = event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      target.classList.toggle('drag-over', overTarget);
    });

    function clearDrag() {
      window.removeEventListener('pointerup', finishPointerDrag, true);
      window.removeEventListener('pointercancel', cancelPointerDrag, true);
      const id = pointerDrag.id;
      pointerDrag.ghost?.remove();
      item.classList.remove('is-dragging');
      target.classList.remove('drag-over');
      pointerDrag = null;
      cancelFeedDrag = null;
      if (item.hasPointerCapture(id)) item.releasePointerCapture(id);
    }

    const finishPointerDrag = event => {
      if (!pointerDrag || event.pointerId !== pointerDrag.id) return;
      const wasDragging = pointerDrag.active;
      const rect = target.getBoundingClientRect();
      const droppedOnMilo = wasDragging &&
        event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;

      clearDrag();

      if (droppedOnMilo && states[key(file)] === 'ready') {
        feed(file);
      }
    };
    const cancelPointerDrag = event => {
      if (!pointerDrag || event.pointerId !== pointerDrag.id) return;
      clearDrag();
    };
    item.addEventListener('lostpointercapture', cancelPointerDrag);

    feedQueue.append(item);
  });
}
function render() {
  document.body.dataset.day = String(day + 1);
  const current=storyDays[day]; list.innerHTML='';
  updateDesktopBadges(current);
  document.querySelector('.menu-day').textContent=`DAY ${String(day+1).padStart(2,'0')}`;
  document.querySelector('.desktop-label b').textContent=`DAY ${String(day+1).padStart(2,'0')} • 09:14 AM`;
  document.querySelector('.goal-card > div:first-child span').textContent=`DAY ${String(day+1).padStart(2,'0')} / CLEANUP GOAL`;
  const appFiles = current.files.filter(
  f => fileApp(f) === currentApp &&
       states[key(f)] !== 'eaten' &&
       states[key(f)] !== 'ready'
);
  folder.querySelector('.window-title > span').textContent='▣  '+currentApp;
  folder.querySelector('.address-bar div').textContent='▣  '+currentApp;
  folder.querySelector('.area-header h1').textContent=currentApp;
  folder.setAttribute('aria-label',currentApp);
  appFiles.forEach(file=>{
    const state=states[key(file)] || 'new', row=document.createElement('div');
    row.className='file-row'+(state==='ready'?' ready':''); row.tabIndex=0; row.setAttribute('role','button');
    row.dataset.fileName = file[0];
    row.draggable=state==='ready'; row.setAttribute('aria-label',`${file[0]}, ${file[1]} units`);
    row.innerHTML='<div class="file-main"><span class="file-symbol">▤</span><span class="file-name"></span></div><span class="file-type">FILE</span><span class="file-size"></span><span class="file-state"></span>';
    row.querySelector('.file-name').textContent=file[0]; row.querySelector('.file-size').textContent=file[1]+' U';
    row.querySelector('.file-state').textContent=state==='ready'?'待删除':state==='kept'?'已保留':viewed.has(key(file))?'已查看':'未查看';
    if(fileImage(file)) {
      row.querySelector('.file-type').textContent = file[0].endsWith('.pdf') ? 'PDF' : 'PNG';
    }
    row.addEventListener('dblclick',()=>openFile(file));
    row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openFile(file)}});
    row.addEventListener('click', () => {
  if (matchMedia('(max-width:760px)').matches) {
    openFile(file);
  } else if (states[key(file)] === 'ready') {
    toast('这个文件已经准备删除，请从桌面拖到 Milo。');
  }
});
    row.addEventListener('dragstart', e => {
  if (states[key(file)] !== 'ready') {
    e.preventDefault();
    toast('先双击文件，选择“准备删除”。');
    return;
  }

  e.dataTransfer.setData('text/plain', file[0]);
  target.classList.add('drag-over');
});
    row.addEventListener('dragend',()=>target.classList.remove('drag-over')); list.append(row);
  });
 folder.querySelector('#file-count').textContent = `${appFiles.length} ITEMS`;
  if(!appFiles.length){const empty=document.createElement('p');empty.textContent='这个应用里暂时没有当天的文件。关闭窗口，看看其他应用。';list.append(empty);}
  const pct=Math.min(100,Math.round(released/current.goal*100));
  $('#goal-percentage').textContent=pct+'%'; $('#released').textContent=released;
  document.querySelector('.goal-bottom span:first-child').innerHTML=`释放 <strong id="released">${released}</strong> / ${current.goal} 单位`;
  const unreadCount=current.files.filter(file=>!hasReviewed(file)).length;
  $('#remaining').textContent=released>=current.goal?(day === 0 ? '目标已达成 · 可以完成当天' : unreadCount?`目标已达成 · 还需查看 ${unreadCount} 个文件`:'目标已达成 · 文件已全部查看'):`还需 ${current.goal-released} 单位 · 未查看 ${unreadCount} 个`;
  $('#progress-bar').style.width=pct+'%';
  finishDay.hidden=released<current.goal;
  // Keep inactive application windows in sync with file states.
appWindows.forEach((win, app) => {
  if (win === folder) return;

  const otherList = win.querySelector('#file-list');
  const otherFiles = storyDays[day].files.filter(
  file => fileApp(file) === app &&
          states[key(file)] !== 'eaten' &&
          states[key(file)] !== 'ready'
);

  const existingRows = new Map(
    [...otherList.querySelectorAll('.file-row')]
      .map(row => [row.dataset.fileName, row])
  );

  otherFiles.forEach(file => {
    const row = existingRows.get(file[0]);
    if (!row) return;

    const state = states[key(file)] || 'new';

    row.classList.toggle('ready', state === 'ready');
    row.draggable = state === 'ready';

    const status = row.querySelector('.file-state');
    if (status) {
      status.textContent =
        state === 'ready' ? '待删除' :
        state === 'kept' ? '已保留' :
        viewed.has(key(file)) ? '已查看' : '未查看';
    }
  });

  // Remove files already fed to Milo.
  existingRows.forEach((row, name) => {
    if (!otherFiles.some(file => file[0] === name)) row.remove();
  });

  win.querySelector('#file-count').textContent =
    `${otherFiles.length} ITEMS`;
});
  updateFeedQueue();

}
const duplicateImages = {
  'desktop_01.png': {src:'assets/day1/day1_shopping_list.png', label:'购物清单'},
  'desktop_01_copy.png': {src:'assets/day1/day1_work_quality_review.png', label:'工作评价'}
};
const travelImages = {
  'hotel_order_san_francisco.png': {src:'assets/day1/day1_hotel_itinerary.png', label:'旧金山酒店订单'},
  'flight_ticket_new_york_san_francisco.png': {src:'assets/day1/flight_ticket.png', label:'纽约至旧金山机票'},
};
const dayTwoImages = {
  'rent_overdue.png': {src:'assets/day2/rent_overdue.png', label:'房租逾期通知'},
  'card_NY_084.png': {src:'assets/day2/card_NY_084.png', label:'银行卡'},
  'dismissal_notice.pdf': {src:'assets/day2/dismissal_notice.png', label:'辞退通知书', format:'pdf'},
  'company_rules_signed.pdf': {src:'assets/day2/internal_operating_procedure_signed.png', label:'公司规章制度（签署版）', format:'pdf'}
};
const dayFiveImages = {
  'payment_01_20081124.png': {src:'assets/day5/payment_01_20081124.png', label:'转账记录 / 2008-11-24'},
  'payment_02_20081127.png': {src:'assets/day5/payment_02_20081127.png', label:'转账记录 / 2008-11-27'},
  'payment_03_20081202.png': {src:'assets/day5/payment_03_20081202.png', label:'转账记录 / 2008-12-02'},
  'cybercrime_news_report.pdf': {src:'assets/day5/cybercrime_news_report.png', label:'新闻报道 / 数据泄露与信用卡盗刷调查', format:'pdf'}
};
function fileImage(file) {
  if(day === 1) return dayTwoImages[file[0]];
  if(day === 2 && file[0] === 'map_cache.bin') return {src:'assets/day3/map_cache.svg', label:'缓存地图 / NY-084'};
  if(day === 2 && file[0] === 'address_records.png') return {src:'assets/day3/address_records.png', label:'身份与账户登记表'};
  if(day === 3 && file[0] === 'client_requests.pdf') return {src:'assets/day4/client_requests.png', label:'客户请求', format:'pdf'};
  if(day === 4) return dayFiveImages[file[0]];
  return null;
}
function archiveImages(file) {
  if(day !== 0 || !file) return null;
  return file[0] === 'travel_archive.zip' ? travelImages : file[0] === 'duplicate_screenshots.zip' ? duplicateImages : null;
}
function archiveUnread(file) {
  const images = archiveImages(file);
  return images ? Object.values(images).filter(image => !nestedViewed.has(key(file) + ':' + image.src)).length : 0;
}
function requireArchiveRead(file) {
  const unread = archiveUnread(file);
  if(unread) { toast('请先看完文件夹中的全部图片，还有 ' + unread + ' 张未查看。'); return false; }
  return true;
}
function updateArchiveProgress() {
  if(!selected || !archiveImages(selected)) return;
  const unread = archiveUnread(selected);
  $('#prepare-file').disabled = unread > 0;
  $('#prepare-file').textContent = unread ? '还有 ' + unread + ' 张图片未查看' : '准备删除整个文件夹';
  document.querySelectorAll('.archive-entry').forEach(entry => {
    entry.classList.toggle('is-viewed', nestedViewed.has(key(selected) + ':' + entry.dataset.src));
  });
}
const imageViewer = document.createElement('dialog');
imageViewer.className = 'image-viewer';
imageViewer.setAttribute('aria-label', '图片预览');
imageViewer.innerHTML = '<div class="image-viewer-bar"><button type="button" class="window-control" aria-label="关闭预览" autofocus>×</button></div><div class="image-viewer-page"><img class="archive-image" alt=""><p class="image-viewer-error" role="status" hidden>图片加载失败，请关闭后重试。</p></div>';
document.body.append(imageViewer);
const imageActions = document.createElement('div');
imageActions.className = 'image-viewer-actions';
imageActions.hidden = true;
imageActions.innerHTML = '<button type="button" class="button secondary">保留文件</button><button type="button" class="button primary">准备删除</button>';
imageViewer.append(imageActions);
const galleryNav = document.createElement('nav');
galleryNav.className = 'gallery-nav'; galleryNav.hidden = true;
galleryNav.innerHTML = '<button type="button" class="button secondary" aria-label="上一张图片">← 上一张</button><span aria-live="polite"></span><button type="button" class="button secondary" aria-label="下一张图片">下一张 →</button>';
imageActions.before(galleryNav);
let galleryArchive = null, galleryIndex = 0, galleryItems = [];
function imageGallery(file, archive) {
  if(archive) return Object.values(archiveImages(archive) || {}).map(image => ({image, file:null, archive}));
  if(!file) return [];
  const files = storyDays[day].files.filter(
  f => fileApp(f) === fileApp(file) &&
       states[key(f)] !== 'eaten' &&
       states[key(f)] !== 'ready'
);
  return files.every(f => fileImage(f)) ? files.map(f => ({image:fileImage(f),file:f,archive:null})) : [];
}
const [galleryPrevious, galleryNext] = galleryNav.querySelectorAll('button');
function moveGallery(direction) {
  const index = galleryIndex + direction;
  if(index < 0 || index >= galleryItems.length) return;
  const item = galleryItems[index];
  openImage(item.image, item.file, item.archive);
}
galleryPrevious.onclick = () => moveGallery(-1);
galleryNext.onclick = () => moveGallery(1);
imageViewer.addEventListener('keydown', event => {
  if(galleryNav.hidden || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault(); moveGallery(event.key === 'ArrowLeft' ? -1 : 1);
});
const assetTranscript=document.createElement('aside');assetTranscript.className='asset-transcript';assetTranscript.hidden=true;
assetTranscript.id='asset-transcript';
assetTranscript.setAttribute('role','region');assetTranscript.setAttribute('aria-label','中文释文');
assetTranscript.innerHTML='<div class="transcript-title"><strong>中文释文</strong><button type="button" class="window-control" aria-label="关闭中文释文">×</button></div><p></p>';
const transcriptToggle=document.createElement('button');
transcriptToggle.type='button';transcriptToggle.className='button transcript-toggle';transcriptToggle.hidden=true;
transcriptToggle.textContent='▤ 中文释文';transcriptToggle.setAttribute('aria-controls','asset-transcript');
transcriptToggle.setAttribute('aria-expanded','false');
imageActions.before(transcriptToggle,assetTranscript);
function closeTranscript() {
  assetTranscript.hidden=true;transcriptToggle.setAttribute('aria-expanded','false');
}
transcriptToggle.onclick=()=>{
  assetTranscript.hidden=!assetTranscript.hidden;
  transcriptToggle.setAttribute('aria-expanded',String(!assetTranscript.hidden));
  positionTranscript();
};
assetTranscript.querySelector('button').onclick=()=>{closeTranscript();transcriptToggle.focus();};
function positionTranscript() {
  if (!imageViewer.open || assetTranscript.hidden) return;

  const companionBottom = companion.hidden
    ? 210
    : companion.getBoundingClientRect().bottom;

  const top = companionBottom + 20;

  assetTranscript.style.top = `${top}px`;
  assetTranscript.style.maxHeight = `${Math.max(70, innerHeight - top - 120)}px`;
}
companion.addEventListener('transitionend',positionTranscript);
new ResizeObserver(positionTranscript).observe(companion);
function positionImageControls() {
  if(!imageViewer.open) return;
  const rect=imageViewer.querySelector('.image-viewer-page').getBoundingClientRect();
  transcriptToggle.style.top=`${rect.top+10}px`;
  transcriptToggle.style.left=`${rect.left+10}px`;
  galleryNav.style.setProperty('--gallery-center',`${rect.top+rect.height/2}px`);
  galleryNav.style.setProperty('--gallery-left',`${Math.max(8,rect.left-62)}px`);
  galleryNav.style.setProperty('--gallery-right',`${Math.min(innerWidth-54,rect.right+10)}px`);
  positionTranscript();
}
window.addEventListener('resize',positionImageControls);
new ResizeObserver(positionImageControls).observe(imageViewer.querySelector('.image-viewer-page'));
let previewFile = null, imageRequest = 0, previewWasViewed = false, pendingImageFeed = null;
const [imageKeep, imageDelete] = imageActions.querySelectorAll('button');
imageKeep.onclick = () => {
  if (!previewFile) return;

  const file = previewFile;
  const fileKey = key(file);

  if (
    states[fileKey] === 'ready' ||
    states[fileKey] === 'eaten'
  ) return;

  states[fileKey] = 'kept';

  imageViewer.close();
  render();
};

imageDelete.onclick = () => {
  if (!previewFile) return;

  const file = previewFile;
  const fileKey = key(file);

  if (
    states[fileKey] === 'ready' ||
    states[fileKey] === 'eaten'
  ) return;

  // 进入桌面待投喂状态
  states[fileKey] = 'ready';

  // 隐藏保留选项
  imageKeep.hidden = true;

  render();

  // 关闭图片预览
  imageViewer.close();
};
const imageViewerImage = imageViewer.querySelector('img');
const imageViewerError = imageViewer.querySelector('.image-viewer-error');
imageViewer.addEventListener('close', () => {
  closeTranscript();
  ++imageRequest; galleryArchive = null; galleryItems = []; updateArchiveProgress();
  document.body.append(thoughtBox, companion);
  if(pendingImageFeed) {
    const file=pendingImageFeed;pendingImageFeed=null;previewFile=null;
    thoughtBox.hidden=true;feed(file);return;
  }
  if(previewFile) {
    thoughtBox.hidden = true;
    afterFileExit(previewFile, false, previewWasViewed);
  } else if(selected && !dialog.hidden) {
    showFileChat(selected, dialog.querySelector('.dialog-window'), document.body);
  } else {
    returnMiloHome();
  }
  previewFile = null;
});
imageViewer.querySelector('button').onclick = () => imageViewer.close();
imageViewerImage.onerror = () => {
  imageViewerImage.hidden = true;
  imageViewerError.hidden = false;
};
async function openImage(image, file = null, archive = null) {
  const request = ++imageRequest;
  galleryArchive = archive;
  galleryItems = imageGallery(file,archive);
  const gallery = galleryItems;
  galleryIndex = gallery.findIndex(item => item.image.src === image.src);
  galleryNav.hidden = !gallery.length;
  galleryPrevious.disabled = galleryIndex <= 0;
  galleryNext.disabled = galleryIndex >= gallery.length - 1;
  galleryNav.querySelector('span').textContent = (galleryIndex + 1) + ' / ' + gallery.length;
  // Decode before opening so the window has its full image size on the first frame.
  const loaded = new Image();
  const failed = await new Promise(resolve => {
    loaded.onload = () => resolve(false);
    loaded.onerror = () => resolve(true);
    loaded.src = image.src;
  });
  if(request !== imageRequest) return;
  previewFile = file;
  transcriptToggle.hidden = gameLanguage !== 'zh' || !(file || chineseAssetText[image.src]);
  closeTranscript();
  assetTranscript.querySelector('p').textContent = file?.[2] || chineseAssetText[image.src] || '';
  previewWasViewed = !failed;
  imageActions.hidden = !file;
  imageKeep.hidden = !file || states[key(file)] === 'ready' || states[key(file)] === 'eaten';
imageDelete.hidden = !file;
imageDelete.disabled = !file || states[key(file)] === 'ready' || states[key(file)] === 'eaten';
imageDelete.textContent = '准备删除';
  imageViewer.classList.toggle('file-image-viewer', !!file);
  imageViewer.classList.toggle('pdf-viewer', image.format === 'pdf');
  imageViewerImage.hidden = failed;
  imageViewerError.hidden = !failed;
  imageViewerImage.alt = image.label;
  imageViewerImage.src = image.src;
  if(!failed) await imageViewerImage.decode().catch(() => {});
  if(request !== imageRequest) return;
  imageViewer.setAttribute('aria-label', image.label);
  if(!imageViewer.open) imageViewer.showModal();
  // Native modal dialogs occupy the top layer; keep narrative bubbles in it too.
  imageViewer.append(thoughtBox, companion);
  if(file && !failed) recordFileView(file);
  if(!failed && archive) {
    nestedViewed.add(key(archive) + ':' + image.src);
    if(!archiveUnread(archive)) viewed.add(key(archive));
    updateArchiveProgress(); render();
    showFileChat(archive, imageViewer, imageViewer, image.label);
  }
  imageViewer.querySelector('.image-viewer-page').scrollTop = 0;
  positionImageControls();
}
function recordFileView(file) {
  const [thought] = fileThoughts[file[0]] || dayThoughts[day];
  thoughtBox.querySelector('p').textContent = `“${thought}”`;
  thoughtBox.hidden = false;
  if(!archiveImages(file) || !archiveUnread(file)) viewed.add(key(file));
  if(file[3]) memories.add(key(file));
  render(); updateIntro();
  showFileChat(file, imageViewer.open ? imageViewer : dialog.querySelector('.dialog-window'), imageViewer.open ? imageViewer : document.body);
}
function showFileChat(file, anchor, host, imageLabel = '') {
  const lines = fileChats[file[0]] || [`这是 ${file[0]}。${file[2].split('\n')[0]}。`, dayThoughts[day][1]];
  const uneasy = !!file[3] || ['dismissal_notice.pdf','company_rules_signed.pdf','card_NY_084.png','search_history.json','unsent_reply_draft.txt'].includes(file[0]);
  showCompanion(imageLabel ? [`这张是${imageLabel}。`, ...lines.slice(1)] : lines, anchor, host, uneasy);
}
function showArchiveContents(content, images, archive) {
  const preview = $('#dialog-text');
  preview.replaceChildren();
  const entries = document.createElement('div');
  entries.className = 'archive-entries';
  const heading = document.createElement('p');
  heading.textContent = '查看全部图片后，才能删除整个文件夹。可在图片中使用左右箭头翻页。';
  entries.append(heading);
  Object.entries(images).forEach(([name, image]) => {
    const entry = document.createElement('button');
    entry.type = 'button'; entry.className = 'button secondary archive-entry';
    entry.dataset.src = image.src;
    entry.textContent = '▧ ' + name + ' — ' + image.label;
    entry.onclick = () => openImage(image, null, archive);
    entries.append(entry);
  });
  preview.append(entries);
}
let fileAudio = null;
function stopFileAudio() { if(fileAudio) { fileAudio.pause(); fileAudio.currentTime = 0; fileAudio = null; } }
function openFileAudio() {
  stopFileAudio();
  fileAudio = document.createElement('audio');
  fileAudio.controls = true; fileAudio.src = 'assets/audio/meeting-static.wav';
  fileAudio.setAttribute('aria-label', '录音：信号噪声');
  $('#dialog-text').append(document.createElement('br'), fileAudio);
  fileAudio.volume = .65;
  fileAudio.play().catch(() => toast('点击音频播放器播放录音。'));
}
function openFile(file) {
  if (
  finished ||
  states[key(file)] === 'eaten' ||
  states[key(file)] === 'ready'
) return; ++feedingSequence; selected=file;
  const image = fileImage(file);
  if(image) {
    dialog.hidden = true;
    selected = null;
    return openImage(image, file);
  }
  $('#dialog-title').textContent=file[0]; $('#dialog-type').textContent='FILE';
  $('#dialog-meta').textContent=`${file[1]} UNITS / FICTIONAL FILE`;
  let content=file[2];
  if(clueText[file[0]]) content+='\n\n── STORY ──\n'+clueText[file[0]];
  if(file[3]) { memories.add(key(file)); content+='\n\n✦ MEMORY FRAGMENT\n'+file[3]; }
  $('#dialog-text').textContent=content;
  if(day === 0 && file[0] === 'duplicate_screenshots.zip') showArchiveContents(content, duplicateImages, file);
  if(day === 0 && file[0] === 'travel_archive.zip') showArchiveContents(content, travelImages, file);
  dialog.hidden=false;
  recordFileView(file);
  $('#prepare-file').textContent = '准备删除';
$('#prepare-file').disabled = false;
$('#keep-file').hidden = false;
 updateArchiveProgress();
  if(file[0].endsWith('.wav')) openFileAudio();
  dialog.hidden=false; $('#dialog-close').focus();
}
function closeDialog(){
  stopFileAudio();
  const file = selected;
  const images = archiveImages(selected);
  const completedArchive = images && Object.values(images).every(image => nestedViewed.has(key(selected) + ':' + image.src));
  dialog.hidden=true; thoughtBox.hidden=true; selected=null;
  talk(searchHint());
  if(file && states[key(file)] === 'ready') waitForFood();
  else if(images && !completedArchive) returnMiloHome();
  else afterFileExit(file, completedArchive);
}
$('#dialog-close').onclick=closeDialog;
dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog()});
document.addEventListener('keydown',e=>{
  if(e.key !== 'Escape') return;
  if(imageViewer.open) { e.preventDefault(); imageViewer.close(); return; }
  if(!dialog.hidden) closeDialog();
});
$('#keep-file').onclick=()=>{if(!selected)return;const f=selected;states[key(f)]='kept';closeDialog();render();talk('Understood. Keeping it.');toast('已保留 '+f[0]+'，可以随时重新查看。')};
$('#prepare-file').onclick = () => {
  if (!selected || !requireArchiveRead(selected)) return;

  const file = selected;
  const fileKey = key(file);

  // 已经进入桌面投喂队列或已经喂食，不允许重复处理
  if (
    states[fileKey] === 'ready' ||
    states[fileKey] === 'eaten'
  ) return;

  // 进入待投喂状态
  states[fileKey] = 'ready';

  // 立即移除预览中的保留选项
  $('#keep-file').hidden = true;

  // 更新文件列表和桌面投喂队列
  render();

  // 关闭当前文件预览
  closeDialog();
};
function feed(file) {
  if (
    finished ||
    !file ||
    states[key(file)] !== 'ready' ||
    !requireArchiveRead(file)
  ) return;

  const sequence = ++feedingSequence;
  const feedingDay = day;
  const fileKey = key(file);

  // 立即标记为已喂食，防止重复投喂
  states[fileKey] = 'eaten';
  viewed.add(fileKey);
  released += file[1];

  // 更新桌面队列和文件状态
  render();

  returnMiloHome();

  const replies = day >= 4
    ? [
        '真美味。就这样，别停。',
        '吃掉了。再也找不回来了。',
        '很好。你的秘密又少了一份。'
      ]
    : [
        '啊呜！真好吃，谢谢你！',
        '嚼嚼……这一份很合胃口！',
        '吃掉啦！肚子暖暖的。',
        '谢谢款待！又整理干净一点啦。'
      ];

  lastFedLine = variedLine(replies, lastFedLine);
  talk(lastFedLine, 'eat');

  setTimeout(() => {
    if (
      sequence !== feedingSequence ||
      day !== feedingDay ||
      !dialog.hidden ||
      imageViewer.open ||
      !companion.hidden ||
      finished
    ) return;

    guideAfterFeeding(file);
  }, 2200);

  if (
    day === 6 &&
    storyDays[day].files.every(f => states[key(f)] === 'eaten')
  ) {
    setTimeout(() => {
      if (day === 6 && !finished) window.beginFinale?.();
    }, 2300);
  }

  if (released >= storyDays[day].goal) {
    const unread = storyDays[day].files.filter(
      f => !hasReviewed(f)
    ).length;

    toast(
      day === 0
        ? '目标已达成，可以点击“完成当天”，也可以继续整理。'
        : unread
          ? `目标已达成！请先查看剩余 ${unread} 个文件。`
          : '目标已达成，文件已全部查看。可以点击“完成当天”。'
    );
  }
}
target.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move';target.classList.add('drag-over')});
target.addEventListener('dragleave',e=>{if(!target.contains(e.relatedTarget))target.classList.remove('drag-over')});
target.addEventListener('drop',e=>{e.preventDefault();target.classList.remove('drag-over');feed(storyDays[day].files.find(f=>f[0]===e.dataTransfer.getData('text/plain')))});
function showCompletion() {
  returnMiloHome();
  hideAllAppWindows();

  if (imageViewer.open) imageViewer.close();
  if (!dialog.hidden) closeDialog();

  updateFeedQueue();
  document.querySelector('.complete-content .eyebrow').textContent=`DAY ${String(day+1).padStart(2,'0')} / COMPLETE`;
  $('#complete-title').textContent=day===6?'最后一份记录':'今天的清理已完成';
  $('#complete-copy').textContent=day===6?'这份记录与你过去的活动和记忆有关。你想怎么处理它？':`已释放 ${released} 单位。你可以继续下一天。`;
  $('#complete-space').textContent=released+' U'; $('#complete-kept').textContent=memories.size;
  document.querySelector('.complete-stats div:last-child small').textContent='MEMORY FRAGMENTS';
  document.querySelector('.ending-line').textContent=day===6?'Your choice will determine the ending.':'Memory fragments are optional and do not determine the ending.';
  nextButton.textContent=day===6?'保留记录':'进入下一天 →';
  let remove=$('#final-delete');if(remove)remove.remove();
  if(day===6){remove=document.createElement('button');remove.id='final-delete';remove.className='button secondary';remove.textContent='删除记录';nextButton.before(remove);remove.onclick=()=>showEnding(false)}
  complete.hidden=false;nextButton.focus();
}
const truthScenes = [
  ['THE TRUTH / 01','Cleanup stopped','Milo: “Understood. Cleanup stopped. Is there anything else I should do?”\n\nThe settings fall silent. Milo waits in the corner of the desktop.'],
  ['THE TRUTH / 02','Memory restored','Eris Vale worked at Lumen Data as a data technician. After disclosing company information, Eris was investigated and dismissed. Regular work became difficult to find.'],
  ['THE TRUTH / 03','The work','At first, Eris searched public information and organised data. The requests grew darker: stolen-card travel bookings, private profiles and information sold to buyers. Eris prepared the packages and sent them.'],
  ['THE TRUTH / 04','Milo’s instructions','Eris made Milo to organise a cluttered desktop. Later, Eris enabled rules to delete evidence, suppress reminders and erase associated memories. Milo followed the instructions it was given.'],
  ['THE TRUTH / 05','Why this computer?','Eris wanted to stop taking the jobs and start again, but could not face the files. Eris opened the old computer to clear everything away. This cleanup was the final attempt to leave the past behind.'],
  ['THE TRUTH / 06','A record kept','Eris opens a blank document.\n\n“My name is Eris Vale.\nThere are things I need to remember.”\n\nMilo remains quietly on the desktop.']
];
const erasureScenes = [
  ['COMPLETE ERASURE / 01','Cleanup complete','Milo: “Cleanup complete. Everything is back to normal. You can start fresh.”\n\nThe names, photographs and records fade from the screen.'],
  ['COMPLETE ERASURE / 02','A fresh start','The desktop returns to the way it looked at the beginning. Milo appears in the corner.\n\nMilo: “Who are you?”\n\nEris cannot answer.\n\nNO USER PROFILE FOUND']
];
function showEnding(keep){
  const remove=$('#final-delete');if(remove)remove.remove();
  const scenes=keep?truthScenes:erasureScenes; let scene=0;
  document.querySelector('.complete-stats').hidden=true;
  function showScene(){const [label,title,body]=scenes[scene];document.querySelector('.complete-content .eyebrow').textContent=label;$('#complete-title').textContent=title;$('#complete-copy').textContent=body;$('#complete-copy').style.whiteSpace='pre-line';document.querySelector('.ending-line').textContent=scene===scenes.length-1?(keep?'MEMORY RESTORED':'CLEANUP COMPLETE'):'';nextButton.textContent=scene===scenes.length-1?'重新开始':'继续 →';}
  showScene();nextButton.onclick=()=>{if(scene<scenes.length-1){scene++;showScene()}else location.reload()};
  talk(keep?'Cleanup stopped. I’ll be right here.':'Cleanup complete. Who are you?');
}

nextButton.onclick = () => {
  ++feedingSequence;
  returnMiloHome();

  if (day === 6) {
    showEnding(true);
    return;
  }

  day++;

  // 根据当前游戏日切换背景音乐
  if (window.playBGMForDay) {
    window.playBGMForDay(day + 1);
  }

  released = 0;
finished = false;
currentApp = 'My Files';

complete.hidden = true;

hideAllAppWindows();

updateIntro();
render();
};

function openFolder(app = 'My Files') {
  ++feedingSequence;
  returnMiloHome();

  const win = ensureAppWindow(app);
  win.hidden = false;

  setActiveWindow(app, win);

  $('#desktop-intro').classList.add('hidden-intro');

  render();
  talk(searchHint());

  if (window.onTutorialFolder) {
    window.onTutorialFolder(app);
  }
}
$('#intro-open').onclick=()=>openFolder('My Files');$('#open-folder').ondblclick=()=>openFolder('My Files');$('#open-folder').onclick=()=>toast('双击打开 My Files');
document.querySelectorAll('.decorative-icon').forEach(icon=>{const name=icon.querySelectorAll('span')[1].textContent.trim();icon.setAttribute('role','button');icon.tabIndex=0;icon.setAttribute('aria-label','打开 '+name);icon.ondblclick=()=>openFolder(name);icon.onclick=()=>{if(matchMedia('(max-width:760px)').matches)openFolder(name);else toast('双击打开 '+name)};icon.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openFolder(name)}};});
$('#start-button').onclick=()=>openFolder('My Files');
$('#open-goal').onclick=()=>toast(`今日目标：释放 ${storyDays[day].goal} 单位，目前 ${released} 单位。`);


// Short, irregular faults begin on day four; all companion views share one stage.
function scheduleFault() {
  setTimeout(() => {
    if(day >= 3 && !finished && !document.hidden && !document.body.classList.contains('booting')) {
      document.body.classList.add('system-glitch');
      setTimeout(() => document.body.classList.remove('system-glitch'), 440);
    }
    scheduleFault();
  }, 9000 + Math.random() * 15000);
}
scheduleFault();
setInterval(() => {
  if(milo.classList.contains('eat') || finished || !companion.hidden || !dialog.hidden || imageViewer.open || !storyOverlay.hidden || document.hidden) return;
  if(storyDays[day].files.some(file => states[key(file)] === 'ready')) return;
  const moods = day >= 4 ? ['read', 'idle'] : ['peek', 'wave', 'sleepy', 'idle'];
  talk(speech.textContent, moods[Math.floor(Math.random() * moods.length)]);
}, 6500);

// Desktop feeding queue: supports multiple ready files.
feedQueue = document.createElement('div');
feedQueue.className = 'desktop-feed-queue';
feedQueue.setAttribute('aria-label', '待投喂文件列表');
feedQueue.hidden = true;

document.querySelector('.desktop').append(feedQueue);

// Initial UI render must happen after the queue exists.
updateIntro();
render();