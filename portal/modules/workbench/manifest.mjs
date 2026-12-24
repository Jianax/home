export const access=Object.freeze({scope:'workbench:use',label:'BE Workbench · 门户授权'});
export default {
  navigation:{lines:['查看药时曲线','开展药代与 BE 分析'],hue:192},
  id:'workbench',name:'BE Workbench',short:'药代与生物等效性分析',kind:'研究工具',status:'member',stage:'数据分析',color:'#b9531c',
  prompt:'例如，比较两种制剂的个体浓度曲线。',applicationIdeas:['整理药代数据','分析生物等效性','估算例数'],
  url:'https://be-workbench.jclaw.top/',action:'进入工作台',
  summary:'整理药代数据，查看个体和平均浓度曲线，开展生物等效性分析与例数估算。',keywords:'PK BE 曲线 统计 工作台 数据 样本量',
  steps:[['整理浓度记录','先确认时间和样本归属。图中仅用虚构点位演示，无真实项目资料。'],['对照两条曲线','以相同时间轴对照试验制剂和参比制剂，观察上升、达峰和消除阶段。'],['复核输出','回看输入、分析集和模型设置。曲线用来检查数据，不能单独判定生物等效。']],
  input:'已获准使用的数据与分析设置。',output:'参数表、药时曲线及统计结果。',limit:'实验性图示不构成项目结论。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null});
