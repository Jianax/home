// 编辑产品的公开说明、品牌与模块故事。任何未上线项均不提供业务 URL。
export const records = [
 {id:'clinical', name:'临床工具集', short:'日常计算与术语查询', kind:'研究工具', status:'open', stage:'现场执行', color:'#b74c36',
  url:'https://cth.jclaw.top/home',action:'打开工具集',caption:'临床工具集介绍',
  summary:'估算样本量、核算试验物资和合同费用，查阅 CTCAE 与 MedDRA 术语。', keywords:'合同 例数 样本量 查询 CTCAE MedDRA 采血管 物资 费用 高脂餐 餐谱',
  steps:[['确定计算条件','在模拟项目中，32 人参加两个周期。每个采血点每人每周期使用一支采血管。'],['调整采血点数','拖动右侧滑块，比较每周期 20 个采血点与 21 个采血点的物资用量。'],['回到实际方案','示例只演示乘法关系。真实用量还要考虑方案、备用比例和中心实际要求。']],
  input:'根据选用的工具准备参数或术语。',output:'核算结果、术语条目或查询索引。',limit:'分级和医学编码由专业人员判断。'},
 {id:'workbench',name:'BE Workbench',short:'药代与生物等效性分析',kind:'研究工具',status:'member',stage:'数据分析',color:'#b9531c',
  url:'https://be-workbench.jclaw.top/',action:'进入工作台',
  summary:'整理药代数据，查看个体和平均浓度曲线，开展生物等效性分析与例数估算。',keywords:'PK BE 曲线 统计 工作台 数据 样本量',
  steps:[['整理浓度记录','先确认时间和样本归属。图中仅用虚构点位演示，无真实项目资料。'],['对照两条曲线','以相同时间轴对照试验制剂和参比制剂，观察上升、达峰和消除阶段。'],['复核输出','回看输入、分析集和模型设置。曲线用来检查数据，不能单独判定生物等效。']],
  input:'已获准使用的数据与分析设置。',output:'参数表、药时曲线及统计结果。',limit:'实验性图示不构成项目结论。'},
 {id:'review',name:'BE 报告审核',short:'报告与支持资料核对',kind:'Skill',status:'member',stage:'报告交付',color:'#007e78',
  summary:'核对报告正文、表格与支持资料，把需要复核的地方整理成带位置和依据的意见。',keywords:'CSR BE 审核 核查 报告 review 预览 审阅',
  edition:'v3.3.58 预览版',steps:[['定位引用','示例正文第 3.2 节写着“计划采样时间见表 3”。先保留原文和引用位置。'],['比对表题','查到的附表标题是“表 4　计划采样时间”。核对引用与表号是否相符。'],['整理意见','把两处位置和差异写在一起。具体修订哪一处，由审核人员核实来源后决定。']],
  input:'报告与获准使用的支持资料。',output:'包含位置、依据和建议的审核意见。',limit:'需专业人员复核，不替代签署或放行。'},
 {id:'learning',name:'临研知视',short:'团队课程与培训考核',kind:'培训平台',status:'member',stage:'团队培训',color:'#997012',
  url:'https://cv.jclaw.top/',action:'进入学习平台',summary:'查看团队分配的课程，继续学习、参加考核，回看个人培训记录。',keywords:'课程 培训 学习 教育 考核 考试',
  steps:[['接收培训任务','从个人任务中识别课程主题、学习要求和安排。'],['学习与核对','通过一组虚构的证据链示例，了解记录、实施与核查的关系。'],['回看学习记录','真实考核和记录始终留在培训平台。浏览本页不会改变学习进度。']],
  input:'已分配的课程和学习账号。',output:'课程进度与考核记录。',limit:'这里的教学展示不计入培训成绩。'},
 {id:'matrix',name:'matrix',short:'药品信息检索',kind:'研究工具',status:'planned',stage:'研究准备',color:'#245899',
  summary:'从药品名称出发，规划把监管信息、公开资料和文献线索放在一起，方便回到原始来源核对。',keywords:'情报 药品 信息 检索 PharmaIntel 文献',
  steps:[['明确检索对象','用通用名、剂型与地区界定范围，减少不同品种之间的混淆。'],['按来源整理','分别查看监管文件、公开文献和说明书的来源类型。'],['追溯原文','保留题名、来源和版本，方便核对。这里没有接入实时检索。']],
  input:'通用名、剂型与目标地区。',output:'按来源归类的检索线索。',limit:'仅展示产品规划，未接入实时查询。'},
 {id:'ezctd',name:'EZCTD',short:'申报资料',kind:'资料工具',status:'planned',stage:'申报准备',color:'#214e7c',
  summary:'面向临床申报资料，规划在一个工作区内阅读 PDF、定位问题并复核处理后的副本。',keywords:'eCTD CTD 申报 PDF 目录 模块 阅读 定位',
  steps:[['整理文件','按临床资料所属位置建立阅读顺序，保留原文件。'],['定位问题','从检查条目返回对应文件和页码，核对具体上下文。'],['复验副本','将处理前后的内容与页面分别核对，留下复验记录。']],
  input:'获准使用的临床 PDF 文件。',output:'问题位置与复核记录。',limit:'不承诺完整电子申报或监管校验。'},
 {id:'linxu',name:'临序',short:'项目管理',kind:'管理平台',status:'planned',stage:'项目协作',color:'#265ac2',
  summary:'围绕临床试验项目，把进度计划、责任分工和待验收事项串起来，掌握下一步要做什么。',keywords:'项目 管理 计划 进度 待办 交接',
  steps:[['总览工作','从项目视角查看当前需要处理的事项。'],['明确节点','用计划、责任人与截止时间确定优先级，识别待确认的工作。'],['交接与验收','关联交付内容和确认记录，支持后续回看。']],
  input:'项目计划、节点与任务。',output:'工作进度和交接记录。',limit:'仅展示模拟流程，不连接实际项目站。'},
 {id:'writing',name:'申报资料撰写 Skill',short:'临床分册起草与复核',kind:'Skill',status:'planned',stage:'申报准备',color:'#8c4b2b',
  summary:'依据核准的来源和既有定稿，起草临床申报分册，协助核对数据、引用与版式。',keywords:'申报 CTD 分册 起草 撰写 医学写作 2.5 2.7',
  steps:[['确定分册范围','先识别当前分册和参照底稿，避免沿用其他项目的结论。'],['对照来源起草','将正文段落、数据与来源对应，保留未决项。'],['交给专业人员复核','逐项核对引用与版式，记录仍需确认的内容。']],
  input:'获准的原始资料与分册模板。',output:'可供复核的分册草稿。',limit:'仅展示拟定能力，不形成正式申报文件。'}
];

export const products = Object.freeze(Object.fromEntries(records.map(row=>[row.id,Object.freeze(row)])));
export const order = records.map(({id})=>id);
export const mediaFields = Object.freeze({image:'',alt:'',video:'',poster:'',captions:'',duration:0});
