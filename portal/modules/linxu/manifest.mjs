export default {
  navigation:{lines:['查看项目进度与分工','跟进交付和验收'],hue:221,plan:['跟进项目交付','把项目的计划、责任分工和待验收事项放在一起，方便团队查看进度和下一项任务。','项目计划','里程碑与责任分工','跟进交付与验收']},
  id:'linxu',name:'临序',short:'项目管理',kind:'管理平台',status:'planned',stage:'项目协作',color:'#265ac2',
  summary:'围绕临床试验项目，把进度计划、责任分工和待验收事项串起来，掌握下一步要做什么。',keywords:'项目 管理 计划 进度 待办 交接',
  steps:[['总览工作','从项目视角查看当前需要处理的事项。'],['明确节点','用计划、责任人与截止时间确定优先级，识别待确认的工作。'],['交接与验收','关联交付内容和确认记录，支持后续回看。']],
  input:'项目计划、节点与任务。',output:'工作进度和交接记录。',limit:'仅展示模拟流程，不连接实际项目站。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null,
  filmException:{mode:'preview',sourceEdition:'',label:'临序 · 模拟演示 · 待上线'}});
