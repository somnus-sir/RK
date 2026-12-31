import baseline from './baseline.json' with { type: 'json' };
import nextRows from './next.json' with { type: 'json' };
import { phases, skills, domains, topicGuides, measureCoverage, recommendTopics, recommendSkills } from './curriculum.mjs';

export const schedule = { answer: 18, review: 9, feedback: 3 };
const dayMillis = 86400000;
const knownTypes = ['核心考点','历年考点改编','热点推演','错题复练','猜对复练'];
const ids = /^RK-M30-\d{3,}$/;
const safeURL = /^https:\/\/[^\s]+$/i;

const second = {
  id: 'RK-M30-002',
  phase: '核心诊断',
  mode: '综合知识',
  day: '2026-12-28',
  title: '补齐诊断错题，进入架构质量属性',
  why: '复练 RUP、最长前缀匹配、Little 定律与 PDB；用 ATAM、质量属性、事件一致性和容量题连接后续案例训练。',
  questions: nextRows.map(([type,topic,key,difficulty,prompt,options,correct,explanation,tip,href],i) => ({
    id: 'M30-002-' + String(i+1).padStart(2,'0'), type,topic,key,difficulty,prompt,options,correct,explanation,tip,href,
    source: href ? '技术文档 · 原创热点推演' : i<4 ? 'RK-M30-001 考点变式' : '核心考点 · 原创变式'
  }))
};

export const starterPacks = [baseline.pack, second];
export const starterAttempts = { [baseline.pack.id]: baseline.attempt };
export const normalize = (s) => s.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'').toLowerCase();
const has = (x) => typeof x === 'string' && x.trim().length>0;
const round = (n) => Math.round(n);

export function today(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{ timeZone:'Asia/Shanghai' }).format(now);
}

function dateAfter(day, n) {
  return new Date(Date.parse(day) + n * dayMillis).toISOString().slice(0,10);
}

export function grade(pack, attempt) {
  return pack.questions.map((q,i) => {
    if (q.options) {
      const correct = attempt.answers[i] === q.correct;
      return { status: !correct ? 'wrong' : attempt.uncertain.includes(i) ? 'unsure' : 'right', earned: Number(correct), total: 1 };
    }
    const points = attempt.rubric[i] ?? [];
    return { status: points.length < q.rubric.length ? 'partial' : 'self', earned: points.length, total: q.rubric.length };
  });
}

export function validateAttempt(pack, input) {
  const count = pack.questions.length;
  if (!Array.isArray(input?.answers) || input.answers.length!==count) throw Error('请提交每道题的答案。');
  const answers = input.answers.map((answer,i) => {
    if (pack.questions[i].options) {
      if (Number.isInteger(answer) && answer>=0 && answer<=3) return answer;
      throw Error('请完成全部选择题。');
    }
    if (has(answer) && answer.length<=6000) return answer.trim();
    throw Error('请填写案例或论文答复，单项最多 6000 字。');
  });
  const uncertain = Array.isArray(input.uncertain) ? [...new Set(input.uncertain)] : [];
  if (uncertain.some(i=>!Number.isInteger(i)||!pack.questions[i]?.options)) throw Error('猜对标记不合法。');
  const rubric = pack.questions.map((q,i)=>{
    if (q.options) return [];
    const value = input.rubric?.[i];
    if (!Array.isArray(value) || value.some(p=>!Number.isInteger(p)||p<0||p>=q.rubric.length)) throw Error('请按评分要点完成自评。');
    return [...new Set(value)];
  });
  if (input.minutes != null && (!Number.isInteger(input.minutes)||input.minutes<0||input.minutes>999)) throw Error('用时应为 0–999 的整数分钟。');
  if (input.remark != null && (typeof input.remark !== 'string'||input.remark.length>500)) throw Error('备注最多 500 字。');
  return { answers, uncertain, rubric, minutes: input.minutes ?? null, remark: input.remark ?? '', submitted: today() };
}

function recentPerformance(history, mode) {
  const recent = history.filter(entry => entry.mode === mode).slice(-3);
  const earned = recent.reduce((sum, entry) => sum + entry.earned, 0);
  const total = recent.reduce((sum, entry) => sum + entry.total, 0);
  return { count: recent.length, ratio: total ? earned / total : null };
}

const complementaryMode = { 综合知识: '案例分析', 案例分析: '论文', 论文: '综合知识' };
const questionCounts = {
  综合知识: { min: 15, max: 15 },
  案例分析: { min: 2, max: 2 },
  论文: { min: 1, max: 4 }
};

function phaseFor(day) {
  return phases.find(phase => day <= phase.until) ?? phases.at(-1);
}

function dailyPlan(history, focus, day, phase) {
  const sessions = new Map();
  for (const entry of history) {
    if (!entry.date || entry.date > day) continue;
    sessions.set(entry.date, (sessions.get(entry.date) ?? 0) + 1);
  }
  // 交卷日已按上海时区保存。同一天加练只计入练习量，次日继续主练顺序。
  const dates = [...sessions.keys()];
  const firstDay = dateAfter(day, -6);
  const recent = dates.filter(date => date >= firstDay);
  const completed = sessions.get(day) ?? 0;
  const phaseDays = dates.filter(date => phaseFor(date) === phase).length;
  const nextMain = phase.rotation[phaseDays % phase.rotation.length];
  const tomorrow = phaseFor(dateAfter(day, 1));
  const daily = {
    completed,
    activeDays: recent.length,
    bonusDays: recent.filter(date => sessions.get(date) >= 2).length,
    nextMain: completed && tomorrow !== phase ? tomorrow.rotation[0] : nextMain
  };
  if (!completed) return { daily, session: '主练', mode: nextMain };

  const counts = new Map();
  for (const item of focus) counts.set(item.mode, (counts.get(item.mode) ?? 0) + 1);
  const mostDue = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a))[0];
  const first = history.find(entry => entry.date === day);
  return { daily, session: '加练', mode: mostDue ?? complementaryMode[first.mode] };
}

export function summarize(packs, attempts, day=today()) {
  const topics = new Map();
  const problems = [];
  const history = [];
  const completed = [];
  // 001 导入时没有日期。以第一条有日期的答卷为复练起点，避免重读时把到期日推到今天。
  const firstDated = packs.map(pack => attempts[pack.id]?.submitted).find(Boolean) ?? day;
  for (const pack of packs) {
    const attempt = attempts[pack.id];
    if (!attempt) continue;
    const results = grade(pack, attempt);
    history.push({id:pack.id,mode:pack.mode,date:attempt.submitted,minutes:attempt.minutes,remark:attempt.remark,
      earned:results.reduce((a,x)=>a+x.earned,0),total:results.reduce((a,x)=>a+x.total,0),self:pack.mode!=='综合知识'});
    pack.questions.forEach((q,i) => {
      const result = results[i];
      completed.push({ mode: pack.mode, topic: q.topic, skill: q.skill });
      const s=topics.get(q.key) ?? {key:q.key,topic:q.topic, attempts:0,stable:0,streak:0,wrong:0,unsure:0,partial:0,due:null};
      s.attempts++;
      s.last = pack.id;
      if (['wrong','unsure','partial'].includes(result.status)) {
        s[result.status]++;
        s.streak=0;
        s.due = attempt.submitted ? dateAfter(attempt.submitted, result.status==='unsure'?3:1) : firstDated;
        s.lastIssue = result.status;
        s.mode = pack.mode;
        s.skill = q.skill;
        s.missing = q.rubric?.filter((_,j)=>!attempt.rubric[i].includes(j));
        problems.push({id:q.id,pack:pack.id,key:q.key,topic:q.topic,status:result.status,
          prompt:q.prompt,answer:attempt.answers[i],reference:q.options ? q.options[q.correct] : q.rubric,
          ...(q.options ? {options:q.options,correct:q.correct} : {}),
          explanation:q.explanation,mode:pack.mode,skill:q.skill,missing:s.missing});
      } else {
        if (result.status==='right') s.stable++;
        const checkedOn = attempt.submitted ?? day;
        if (!s.due || (checkedOn >= s.due && pack.mode === s.mode)) {
          s.streak++;
          if (s.due) s.due = s.streak >= 2 ? null : dateAfter(checkedOn, 7);
        }
      }
      topics.set(q.key,s);
    });
  }
  const stats=[...topics.values()];
  const focus=stats.filter(s=>s.due && s.due<=day).sort((a,b)=>(b.wrong+b.partial)-(a.wrong+a.partial) || b.unsure-a.unsure || a.due.localeCompare(b.due));
  const scheduled = phaseFor(day);
  const {daily, session, mode: plannedMode} = dailyPlan(history, focus, day, scheduled);
  const open=packs.find(p=>!attempts[p.id]);
  const {coverage, tracks} = measureCoverage(completed, open, stats);
  const mode = open?.mode ?? plannedMode;
  const objectiveMode = mode === '综合知识';
  const dueForMode = focus.filter(s => s.mode === mode);
  const track = tracks[mode];
  const targets = recommendTopics(completed, scheduled, mode);
  const skillTargets = recommendSkills(completed, mode);
  const performance = recentPerformance(history, mode);
  const objective = objectiveMode ? performance : recentPerformance(history, '综合知识');
  let level = 2;
  if (dueForMode.length >= 3 || (performance.ratio !== null && performance.ratio < 0.65)) level = 1;
  else if (performance.count >= 2 && performance.ratio >= 0.85) level = 3;
  const remainingDays=Math.max(0,Math.floor((Date.parse('2027-04-30')-Date.parse(day))/dayMillis)+1);
  return {day,examMonth:'2027-05',finishBy:'2027-04-30',remainingDays,
    plan:phases,phase:scheduled.name,goal:scheduled.goal,daily,weeklySessions:7,maxWeeklySessions:14,
    schedule,coverage,tracks,stats,focus,problems,history,open:open?.id ?? null,
    next:{mode, session, questionCount:questionCounts[mode],
      phase:scheduled.name,difficulty:level,objectivePercent:objective.count?round(objective.ratio*100):null,
      focus:dueForMode.slice(0,4), targets, skillTargets,
      gaps:objectiveMode ? track.remaining : [], skillGaps:objectiveMode ? [] : track.remaining,
      minNewTopics:objectiveMode ? Math.min(3, track.remaining.length) : 0,
      minDomains:objectiveMode ? 4 : 0,
      minNewSkills:!objectiveMode && track.remaining.length ? 1 : 0,
      hotspotLimit:scheduled.name==='限时冲刺'?2:3},
    issued:packs.map(p=>({id:p.id,phase:p.phase,mode:p.mode,title:p.title,why:p.why,
      questions:p.questions.map(({id,key,type,topic,skill,prompt,source,href,fingerprint})=>({id,key,type,topic,skill,prompt,source,href,fingerprint}))}))};
}

export function validatePack(input, state, packs) {
  if (state.open) throw Error('已有待完成练习 '+state.open+'，请复用该套。');
  if (input.phase!==state.next.phase || input.mode!==state.next.mode) throw Error('题型或阶段与读档后的出题计划不符。');
  if (!has(input.title)||input.title.length>100||!has(input.why)||input.why.length>700) throw Error('需要标题和本套与全局计划的关系。');
  const questions=input.questions;
  const n=questions?.length;
  const {min, max} = questionCounts[input.mode];
  if (!Array.isArray(questions) || n < min || n > max) {
    throw Error('综合知识需要 15 题，案例分析固定 2 题，论文需要 1–4 个作答项。');
  }
  const previous=packs.flatMap(p=>p.questions);
  const signatures=new Set(previous.map(q=>normalize(q.prompt)));
  const prior = new Map(state.stats.map(s => [s.key, s]));
  const seen=new Set();
  const registered=questions.map(q=>{
    if (![q.topic,q.key,q.prompt,q.explanation,q.source].every(has) || !knownTypes.includes(q.type)
      || !/^[A-Z0-9][A-Z0-9-]{1,79}$/.test(q.key) || ![1,2,3].includes(q.difficulty)
      || q.prompt.length>3500 || q.explanation.length>4000) throw Error('每题需注明题型、标签、难度、题干、解析和来源。');
    const signature=normalize(q.prompt);
    if (signatures.has(signature)||seen.has(q.key)) throw Error('重复题干或考点：'+q.key);
    const record = prior.get(q.key);
    if (record && record.topic !== q.topic) throw Error('复用考点须沿用原主题：'+q.key);
    if (!Object.hasOwn(topicGuides, q.topic) && !record) throw Error('请选择计划内的主题：'+q.topic);
    if (input.mode !== '综合知识' && (!has(q.skill) || !Object.hasOwn(skills[input.mode], q.skill))) {
      throw Error('请为每个作答项选择该科目的训练能力：'+Object.keys(skills[input.mode]).join('、'));
    }
    if (record && !has(q.repeatReason)) throw Error('重复考点须注明复练理由：'+q.key);
    if (record?.due) {
      const type = record.lastIssue === 'unsure' ? '猜对复练' : '错题复练';
      if (record.due > state.day || input.mode !== record.mode) throw Error('该考点尚未到期或属于其他科目：'+q.key);
      if (q.type !== type || (record.skill && q.skill !== record.skill)) {
        throw Error('请沿用原训练能力并标记为'+type+'：'+q.key);
      }
    } else if (['错题复练','猜对复练'].includes(q.type)) {
      throw Error('复练必须引用已到期的考点：'+q.key);
    } else if (record && q.type !== '核心考点') {
      throw Error('已巩固考点仅可作为核心考点变式：'+q.key);
    }
    if (['历年考点改编','热点推演'].includes(q.type)&&!safeURL.test(q.href??'')) throw Error('历年或热点题需要可追溯的 HTTPS 来源。');
    if (q.href && !safeURL.test(q.href)) throw Error('来源链接应为 HTTPS。');
    if (input.mode==='综合知识') {
      if (!Array.isArray(q.options)||q.options.length!==4||!q.options.every(has)||
        new Set(q.options.map(normalize)).size!==4||!Number.isInteger(q.correct)||q.correct<0||q.correct>3) throw Error('选择题须提供四个不同选项和唯一正确答案。');
    } else if (!Array.isArray(q.rubric)||q.rubric.length<3||q.rubric.length>10||!q.rubric.every(has)) {
      throw Error('主观题需提供 3–10 条可对照的评分要点。');
    }
    signatures.add(signature);
    seen.add(q.key);
    const common={type:q.type,topic:q.topic,key:q.key,difficulty:q.difficulty,prompt:q.prompt,
      explanation:q.explanation,tip:q.tip,source:q.source,href:q.href,repeatReason:q.repeatReason};
    return input.mode==='综合知识'?{...common,options:q.options,correct:q.correct}:{...common,skill:q.skill,rubric:q.rubric};
  });
  if (registered.filter(q=>q.type==='热点推演').length>state.next.hotspotLimit) throw Error('本套热点题超出配额。');
  const aim=state.next.focus;
  if (aim.length&&!registered.some(q=>aim.some(s=>s.key===q.key))) throw Error('至少纳入一项到期的错题或猜对复练。');
  const { minDomains, minNewTopics, minNewSkills, gaps, skillGaps } = state.next;
  if (input.mode === '综合知识') {
    const topics = new Set(registered.map(q => q.topic));
    const breadth = Object.values(domains).filter(group => group.some(topic => topics.has(topic)));
    if (breadth.length < minDomains) throw Error('综合知识套至少覆盖 '+minDomains+' 个方向。');
    if (gaps.filter(topic => topics.has(topic)).length < minNewTopics) {
      throw Error('综合知识套需补齐至少 '+minNewTopics+' 个不同的未练主题。');
    }
  } else if (minNewSkills && !registered.some(q => skillGaps.includes(q.skill))) {
    throw Error('请增加一项该科目尚未练过的能力，可与复练共用同一个项目场景。');
  }
  if (!registered.some(q=>q.difficulty===state.next.difficulty)) throw Error('需要包含符合建议难度的题。');
  const number=Math.max(...packs.map(p=>Number(p.id.split('-').at(-1))))+1;
  const suffix=String(number).padStart(3,'0');
  return {id:'RK-M30-'+suffix,day:state.day,phase:input.phase,mode:input.mode,title:input.title,why:input.why,
    questions:registered.map((q,i)=>({...q,id:'M30-'+suffix+'-'+String(i+1).padStart(2,'0')}))};
}

export function validId(id) { return ids.test(id); }
