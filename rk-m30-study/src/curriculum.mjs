// 主题名是历史题目的索引。每个提示给出可轮换的考点，不预存题干。
export const directions = {
  架构设计与评估: {
    质量属性: '用刺激、环境和响应度量描述性能、可用性或可修改性。',
    架构评估: '用 ATAM 效用树识别风险、敏感点和权衡点。',
    架构风格: '从约束判断分层、管道过滤、黑板和事件驱动的适用性。',
    架构视图与文档: '区分 4+1 视图，选择能回答干系人问题的图与决策记录。',
    架构设计过程: '提炼架构驱动因素，按质量属性分解职责与接口。',
    架构演化: '识别侵蚀与技术债，设计渐进迁移、兼容和回退方案。'
  },
  系统工程与信息化: {
    系统工程: '区分生命周期、可行性分析、系统分解与集成验证。',
    信息系统规划: '根据决策层次区分业务处理、管理信息与决策支持系统。',
    企业架构: '建立业务、数据、应用与技术架构之间的映射。',
    业务流程: '找出流程瓶颈，比较流程优化、重组与自动化。',
    企业应用集成: '选择数据、接口、消息或流程集成，处理异构系统边界。'
  },
  软件工程与建模: {
    需求工程: '从材料中识别功能、质量约束、需求冲突与追踪关系。',
    软件测试: '选择边界值、等价类、路径覆盖及集成测试策略。',
    软件工程: '比较 RUP、敏捷、原型与瀑布模型的阶段产物和风险。',
    'UML 建模': '补全用例、类、顺序或状态图，核对消息、关系和多重性。',
    软件设计: '判断内聚、耦合、职责和依赖方向。',
    设计模式: '从变化点选择创建型、结构型或行为型模式并解释代价。',
    构件与复用: '明确构件契约、接口适配、复用条件和产品线可变点。'
  },
  计算平台与网络: {
    计算机组成: '计算流水线、Cache 命中耗时及处理器加速比。',
    操作系统: '推演调度、同步互斥、死锁、分页和页面置换。',
    网络: '计算子网与路由，分析协议、传输时延和负载均衡。',
    存储与虚拟化: '比较 RAID 容量与容错、块和文件存储及资源隔离。',
    嵌入式与实时系统: '按截止期、资源与功耗选择调度和软硬件划分。',
    信息物理系统: '分析感知、计算、控制闭环与云边端任务分配。'
  },
  数据管理与智能应用: {
    数据架构: '从概念模型推导逻辑表、分区和读写路径。',
    数据库: '分析函数依赖、范式、关系代数、SQL 与索引选择。',
    事务与并发控制: '判断隔离异常、封锁、版本控制与故障恢复。',
    数据仓库与大数据: '区分事实与维度、OLAP、批流处理和数据湖。',
    数据治理: '为主数据、质量校验、血缘和生命周期确定责任。',
    知识图谱: '区分实体识别、消歧、融合与关系推理。',
    'AI 应用设计': '考察检索、授权、输出评估与人工复核的边界。'
  },
  分布式与云架构: {
    分布式系统: '分析复制、一致性、分区容错、幂等与分布式事务。',
    服务化与微服务: '比较 SOA、微服务、领域边界和服务治理策略。',
    中间件: '选择 RPC、消息队列或事务中间件，处理重试与顺序。',
    'Web 架构': '设计会话、CDN、反向代理与多级缓存失效策略。',
    云原生: '权衡容器编排、弹性伸缩、滚动发布和服务网格。'
  },
  质量与运行保障: {
    可靠性: '计算串并联系统可靠度和可用度，比较冗余与故障切换。',
    性能计算: '计算响应时间、吞吐量、加速比并识别瓶颈。',
    容量估算: '用 Little 定律、峰值流量与冗余系数估算容量。',
    容灾与恢复: '依 RTO、RPO 选择备份、异地复制和恢复演练方案。',
    可观测性: '关联日志、指标、追踪，验证告警与服务目标。',
    部署与运维: '为持续交付、灰度、回滚和故障复盘设定门槛。'
  },
  信息安全: {
    安全架构: '划分信任边界，选择纵深防御和最小权限措施。',
    信息安全基础: '区分机密性、完整性、可用性及签名与证书的用途。',
    身份与访问控制: '比较认证、授权、单点登录、RBAC 和 ABAC。',
    网络与应用安全: '按场景选择网络隔离、传输保护、输入校验和审计。',
    数据安全: '根据分类分级选择脱敏、存储保护和访问审计。'
  },
  项目管理与规范: {
    项目计划: '计算关键路径、时差、挣值偏差与完工估算。',
    项目管理: '分析范围、成本、沟通、质量、采购与风险应对。',
    配置管理: '区分配置项、基线、变更控制与配置审计。',
    标准化: '判断标准类别、适用范围与软件质量模型。',
    法律法规与知识产权: '区分软件著作权、专利、合同归属和许可义务。'
  },
  算法数学与英语: {
    数据结构与算法: '推演树与图、查找和排序，比较时间与空间复杂度。',
    数学与运筹: '求解概率期望、决策树、线性规划与资源调度。',
    专业英语: '用英文技术段落训练术语辨析、指代和上下文填空。'
  }
};

export const skills = {
  案例分析: {
    需求与场景: '从材料定位干系人、约束和可测量的质量场景。',
    图表与建模: '按题干补全模型、接口或时序，核对上下文一致性。',
    方案与权衡: '结合约束比较至少两种方案，说明代价和选择依据。',
    计算与判断: '列出条件、公式、代入和单位，再解释结果能否达标。',
    故障与对策: '从症状定位成因，给出针对性架构策略及其副作用。',
    验证与改进: '为方案给出验证方法、通过标准与失败后的处理。'
  },
  论文: {
    审题与提纲: '拆解各子问，列出论点、项目证据及对应段落。',
    项目与职责: '结合真实项目说明业务规模、约束、个人角色和决策权限。',
    架构与选型: '比较备选方案，把选择理由落到项目约束和架构决策上。',
    实施与难点: '展开一个具体难点，交代关键实现、协作和修正过程。',
    效果与反思: '用可核实的前后指标或验收证据说明成效，交代不足与改进。',
    摘要与成文: '写摘要或限时段落，检查项目、主题、方法与结果前后呼应。'
  }
};

export const domains = Object.fromEntries(
  Object.entries(directions).map(([name, topics]) => [name, Object.keys(topics)])
);
export const topicGuides = Object.assign({}, ...Object.values(directions));

export const phases = [
  {
    until: '2027-01-31', name: '核心诊断',
    goal: '每轮完成 3 套综合、2 套案例、2 次论文训练。争取练遍 55 个综合主题，案例和论文各练齐 6 项能力，整理一个真实项目。',
    rotation: ['综合知识', '案例分析', '综合知识', '论文', '综合知识', '案例分析', '论文'],
    priority: ['架构设计与评估', '软件工程与建模', '计算平台与网络', '数据管理与智能应用']
  },
  {
    until: '2027-02-28', name: '专项巩固',
    goal: '每轮选两个反复失分点，用新场景检验。案例写出方案、代价和验证方法，论文补充项目决策与实施证据。',
    rotation: ['案例分析', '综合知识', '论文', '案例分析', '综合知识', '案例分析', '论文'],
    priority: ['质量与运行保障', '分布式与云架构', '信息安全', '架构设计与评估']
  },
  {
    until: '2027-03-31', name: '跨科应用',
    goal: '每轮贯通一个主题。先做概念判断，再用案例论证，最后写成项目段落。月底前完成两份可复用的论文提纲。',
    rotation: ['综合知识', '案例分析', '论文', '综合知识', '论文', '案例分析', '论文'],
    priority: ['系统工程与信息化', '架构设计与评估', '数据管理与智能应用', '分布式与云架构']
  },
  {
    until: '2027-04-30', name: '限时冲刺',
    goal: '三科都按 18 分钟限时作答。每轮检查最近 3 套同科成绩、猜对和漏写评分点，下一轮优先修正反复失分项。',
    rotation: ['综合知识', '案例分析', '论文', '综合知识', '案例分析', '综合知识', '论文'],
    priority: ['算法数学与英语', '项目管理与规范', '架构设计与评估', '质量与运行保障']
  }
];

function progressFor(items, practiced, pending, review) {
  return {
    covered: items.filter(item => practiced.has(item)),
    remaining: items.filter(item => !practiced.has(item)),
    pending: items.filter(item => pending.has(item)),
    review: items.filter(item => review.has(item))
  };
}

export function measureCoverage(completed, open, stats) {
  const pending = open?.questions ?? [];
  const unresolved = stats.filter(s => s.due);
  const practiced = new Set(completed.map(q => q.topic));
  const planned = new Set(pending.map(q => q.topic));
  const review = new Set(unresolved.map(s => s.topic));
  const coverage = Object.entries(domains).map(([name, topics]) => ({
    name, ...progressFor(topics, practiced, planned, review)
  }));

  const tracks = {};
  for (const mode of ['综合知识', ...Object.keys(skills)]) {
    const field = mode === '综合知识' ? 'topic' : 'skill';
    const items = Object.keys(skills[mode] ?? topicGuides);
    const labels = rows => new Set(rows.filter(q => q.mode === mode).map(q => q[field]));
    tracks[mode] = progressFor(items, labels(completed),
      new Set(open?.mode === mode ? pending.map(q => q[field]) : []), labels(unresolved));
  }
  return { coverage, tracks };
}

function practiceCounts(completed, mode, field) {
  const visits = new Map();
  completed.forEach((q, index) => {
    const key = q[field];
    if (q.mode !== mode || !key) return;
    visits.set(key, { count: (visits.get(key)?.count ?? 0) + 1, last: index });
  });
  return visits;
}

export function recommendSkills(completed, mode) {
  if (!skills[mode]) return [];
  const visits = practiceCounts(completed, mode, 'skill');
  return Object.entries(skills[mode])
    .map(([skill, guide]) => ({ skill, guide, count: 0, last: -1, ...visits.get(skill) }))
    .sort((a, b) => a.count - b.count || a.last - b.last)
    .slice(0, 3).map(({ skill, guide }) => ({ skill, guide }));
}

// 优先从不同方向各取一个候选，首轮之后按练习次数与最近出现顺序轮换。
export function recommendTopics(completed, phase, mode) {
  const visits = practiceCounts(completed, mode, 'topic');
  const groups = [...new Set([...phase.priority, ...Object.keys(domains)])];
  const candidates = [];
  for (const name of groups) {
    const topics = domains[name];
    const covered = topics.filter(topic => visits.has(topic)).length;
    const ranked = topics.map(topic => ({
      topic, name, ratio: covered / topics.length, count: 0, last: -1, ...visits.get(topic)
    })).sort((a, b) => a.count - b.count || a.last - b.last);
    ranked.forEach((item, rank) => candidates.push({ ...item, rank }));
  }
  return candidates.sort((a, b) => a.count - b.count || a.rank - b.rank ||
    a.ratio - b.ratio || a.last - b.last).slice(0, 6)
    .map(({ name, topic }) => ({ domain: name, topic, guide: topicGuides[topic] }));
}
