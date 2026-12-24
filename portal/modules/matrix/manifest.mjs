export default {
  navigation:{lines:['检索药品与文献','追溯原始资料'],hue:205,plan:['检索药品信息','从药品名称出发，集中查看监管信息、公开资料和文献线索，保留可追溯的原始出处。','药品名称','监管资料与文献线索','回到原始来源核对']},
  id:'matrix',name:'matrix',short:'药品信息检索',kind:'研究工具',status:'planned',stage:'研究准备',color:'#245899',
  summary:'从药品名称出发，规划把监管信息、公开资料和文献线索放在一起，方便回到原始来源核对。',keywords:'情报 药品 信息 检索 PharmaIntel 文献',
  steps:[['明确检索对象','用通用名、剂型与地区界定范围，减少不同品种之间的混淆。'],['按来源整理','分别查看监管文件、公开文献和说明书的来源类型。'],['追溯原文','保留题名、来源和版本，方便核对。这里没有接入实时检索。']],
  input:'通用名、剂型与目标地区。',output:'按来源归类的检索线索。',limit:'仅展示产品规划，未接入实时查询。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null});
