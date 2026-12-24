export default {
  navigation:{lines:['估算样本量与试验物资','查询医学术语'],hue:176},
  id:'clinical', name:'临床工具集', short:'日常计算与术语查询', kind:'研究工具', status:'open', stage:'现场执行', color:'#b74c36',
  url:'https://cth.jclaw.top/home',action:'打开工具集',caption:'临床工具集介绍',
  summary:'估算样本量、核算试验物资和合同费用，查阅 CTCAE 与 MedDRA 术语。', keywords:'合同 例数 样本量 查询 CTCAE MedDRA 采血管 物资 费用 高脂餐 餐谱',
  steps:[['确定计算条件','在模拟项目中，32 人参加两个周期。每个采血点每人每周期使用一支采血管。'],['调整采血点数','拖动右侧滑块，比较每周期 20 个采血点与 21 个采血点的物资用量。'],['回到实际方案','示例只演示乘法关系。真实用量还要考虑方案、备用比例和中心实际要求。']],
  input:'根据选用的工具准备参数或术语。',output:'核算结果、术语条目或查询索引。',limit:'分级和医学编码由专业人员判断。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null});
