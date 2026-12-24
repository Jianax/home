export const access=Object.freeze({scope:'learning:use',label:'临研知视 · 门户授权'});
export default {
  navigation:{lines:['学习团队课程、参加考核','回看个人培训记录'],hue:44},
  id:'learning',name:'临研知视',short:'团队课程与培训考核',kind:'培训平台',status:'member',stage:'团队培训',color:'#997012',
  prompt:'例如，参加团队分配的临床研究培训。',applicationIdeas:['学习课程','参加考核','回看培训记录'],
  url:'https://cv.jclaw.top/',action:'进入学习平台',summary:'查看团队分配的课程，继续学习、参加考核，回看个人培训记录。',keywords:'课程 培训 学习 教育 考核 考试',
  steps:[['接收培训任务','从个人任务中识别课程主题、学习要求和安排。'],['学习与核对','通过一组虚构的证据链示例，了解记录、实施与核查的关系。'],['回看学习记录','真实考核和记录始终留在培训平台。浏览本页不会改变学习进度。']],
  input:'已分配的课程和学习账号。',output:'课程进度与考核记录。',limit:'这里的教学展示不计入培训成绩。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null});
