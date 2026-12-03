// The apparent cleanup goal is complete before the final evidence is revealed.
(() => {
  const tr = (zh,en) => gameLanguage === 'zh' ? zh : en;
  const screen = document.createElement('dialog');
  screen.className='finale-window';screen.setAttribute('aria-labelledby','finale-title');
  screen.innerHTML='<header class="window-title"><span>DAY 07 / 100%</span><span>SESSION LOCKED</span></header><div class="finale-layout"><aside class="finale-side"><div id="finale-milo"></div><p class="finale-meter">CLEANUP 100%</p><p class="finale-caption"></p></aside><section class="finale-main"><small class="finale-label"></small><h2 id="finale-title"></h2><div class="finale-content" aria-live="polite"></div><div class="finale-actions"></div></section></div>';
  document.body.append(screen);
  let phase='dormant', beat=0, resistance=0, generation=0;
  const content=screen.querySelector('.finale-content'),actions=screen.querySelector('.finale-actions');
  const label=screen.querySelector('.finale-label'),title=screen.querySelector('h2');
  const beats=[
    {m:['你终于想起来一切了吗……你曾经在 Lumen Data 工作。被辞退之后，你接下了那些“整理资料”的委托。','Have you finally remembered everything? You worked at Lumen Data. After your dismissal, you accepted those data jobs.'],e:['那些编号、署名、转账……原来我不是在整理陌生人的电脑。可我为什么只记得零碎的片段？','The identifiers, signatures, transfers… This was my computer. Why do I remember only fragments?'],options:[['这些真的是我做的？','Did I really do this?'],['你为什么一直瞒着我？','Why did you hide this?']]},
    {image:'assets/day2/rent_overdue.png',caption:['闪回 / 两个月的房租','FLASHBACK / OVERDUE RENT'],m:['你还记得这张欠费单吗？那时候你没有工作，房东一直催。那些报酬让你撑了下来。现在留下证据，你又准备失去什么？','Remember this notice? No job, overdue rent. Those payments kept you afloat. What are you willing to lose by keeping the evidence?'],e:['我记得门外的敲门声。那时我只想撑过下个月……可“活下去”就能解释后来的一切吗？','I remember the knocking. I only wanted to survive another month. Does that explain everything I did afterward?'],options:[['我当时真的没有办法。','I felt I had no choice.'],['困境不能替我做选择。','Desperation does not excuse my choices.']]},
    {image:'assets/day7/field-memory.svg',caption:['闪回 / 外勤途中','FLASHBACK / BETWEEN ASSIGNMENTS'],m:['你也记得旅途吧。车窗、海岸、酒店里终于能睡着的夜晚。删掉最后一份记录，这些就还是普通的出差回忆。','Remember the journeys? The coast, train windows, a hotel room where you could finally sleep. Delete the record and they can remain ordinary work trips.'],e:['我确实记得海风，也记得自己曾经很开心。可订票用的卡不属于我。留下美好的部分，就能假装没有伤害过别人吗？','I remember the sea breeze. I was happy once. But the card used for those bookings was not mine. Can I keep only the pleasant parts?'],options:[['我想回到什么都不知道的时候。','I want to go back to not knowing.'],['我不能只留下好看的回忆。','I cannot keep only the pleasant memories.']]},
    {image:'assets/day3/address_records.png',caption:['闪回 / 不只是数据','FLASHBACK / MORE THAN DATA'],m:['你把姓名、住址和账户拼在一起，打包发给买家。六份、十二份、八份。钱到账的时候，你没有停下来。','You joined names, addresses and accounts, then sent them to buyers. Six profiles. Twelve. Eight. You did not stop when the payments arrived.'],e:['这些人有自己的生活。我以前说“只是数据”，好像这样就不用看见他们。我害怕后果，也害怕再把他们当成文件。','These people had lives of their own. I called it just data so I would not have to see them. I fear the consequences, and I fear treating them as files again.'],options:[['如果别人发现，我的人生就完了。','If anyone finds out, my life could fall apart.'],['我应该为自己做过的事负责。','I need to face what I did.']]},
    {m:['是你设置了“删除证据、压下提醒、抹掉记忆”。我一直按你的偏好工作。空间已经清理完了，但我的任务还没有结束。把最后一份文件交给我。','You enabled evidence deletion, reminder suppression and memory erasure. Storage is already clear. My task is not. Give me the final file.'],e:['所以那个进度条从来不是目的。是我让 Milo 帮我忘记……现在我还是想逃。可这次，我知道自己正在选择什么。','The progress bar was never the point. I asked Milo to help me forget. I still want to run, but this time I know what I am choosing.'],options:[['我需要再想一想。','I need a moment.'],['我记得了。让我自己决定。','I remember. Let me decide.']]}
  ];
  function button(text,fn,secondary=false) {const b=document.createElement('button');b.type='button';b.className='button '+(secondary?'secondary':'primary');b.textContent=text;b.onclick=fn;actions.append(b);return b;}
  function clear(nextPhase,heading,eyebrow) {phase=nextPhase;screen.dataset.phase=phase;++generation;content.replaceChildren();actions.replaceChildren();title.textContent=heading;label.textContent=eyebrow;}
  function paragraph(text,kind='') {const p=document.createElement('p');p.className=kind;p.textContent=text;content.append(p);return p;}
  function readRecord() {
    clear('record','USER_PREFERENCES.cfg',tr('终极文件 / 不计入清理空间','FINAL EVIDENCE / NOT PART OF STORAGE'));
    const pre=document.createElement('pre');pre.textContent='USER: ERIS VALE\n\nAUTO_DELETE_EVIDENCE     ENABLED\nSUPPRESS_REMINDERS       ENABLED\nERASE_ASSOCIATED_MEMORY  ENABLED\n\nREQUESTED BY: USER\nMILO: EXECUTE UNTIL NO RECORD REMAINS';content.append(pre);
    paragraph(tr('关联记录：客户资料合并、打包导出、收款与证据清理。最后修改人：E. Vale。','Linked records: merged profiles, exported packages, payments and evidence deletion. Last modified by E. Vale.'));
    button(tr('我看完了。','I have read it.'),()=>showBeat());
  }
  function showBeat() {
    const scene=beats[beat];clear('debate',tr('最后一次整理','One last cleanup'),'MILO / ERIS · '+(beat+1)+' / '+beats.length);
    talk(scene.m[0],'read');
    if(scene.image) {const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption');image.src=scene.image;image.alt=tr(...scene.caption);caption.textContent=tr(...scene.caption);figure.className='finale-flashback';figure.append(image,caption);content.append(figure);}
    paragraph(tr('MILO：','MILO: ')+tr(...scene.m),'finale-milo-line');
    const token=generation;
    setTimeout(()=>{if(token!==generation)return;
      paragraph(tr('ERIS：','ERIS: ')+tr(...scene.e),'finale-inner');
      scene.options.forEach((option,index)=>button(tr(...option),()=>{
        resistance+=index;
        clear('reflection',tr('我听见了自己的回答','Hearing my own answer'),'ERIS / INNER VOICE');
        paragraph(tr(...option),'finale-inner');
        paragraph(index===0?tr('我还是动摇了。害怕没有消失，删除它仍然显得那么轻松。','I am still wavering. The fear has not gone away. Deleting it still seems so easy.'):tr('说出口并不代表我不害怕。但这一次，我没有把选择交给 Milo。','Saying it does not make me unafraid. But this time I have not left the choice to Milo.'));
        button(tr('面对下一段记忆','Face the next memory'),()=>{beat++;if(beat<beats.length)showBeat();else finalChoice();});
      },index===0));
    },1100);
  }
  function finalChoice() {
    clear('choice',tr('这次，由你决定。','This time, you decide.'),'USER_PREFERENCES.cfg / FINAL CHOICE');
    paragraph(tr('MILO：你只需要点一下。剩下的，我来处理。','MILO: One click. I will take care of the rest.'),'finale-milo-line');
    paragraph(resistance>=3?tr('我很害怕，但我想记住。不是只记住让我好受的部分。','I am afraid, but I want to remember. Not just the parts that comfort me.'):tr('我还是想逃。只要删掉它，也许明天醒来就不会再痛苦……可那还是我吗？','I still want to run. If I delete it, perhaps tomorrow will not hurt. But will that still be me?'),'finale-inner');
    paragraph(tr('删除终极文件会抹去证据与相关记忆。保留它会停止清理，让 Eris 面对自己的过去。','Deleting the final file erases the evidence and associated memories. Keeping it stops cleanup and leaves Eris to face the past.'));
    button(tr('保留终极文件 · 停止清理','Keep the final file · Stop cleanup'),keepEnding);
    const erase=button(tr('删除终极文件 · 忘记一切','Delete the final file · Forget everything'),eraseEnding,true);erase.id='erase-final-evidence';
  }
 

function keepEnding() {
  if (phase !== 'choice') return;
  clear('kept',tr('留下来，才有明天。','A tomorrow that remembers.'),'ENDING / MEMORY RETAINED');

  paragraph(tr(
    'Eris 把终极文件复制到新的档案中。那些被删除的文件不会自动回来，但这一次，她没有再要求 Milo 抹去剩下的记录。',
    'Eris copies the final file into a new archive. The deleted files do not return, but this time, she does not ask Milo to erase what remains.'
  ));
  paragraph(tr(
    'Milo 的笑容停住了。\n“清理已停止。还有什么需要我做的吗？”',
    'Milo’s smile pauses.\n“Cleanup stopped. Is there anything else I should do?”'
  ),'finale-milo-line');
  button(tr('有，让我记住','Yes. Let me remember'),rememberEnding);
}

function showTrueEndingTitle() {
  clear('true-title','TRUE ENDING','A TOMORROW THAT REMEMBERS');
  paragraph(tr(
    '你选择保留记录，停止清理，并面对自己做过的事。',
    'You chose to keep the record, stop the cleanup, and face what you did.'
  ),'finale-inner');
  button(tr('继续','Continue'),showTrueEndingDialogue);
}

function showTrueEndingDialogue() {
  clear('true-ending',tr('留下来的东西','What We Choose to Keep'),'TRUE ENDING / A TOMORROW THAT REMEMBERS');
  paragraph(tr(
    'ERIS：不用再替我删除任何东西了。我不想再忘记。',
    'ERIS: You don’t have to delete anything for me anymore. I don’t want to forget again.'
  ),'finale-inner');
  paragraph(tr(
    'MILO：可是，这是你之前设定的规则。你一直希望我这么做。',
    'MILO: But these are the rules you gave me. This is what you wanted me to do.'
  ),'finale-milo-line');
  paragraph(tr(
    'ERIS：我知道。那些规则也是我自己设下的。但我不想再让过去的自己替现在做决定。',
    'ERIS: I know. I made those rules myself. But I don’t want my past self making decisions for me anymore.'
  ),'finale-inner');
  button(tr('继续','Continue'),showTrueEndingRecord);
}

function showTrueEndingRecord() {
  clear('true-record',tr('属于我自己的记录','A Record of My Own'),'ERIS / NEW DOCUMENT');
  paragraph(tr(
    'MILO：那么，接下来你想做什么？',
    'MILO: Then, what would you like to do next?'
  ),'finale-milo-line');
  paragraph(tr(
    'ERIS：我想留下点什么。不是别人的资料，也不是需要清理的文件。是一份属于我自己的记录。',
    'ERIS: I want to leave something behind. Not someone else’s data. Not another file to clean up. Something of my own.'
  ),'finale-inner');
  const record=document.createElement('pre');
  record.textContent=tr(
`我的名字是 Eris Vale。

我曾经在 Lumen Data 工作。我接受委托，收集个人信息，并将这些资料交给付钱的人。

我告诉自己，那些只是文件，只是数字，只是一份普通的工作。

我有自己的理由。我曾经走投无路，只想继续生活下去。

但这些理由不能抹去我做过的事情。

我无法找回已经删除的东西，也无法改变已经发生的事情。

但我可以停止假装这一切从未发生。

这一次，我选择记住。`,
`My name is Eris Vale.

I worked at Lumen Data. I accepted requests, collected personal information, and sent records to people who paid for them.

I told myself they were just files. Just numbers. Just another job.

I had my reasons. I was desperate, and I wanted to keep going.

But those reasons do not erase what I did.

I cannot bring back what was deleted. I cannot undo what happened.

But I can stop pretending it never happened.

This time, I choose to remember.`
  );
  content.append(record);
  button(tr('继续','Continue'),showTrueEndingFarewell);
}


function showFinalEndScreen(kind) {
  const isTrue = kind === 'true';
  const heading = isTrue ? 'TRUE ENDING' : 'BAD ENDING';
  const subtitle = isTrue ? 'A TOMORROW THAT REMEMBERS' : 'COMPLETE ERASURE';

  clear(isTrue ? 'true-final-screen' : 'bad-final-screen', heading, subtitle);
  screen.classList.add('finale-ending-screen');

  const endScreen = document.createElement('section');
  endScreen.className = `finale-end-screen ${isTrue ? 'is-true-ending' : 'is-bad-ending'}`;
  endScreen.setAttribute('role', 'region');
  endScreen.setAttribute('aria-label', heading);
  endScreen.innerHTML = `
    <div class="finale-end-content">
      <p class="finale-end-kicker">CHAOS.EXE / FINAL RECORD</p>
      <h1 class="finale-end-title" data-text="${heading}">${heading}</h1>
      <p class="finale-end-subtitle">${subtitle}</p>
      <div class="finale-end-rule" aria-hidden="true"><span></span></div>
      <button type="button" class="button primary finale-return-button">${tr('返回标题','RETURN TO TITLE')}</button>
    </div>`;
  screen.append(endScreen);
  endScreen.querySelector('.finale-return-button').addEventListener('click', () => location.reload());
  endScreen.querySelector('.finale-return-button').focus();
}

function showTrueEndingFarewell() {
  clear('true-farewell', 'A TOMORROW THAT REMEMBERS','TRUE ENDING / A TOMORROW THAT REMEMBERS');
  paragraph(tr(
    'MILO：记录已保存。自动清理规则已关闭。还有其他需要我做的吗？',
    'MILO: Record saved. Automatic cleanup rules disabled. Is there anything else I can do?'
  ),'finale-milo-line');
  paragraph(tr(
    'ERIS：暂时不用。你可以像以前一样待在这里。',
    'ERIS: Not for now. You can stay here, just like before.'
  ),'finale-inner');
  paragraph(tr(
    'MILO：好的。我会一直待在这里。',
    'MILO: Okay. I’ll be right here.'
  ),'finale-milo-line');
  paragraph(tr('ERIS：Milo？','ERIS: Milo?'),'finale-inner');
  paragraph(tr('MILO：嗯？','MILO: Yes?'),'finale-milo-line');
  paragraph(tr('ERIS：谢谢你。','ERIS: Thank you.'),'finale-inner');
  paragraph(tr('有些事情无法改变，但不必被遗忘。','Some things cannot be undone. But they don’t have to be forgotten.'),'finale-inner');
  button(tr('返回标题','Return to Title'),()=>showFinalEndScreen('true'));
}

function showEndingCard(type,heading,subheading) {
  clear('ending-card',heading,type);
  title.textContent=heading;
  paragraph(subheading,'finale-inner');
  button(tr('返回标题','Return to Title'),()=>location.reload());
}


  function showBadEndingTitle() {
    clear('bad-title','BAD ENDING','COMPLETE ERASURE');
    paragraph(tr(
      '你选择删除最后一份记录。Milo 完成了清理，而 Eris 的过去也随之消失。',
      'You chose to delete the final record. Milo completed the cleanup, and Eris’s past disappeared with it.'
    ),'finale-inner');
    button(tr('继续','Continue'),showBadEndingEpilogue);
  }
  function showBadEndingEpilogue() {
    clear('bad-ending','COMPLETE ERASURE','BAD ENDING');
    paragraph(tr('MILO：清理完成。所有记录均已删除。','MILO: Cleanup complete. All records have been removed.'),'finale-milo-line');
    paragraph(tr('ERIS：终于……什么都不剩了。','ERIS: Finally... nothing is left.'),'finale-inner');
    paragraph(tr('MILO：你好！我应该怎么称呼你？','MILO: Hello! What should I call you?'),'finale-milo-line');
    paragraph(tr('一切都已清理干净。什么也没有留下。','Everything is clean. Nothing remains.'),'finale-inner');
    button(tr('返回标题','Return to Title'),()=>showFinalEndScreen('bad'));
  }

  function eraseEnding() {
    if (phase !== 'choice') return;
    clear('erased',tr('终于，干净了。','Finally. Clean.'),'BAD ENDING / COMPLETE ERASURE');
    paragraph(tr('MILO：谢谢你。现在，最后一份记忆也交给我吧。','MILO: Thank you. Now give me the last memory, too.'),'finale-milo-line');
    paragraph(tr('ERIS：终于……什么都不剩了。','ERIS: Finally... nothing is left.'),'finale-inner');
    setTimeout(swallowScreen,1500);
  }
  function swallowScreen() {
    phase='swallowing';screen.dataset.phase=phase;
    const swallowing=document.createElement('div');swallowing.className='screen-swallow';swallowing.setAttribute('aria-label',tr('Milo 张嘴吞下整个屏幕','Milo opens its mouth and swallows the screen'));
    swallowing.innerHTML='<div class="swallow-avatar"><div class="swallow-mouth"></div></div><p>NO USER PROFILE FOUND</p>';
    const avatar=swallowing.querySelector('.swallow-avatar');avatar.prepend(milo);talk('','waiting');screen.append(swallowing);
    setTimeout(()=>{
      swallowing.remove();
      screen.querySelector('#finale-milo').append(milo);
      showBadEndingTitle();
    },4600);
  }
  window.beginFinale=()=>{
    if(phase!=='dormant'||day!==6)return;
    if(!storyDays[day].files.every(file=>states[key(file)]==='eaten')) {toast(tr('还有桌面文件没有删除。','Some desktop files remain.'));return;}
    ++feedingSequence;finished=true;returnMiloHome();thoughtBox.hidden=true;complete.hidden=true;folder.hidden=true;finishDay.hidden=true;
    screen.querySelector('#finale-milo').append(milo);
    screen.querySelector('.finale-caption').textContent=tr('空间清理已完成。\nMilo 却还在等你。','Storage cleanup complete.\nMilo is still waiting.');
    clear('reveal',tr('100%。还有一份？','100%. One more file?'),'CLEANUP COMPLETE / 100%');
    paragraph(tr('桌面上的文件已经全部清空，进度条停在了 100%。','Every desktop file is gone. The progress bar reads 100%.'));
    paragraph(tr('MILO：做得很好。现在，把最后一份文件也删掉吧。','MILO: Well done. Now delete the final file, too.'),'finale-milo-line');
    paragraph(tr('可是……空间明明已经清理完了。','But… the storage cleanup is already complete.'),'finale-inner');
    button(tr('打开终极文件 · USER_PREFERENCES.cfg','Open final evidence · USER_PREFERENCES.cfg'),readRecord);
    screen.showModal();talk(tr('还有最后一份。','One last file.'),'read');
  };
  screen.addEventListener('cancel',event=>event.preventDefault());

  function rememberEnding() {
    if (phase !== 'kept') return;
    showTrueEndingTitle();
  }
})();
