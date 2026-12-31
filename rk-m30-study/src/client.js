'use strict';
const app = document.querySelector('#app');
const id = location.pathname.split('/')[2];
const labels = {wrong:'错题',unsure:'猜对',right:'答对',partial:'待巩固',self:'自评达标'};
const escape = (s) => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const letter = (i) => 'ABCD'[i]??'';
let pack, draft, timer, selfReview;
let busy=false;
const draftKey='rk-cloud-draft-'+id;
const save = ()=>{try { localStorage.setItem(draftKey,JSON.stringify(draft)); } catch {} };
const time = ()=>Math.floor((Date.now()-draft.started)/1000);
const error = (message)=>{document.querySelector('#status').textContent=message;};
const href = (id)=>'/practice/'+encodeURIComponent(id);

async function request(url,data) {
  const response=await fetch(url,data==null?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  const value=await response.json();
  if (!response.ok) throw Error(value.error??'请求失败。');
  return value;
}


function coverageView(state) {
  const all = {};
  for (const key of ['covered', 'remaining', 'review', 'pending']) {
    all[key] = state.coverage.flatMap(group => group[key]);
  }
  const tracks = {全部主题:all, ...state.tracks};
  const container = document.querySelector('#coverage');
  const count = track => track.covered.length + '/' + (track.covered.length + track.remaining.length);
  const tabs = Object.entries(tracks).map(([name, track]) =>
    `<button type="button" data-track="${escape(name)}" aria-pressed="false">${escape(name)}<strong>${count(track)}</strong></button>`);
  container.innerHTML = `<h2>复习覆盖</h2>
    <div class="track-tabs" role="group" aria-label="按科目查看覆盖">${tabs.join('')}</div>
    <div id="coverage-body"></div>`;

  function show(mode) {
    for (const button of container.querySelectorAll('[data-track]')) {
      button.setAttribute('aria-pressed', String(button.dataset.track === mode));
    }
    const track = tracks[mode];
    const skills = state.skills[mode];
    const guides = skills ?? state.topicGuides;
    function row(item) {
      const status = track.review.includes(item) ? '待复练'
        : track.covered.includes(item) ? '已练' : track.pending.includes(item) ? '待交卷' : '未练';
      return `<li><div><b>${escape(item)}</b><p class="small">${escape(guides[item])}</p></div>
        <span data-status="${status}">${status}</span></li>`;
    }
    const description = skills
      ? '按已交卷的能力标签统计，得分来自自评。'
      : (mode === '全部主题' ? '三科合计，每个主题只算一次。' : '只统计综合知识选择题。') +
        '交过卷就计入已练，含待复练项。';
    const rows = skills ? `<ul class="topic-list">${Object.keys(skills).map(row).join('')}</ul>`
      : state.coverage.map(group => {
        const items = [...group.remaining, ...group.covered];
        const done = items.filter(item => track.covered.includes(item)).length;
        return `<details class="direction"><summary><span>${escape(group.name)}</span>
          <progress value="${done}" max="${items.length}" aria-label="${escape(group.name)}已练"></progress>
          <span>${done}/${items.length}</span></summary>
          <ul class="topic-list">${items.map(row).join('')}</ul></details>`;
      }).join('');
    container.querySelector('#coverage-body').innerHTML = `<p class="small">${description}</p>${rows}`;
  }
  container.addEventListener('click', event => {
    const button = event.target.closest('[data-track]');
    if (button) show(button.dataset.track);
  });
  show('全部主题');
}

function practicePlan(state) {
  const pending = state.issued.find(p => p.id === state.open);
  if (pending) {
    return `<h2>${escape(pending.title)}</h2><p>${escape(pending.why)}</p>
      <a class="btn primary link-button gap" href="${href(pending.id)}">继续 ${escape(pending.id)}</a>`;
  }
  const plan = state.next;
  const topics = plan.targets.map(x => x.topic).join('、');
  const skills = plan.skillTargets.map(x => x.skill).join('、');
  const breadth = '至少覆盖 '+plan.minDomains+' 个方向，' +
    (plan.minNewTopics ? '补齐 '+plan.minNewTopics+' 个未练主题。' : '优先巩固薄弱项。');
  const advice = skills ? '建议训练'+skills+'。' : breadth;
  return `<h2>下一套 · ${escape(plan.mode)} · 难度 ${plan.difficulty}/3</h2>
    <p>${escape(advice)}可选主题有${escape(topics)}。</p>
    <p>在已连接应用的对话中说「继续软考复习，生成下一套」。</p>`;
}

function home(state) {
  document.querySelector('#heading').textContent='复习总览';
  document.querySelector('#subtitle').textContent='计划至 '+state.finishBy+' · 暂定 '+state.examMonth+' 考试';
  const queue = state.focus.map(x => `<li>${escape(x.topic)} · ${labels[x.lastIssue]} · ${escape(x.mode)}
    <p class="small">${escape([x.key, x.skill, ...(x.missing ?? [])].filter(Boolean).join(' · '))}</p></li>`);
  const plan = state.plan.map(p => `<li><strong>${escape(p.name)}</strong> · 截至 ${escape(p.until)}
    <p>${escape(p.goal)}</p><p class="small">${escape(p.rotation.map(mode => mode.replace('知识','').replace('分析','')).join(' → '))}</p></li>`);
  const history = [...state.history].reverse().map(x => `<li><a href="${href(x.id)}">${escape(x.id)}</a> ·
    ${escape(x.mode)} · ${x.earned}/${x.total}${x.self?'（自评）':''}</li>`);
  const problems = state.problems.slice().reverse().map(x => `<details><summary>${labels[x.status]} ·
    ${escape(x.topic)} · <a href="${href(x.pack)}">${escape(x.id)}</a></summary>
    <p class="feedback-text">${escape(x.prompt)}</p>
    ${x.options ? reviewOptions(x, x.answer) : ''}
    <p class="feedback-text"><strong>解析</strong> ${escape(x.explanation)}</p></details>`);
  app.innerHTML = `<section class="surface">
    <div class="headrow"><h2>${escape(state.phase)}</h2><span class="small">每天 1–2 次 · 每次 30 分钟</span></div>
    <p>${escape(state.goal)}</p>
    <p class="small">今天已交卷 ${state.daily.completed} 套 · 近 7 天练习 ${state.daily.activeDays} 天，其中 ${state.daily.bonusDays} 天加练。每天首套推进轮换，第二套优先复练。</p>
    <div class="stat-grid">
      <div class="stat"><strong>${state.history.length}</strong>已交卷</div>
      <div class="stat"><strong>${state.focus.length}</strong>到期考点</div>
      <div class="stat"><strong>${state.remainingDays}</strong>剩余天数</div>
    </div></section>
    <section class="surface">${practicePlan(state)}
      <details class="how"><summary>题目是怎么生成的？</summary>
        <p>001 是导入的首套，002 已根据首套反馈编好。之后每次请求新题时，已连接的对话会先读档，结合阶段目标、分科缺口、到期复练和近期成绩编题。应用校验后保存，重开仍是同一套。</p>
        <p>每套用 18 分钟作答、9 分钟复盘、3 分钟记录。练习方向用于安排复习，热点题仅作拓展。</p>
      </details>
    </section>
    <section class="surface" id="coverage"></section>
    <section class="surface"><a href="/cloud-access">管理云会话读档授权</a></section>
    <section class="surface"><h2>到期复练</h2>
      ${queue.length ? '<ul>'+queue.join('')+'</ul>' : '<p>今天没有到期复练。</p>'}
    </section>
    <section class="surface"><h2>交卷记录</h2><ul>${history.join('')}</ul>
      <details><summary>错题与猜对明细</summary>${problems.join('')}</details>
    </section>
    <section class="surface"><div class="headrow"><h2>分阶段计划</h2><a href="/roadmap">完整复习路线与覆盖表</a></div><ol>${plan.join('')}</ol></section>`;
  coverageView(state);
}

const answered=()=>draft.answers.filter(a=>typeof a==='number'||String(a??'').trim()).length;
function clock() {
  const display=document.querySelector('#clock');
  if (!display) return;
  const seconds=Math.max(0,1080-time());
  display.textContent=seconds?String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):'作答时间到';
}
function renderDraft(moveFocus=false) {
  const i=draft.index,q=pack.questions[i],count=answered();
  const nav=pack.questions.map((_,j)=>'<button type="button" data-index="'+j+'" class="'+(draft.answers[j]!=null&&draft.answers[j]!==''?'done':'')+'" aria-current="'+(i===j)+'">'+(j+1)+'</button>').join('');
  const input=q.options?'<div class="options">'+q.options.map((x,j)=>'<button type="button" class="option" data-choice="'+j+'" aria-pressed="'+(draft.answers[i]===j)+'"><span class="letter">'+letter(j)+'</span>'+escape(x)+'</button>').join('')+
    '</div><label class="check"><input type="checkbox" id="uncertain" '+(draft.uncertain.includes(i)?'checked':'')+'>这题没把握</label>':
    '<label class="small" for="answer">你的作答</label><textarea id="answer" rows="9" maxlength="6000">'+escape(draft.answers[i])+'</textarea>';
  app.innerHTML='<section class="surface"><div class="headrow"><h2>已答 <span id="count">'+count+'</span> / '+pack.questions.length+
    '</h2><span class="timer" id="clock" aria-label="作答剩余时间"></span></div><nav class="nav" aria-label="切换题目">'+nav+'</nav>'+
    '<p class="cat">第 '+(i+1)+' 题 · '+escape(q.topic)+(q.skill?' · '+escape(q.skill):'')+'</p><h2 id="question" tabindex="-1" class="feedback-text">'+escape(q.prompt)+'</h2>'+
    input+'<div class="actions gap"><button class="btn" data-index="'+(i-1)+'" '+(i===0?'disabled':'')+'>上一题</button>'+
    '<button class="btn" data-index="'+(i+1)+'" '+(i===pack.questions.length-1?'disabled':'')+'>下一题</button>'+
    '<button class="btn primary" id="submit" '+(count!==pack.questions.length?'disabled':'')+'>'+
    (pack.mode==='综合知识'?'交卷':'对照评分点')+'</button></div><p id="status" class="error gap" role="status"></p></section>';
  clock();
  if (moveFocus) document.querySelector('#question').focus();
}

function renderRubric(items) {
  app.innerHTML='<section class="surface"><h2>对照评分点</h2><p>勾选答案里已清楚写出的要点，再提交自评。建议用 9 分钟复盘，留 3 分钟记录。</p>'+
    items.map((r,i)=>'<section class="rubric gap"><h3>第 '+(i+1)+' 项 · '+escape(pack.questions[i].topic)+'</h3>'+
      '<details><summary>查看你的原答</summary><p class="feedback-text">'+escape(draft.answers[i])+'</p></details>'+
      '<p class="gap feedback-text">'+escape(r.reference)+'</p>'+r.points.map((s,j)=>'<label><input type="checkbox" data-rubric="'+i+'" value="'+j+'">'+escape(s)+'</label>').join('')+'</section>').join('')+
    '<label for="remark">复盘备注（可选）</label><textarea id="remark" rows="2" maxlength="500"></textarea><button class="btn primary" id="submit">保存自评与原答</button><p id="status" class="error gap" role="status"></p></section>';
}

function reviewOptions(question, answer) {
  const options = question.options.map((option, index) => {
    const selected = index === answer ? ' <strong>你的选择</strong>' : '';
    const correct = index === question.correct ? ' <strong>正确答案</strong>' : '';
    return `<li class="feedback-text">${escape(option)}${selected}${correct}</li>`;
  });
  return `<ol type="A" aria-label="原题选项">${options.join('')}</ol>`;
}

function renderResult(value) {
  clearInterval(timer);
  const {pack,attempt,results}=value;
  const earned=results.reduce((a,x)=>a+x.earned,0),total=results.reduce((a,x)=>a+x.total,0);
  const issues=results.filter(x=>['wrong','partial','unsure'].includes(x.status)).length;
  const note=attempt.submitted?'已保存到云端 · '+escape(attempt.submitted):'已从设备 A 导入 · 原反馈未记录日期';
  app.innerHTML='<section class="surface"><h2 class="scores">'+earned+' / '+total+(pack.mode==='综合知识'?'':'（自评）')+
    '</h2><p>'+note+'</p><p>'+issues+' 项已纳入错题、猜对或评分点复练。</p><a class="btn link-button gap" href="/">回到复习总览</a></section>'+
    '<section class="surface"><h2>答案与讲解</h2><div class="review-row">'+pack.questions.map((q,i)=>{
      const r=results[i];
      const marked=!['right','self'].includes(r.status);
      const inline=q.options?reviewOptions(q,attempt.answers[i]):
        '<p class="feedback-text">你的作答 '+escape(attempt.answers[i])+'</p><ul>'+q.rubric.map((point,j)=>'<li>'+
        (attempt.rubric[i].includes(j)?'已写出 · ':'待补 · ')+escape(point)+'</li>').join('')+'</ul>';
      return '<details '+(marked?'open':'')+'><summary><span class="cat '+(r.status==='wrong'?'bad':'')+'">'+labels[r.status]+'</span>'+
        (i+1)+'. '+escape(q.topic)+(q.skill?' · '+escape(q.skill):'')+'</summary><p class="feedback-text">'+escape(q.prompt)+'</p>'+inline+
        '<p class="feedback-text"><strong>解析</strong> '+escape(q.explanation)+'</p>'+(q.tip?'<p>'+escape(q.tip)+'</p>':'')+
        (q.href?'<p><a href="'+escape(q.href)+'" rel="noreferrer">'+escape(q.source)+'</a></p>':'<p>'+escape(q.source)+'</p>')+'</details>';
    }).join('')+'</div></section>';
}
async function submit() {
  if (busy||answered()!==pack.questions.length) return;
  busy=true;
  const button=document.querySelector('#submit');
  button.disabled=true;
  error('正在联系云端…');
  try {
    const payload={answers:draft.answers,uncertain:draft.uncertain,minutes:draft.minutes??Math.min(999,Math.floor(time()/60))};
    if (pack.mode!=='综合知识'&&!selfReview) {
      const response=await request('/api/practice/'+id,{...payload,preview:true});
      draft.minutes=payload.minutes;
      save();
      selfReview=response.rubrics;
      renderRubric(selfReview);
      return;
    }
    if (selfReview) {
      payload.rubric=pack.questions.map((_,i)=>[...document.querySelectorAll('[data-rubric="'+i+'"]:checked')].map(x=>Number(x.value)));
      payload.remark=document.querySelector('#remark').value;
    }
    const response=await request('/api/practice/'+id,payload);
    try {localStorage.removeItem(draftKey);}catch{}
    renderResult(response);
  } catch(e) {error(e.message);button.disabled=false;}
  finally {busy=false;}
}

app.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled||busy) return;
  if(button.id==='submit') {submit();return;}
  if(button.dataset.index!=null) {draft.index=Number(button.dataset.index);save();renderDraft(true);}
  if(button.dataset.choice!=null) {draft.answers[draft.index]=Number(button.dataset.choice);save();renderDraft();}
});
app.addEventListener('change',event=>{
  if(event.target.id!=='uncertain') return;
  draft.uncertain=draft.uncertain.filter(x=>x!==draft.index);
  if(event.target.checked) draft.uncertain.push(draft.index);
  save();
});
app.addEventListener('input',event=>{
  if(event.target.id!=='answer') return;
  draft.answers[draft.index]=event.target.value;
  const count=answered();
  document.querySelector('#count').textContent=count;
  document.querySelector('#submit').disabled=count!==pack.questions.length;
  document.querySelectorAll('[data-index="'+draft.index+'"]')[0].classList.toggle('done',Boolean(event.target.value.trim()));
  save();
});

async function start() {
  try {
    if (!id) {home(await request('/api/progress'));return;}
    const value=await request('/api/practice/'+encodeURIComponent(id));
    pack=value.pack;
    document.querySelector('#heading').textContent=pack.title;
    document.querySelector('#subtitle').textContent=pack.id+' · '+pack.mode+' · 18 分钟作答 · 9 分钟复盘 · 3 分钟记录';
    if (value.attempt) {renderResult(value);return;}
    draft={index:0,answers:Array(pack.questions.length).fill(null),uncertain:[],started:Date.now()};
    try {
      const local=JSON.parse(localStorage.getItem(draftKey));
      if(local?.answers?.length===pack.questions.length) draft=local;
    } catch {}
    save();
    renderDraft();
    timer=setInterval(clock,1000);
  } catch(e) {app.innerHTML='<section class="surface error" role="alert">'+escape(e.message)+'</section>';}
}
start();
