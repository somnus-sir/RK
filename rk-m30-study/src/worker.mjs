import { skills, topicGuides } from './curriculum.mjs';
import { manageReadAccess, readCredentialUser } from './cloud-read.mjs';
import { page, roadmap, cloudAccessPage } from './data.mjs';
import { grade, schedule, starterPacks, starterAttempts, summarize, validateAttempt, validatePack, validId } from './study.mjs';

const headers = {'cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers});
const tools = [
  {
    name:'read_study_progress',
    description:'继续系统架构设计师复习前先调用。读取暂定 2027 年 5 月复习路线、待做套题、分科覆盖、近期题目、错题与猜对、到期复练、近七天练习天数、今日已交卷次数和主练或加练建议。',
    inputSchema:{type:'object',properties:{pack_id:{type:'string',description:'可选。读取指定已交卷练习的原始题干、全部选项、用户作答、正确答案、解析和评分。复盘选择题时，先逐字列出完整题干和 A–D 选项，标明用户所选和正确项，再给解析。'}},additionalProperties:false}
  },
  {
    name:'publish_study_pack',
    description:'仅当用户请求出题且 read_study_progress 没有 open 套题时调用。按 next 的阶段、科目、难度和覆盖缺口编写原创题，why 说明本套作用。优先 targets。综合须跨 minDomains 个方向、补足 minNewTopics 个 gaps。案例或论文围绕同一项目，逐项标 skill，按 minNewSkills 补 skillGaps。结合公开大纲、教材、可验证考后资料或技术文档。标记热点推演，不声称命中概率。每次 30 分钟，18 分钟作答、9 分钟复盘、3 分钟记录。综合 15 题，案例固定同一材料下恰好 2 题，每题一个明确任务，论文 1–4 项。若 next.focus 非空至少复练其中一项，沿用 key、topic、原 skill，填 repeatReason。猜对标猜对复练，答错或漏写标错题复练。成功后返回完成与交卷链接。',
    inputSchema:{type:'object',required:['title','why','phase','mode','questions'],properties:{
      title:{type:'string'},why:{type:'string'},phase:{type:'string'},mode:{type:'string',enum:['综合知识','案例分析','论文']},
      questions:{type:'array',items:{type:'object',required:['type','topic','key','difficulty','prompt','explanation','source'],properties:{
        type:{type:'string',enum:['核心考点','历年考点改编','热点推演','错题复练','猜对复练']},
        topic:{type:'string',description:'使用 coverage 中的主题原名，复练沿用原主题。'},
        skill:{type:'string',enum:Object.values(skills).flatMap(group => Object.keys(group)),description:'案例和论文每项必填，使用对应 tracks 中的能力名。'},
        key:{type:'string',description:'稳定的考点 ID。复练沿用原 ID。'},difficulty:{type:'integer',enum:[1,2,3]},
        prompt:{type:'string'},options:{type:'array',items:{type:'string'}},correct:{type:'integer',description:'正确选项下标，从 0 开始。'},
        rubric:{type:'array',items:{type:'string'},description:'主观题自评的具体评分点。'},
        explanation:{type:'string'},tip:{type:'string'},source:{type:'string'},href:{type:'string'},repeatReason:{type:'string'}
      }}}
    }}
  }
];

async function read(db,user) {
  const results=await db.batch([
    db.prepare('SELECT body FROM packs WHERE user_id=?').bind(user),
    db.prepare('SELECT id,body FROM attempts WHERE user_id=?').bind(user)
  ]);
  const packs=[...starterPacks,...results[0].results.map(x=>JSON.parse(x.body))]
    .sort((a,b)=>Number(a.id.split('-').at(-1))-Number(b.id.split('-').at(-1)));
  const attempts={...starterAttempts,...Object.fromEntries(results[1].results.map(x=>[x.id,JSON.parse(x.body)]))};
  return {packs,attempts};
}

function visiblePack(pack,attempt) {
  if (attempt) return pack;
  return {...pack,questions:pack.questions.map(({correct,explanation,rubric,tip,source,href,...q})=>q)};
}

function result(pack,attempt) {
  return {pack:visiblePack(pack,attempt),attempt:attempt??null,results:attempt?grade(pack,attempt):null,schedule};
}

const reviewFormat = '复盘已交卷的选择题时，先逐字列出完整题干和 A–D 原始选项，标明用户所选和正确项，再给解析。';

function studyReadout(packs, attempts, url, requested) {
  const practice = id => new URL('/practice/' + id, url.origin).href;
  if (requested !== null && requested !== undefined) {
    if (!validId(requested)) return {error:'练习编号无效。'};
    const pack = packs.find(item => item.id === requested);
    if (!pack || !attempts[requested]) return {error:'该套题尚未交卷，或不存在。'};
    return {...result(pack, attempts[requested]), url:practice(requested), reviewFormat};
  }
  const progress = summarize(packs, attempts);
  return {...progress, issued:progress.issued.slice(-3), problems:progress.problems.slice(-20),
    home:url.origin, practice:progress.open ? practice(progress.open) : null, reviewFormat,
    usage:'任意对话先读档。有 open 则继续该套。每天一次主练，第二次可选。有出题工具且用户要求新题时，按 next.session 和 next.mode 编题并登记。加练优先到期复练，无到期则换科练习。若 daily.completed 已达 2，建议今天收尾，下一次主练为 daily.nextMain。案例固定同一材料两题，每题一个明确任务。主观题优先 skillTargets，同时有复练和新能力时安排两个小问。已发题目保留原卷。主观题得分来自自评，可结合原答和评分点点评。'};
}

async function cloudRead(request, env, url) {
  if (request.method !== 'GET') return json({error:'此接口只支持查询。'}, 405);
  const user = await readCredentialUser(request, env.DB);
  if (!user) return json({error:'只读凭据无效、已撤销或已到期。'}, 401);
  const {packs, attempts} = await read(env.DB, user);
  const data = studyReadout(packs, attempts, url, url.searchParams.get('pack_id'));
  return json(data, data.error ? 404 : 200);
}

async function mcp(request,env,user,url) {
  let rpc;
  try { rpc=await request.json(); } catch { return json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'无效 JSON'}}); }
  const reply=(result)=>json({jsonrpc:'2.0',id:rpc?.id??null,result});
  if (rpc?.method==='server/discover') return reply({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
  if (rpc?.method==='tools/list') return reply({tools});
  if (rpc?.method!=='tools/call') return json({jsonrpc:'2.0',id:rpc?.id??null,error:{code:-32601,message:'未知方法'}});
  const content=(data,isError=false)=>reply({isError,content:[{type:'text',text:JSON.stringify(data)}]});
  if (!user) return content({error:'请用有权限的 ChatGPT 账号连接私人复习应用。'},true);
  try {
    const {packs,attempts}=await read(env.DB,user);
    const progress=summarize(packs,attempts);
    const practice=(id)=>new URL('/practice/'+id,url.origin).href;
    const name=rpc.params?.name;
    if (name==='read_study_progress') {
      const data = studyReadout(packs, attempts, url, rpc.params?.arguments?.pack_id);
      return content(data, Boolean(data.error));
    }
    if (name==='publish_study_pack') {
      if (progress.open) return content({id:progress.open,url:practice(progress.open),existing:true});
      const pack=validatePack(rpc.params.arguments??{},progress,packs);
      const inserted=await env.DB.prepare('INSERT INTO packs (user_id,id,body) VALUES (?,?,?) ON CONFLICT DO NOTHING')
        .bind(user,pack.id,JSON.stringify(pack)).run();
      return content({id:pack.id,url:practice(pack.id),existing:inserted.meta.changes===0});
    }
    return content({error:'未知工具。'},true);
  } catch(e) { return content({error:e.message},true); }
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    const user=request.headers.get('oai-authenticated-user-id');
    const path=url.pathname;
    if (path === '/api/cloud/progress' || path === '/api/read-access') {
      try {
        if (path === '/api/cloud/progress') return await cloudRead(request, env, url);
        return await manageReadAccess(request, env.DB, user, url.origin);
      } catch {
        return json({error:'云端读档暂不可用，请稍后重试。'}, 503);
      }
    }
    if (path==='/mcp' && request.method==='POST') return mcp(request,env,user,url);
    if (request.method==='GET'&&(path==='/'||path==='/roadmap'||path==='/cloud-access'||/^\/practice\/RK-M30-\d{3,}$/.test(path))) {
      if (!user) return Response.redirect(new URL('/signin-with-chatgpt?returnTo='+encodeURIComponent(path),url.origin),302);
      return new Response(path==='/cloud-access'?cloudAccessPage:path==='/roadmap'?roadmap:page,{headers:{...headers,'content-type':'text/html; charset=utf-8',
        'referrer-policy':'same-origin','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'self'"}});
    }
    if (!path.startsWith('/api/')) return json({error:'未找到此页面。'},404);
    if (!user) return json({error:'请登录复习应用。'},401);
    try {
      const {packs,attempts}=await read(env.DB,user);
      if (path==='/api/progress'&&request.method==='GET') {
        const {issued,...progress}=summarize(packs,attempts);
        return json({...progress,topicGuides,skills,issued:issued.map(({questions,...p})=>p)});
      }
      const [, , kind,id]=path.split('/');
      const pack=validId(id??'')&&packs.find(p=>p.id===id);
      if (kind!=='practice'||!pack||path!=='/api/practice/'+id) return json({error:'找不到套题。'},404);
      if (request.method==='GET') return json(result(pack,attempts[id]));
      if (request.method==='POST') {
        if (request.headers.get('origin')!==url.origin||!(request.headers.get('content-type')??'').startsWith('application/json')) {
          return json({error:'请从复习页面提交。'},403);
        }
        if (attempts[id]) return json(result(pack,attempts[id]));
        const text=await request.text();
        if (text.length>30000) return json({error:'答卷内容过长。'},413);
        const input=JSON.parse(text);
        if (input.preview===true) {
          if (pack.mode==='综合知识') return json({error:'请交卷后查看选择题答案。'},400);
          validateAttempt(pack,{...input,rubric:pack.questions.map(()=>[])});
          return json({rubrics:pack.questions.map(q=>({points:q.rubric,reference:q.explanation}))});
        }
        const attempt=validateAttempt(pack,input);
        await env.DB.prepare('INSERT INTO attempts (user_id,id,body) VALUES (?,?,?) ON CONFLICT DO NOTHING')
          .bind(user,id,JSON.stringify(attempt)).run();
        const stored=await env.DB.prepare('SELECT body FROM attempts WHERE user_id=? AND id=?').bind(user,id).first();
        return json(result(pack,JSON.parse(stored.body)));
      }
      return json({error:'不支持此请求。'},405);
    } catch(e) {
      if (/^请|^用时|^备注|^猜对|^Unexpected|required/.test(e.message)) return json({error:'答卷无效。'+e.message},400);
      console.error('study request failed',e.message);
      return json({error:'云端暂未保存，请重试。'},500);
    }
  }
};
