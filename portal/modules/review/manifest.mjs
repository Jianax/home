// Public description only. Availability of an attachment is always checked separately.
export const access=Object.freeze({scope:'review:workspace',label:'BE 报告审核 · 个人空间',kinds:['opinion','file'],capability:'我的审核意见'});
export default {
  navigation:{lines:['核对正文与附表','整理有依据的审核意见'],hue:167},
  id:'review',name:'BE 报告审核',short:'报告与支持资料核对',kind:'Skill',status:'member',stage:'报告交付',color:'#007e78',
  application:'站长按模块审核。获批后可在个人空间整理复核意见。Skill 下载和后续更新待接入。',
  prompt:'例如，提交报告前，我想核对正文和附表的引用。',
  applicationIdeas:['核对正文与附表','整理审核意见','复核支持资料'],
  summary:'核对报告正文、表格与支持资料，把需要复核的地方整理成带位置和依据的意见。',keywords:'CSR BE 审核 核查 报告 review 预览 审阅',
  edition:'v3.3.58 预览版',steps:[['定位引用','示例正文第 3.2 节写着“计划采样时间见表 3”。先保留原文和引用位置。'],['比对表题','查到的附表标题是“表 4　计划采样时间”。核对引用与表号是否相符。'],['整理意见','把两处位置和差异写在一起。具体修订哪一处，由审核人员核实来源后决定。']],
  input:'报告与获准使用的支持资料。',output:'包含位置、依据和建议的审核意见。',limit:'需专业人员复核，不替代签署或放行。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null,edition:'3.3.58',
  filmException:{mode:'historical',sourceEdition:'3.3.27',label:'v3.3.27 历史演示 · 当前为 v3.3.58 预览版'}});
