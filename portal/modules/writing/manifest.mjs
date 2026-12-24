export default {
  navigation:{lines:['起草临床申报分册','核对数据、引用与版式'],hue:34,plan:['起草临床分册','依据核准来源和既有定稿整理临床分册草稿，由专业人员复核数据、引用和版式。','已核准的来源资料','临床分册草稿','逐项核对数据与引用']},
  id:'writing',name:'申报资料撰写 Skill',short:'临床分册起草与复核',kind:'Skill',status:'planned',stage:'申报准备',color:'#8c4b2b',
  summary:'依据核准的来源和既有定稿，起草临床申报分册，协助核对数据、引用与版式。',keywords:'申报 CTD 分册 起草 撰写 医学写作 2.5 2.7',
  steps:[['确定分册范围','先识别当前分册和参照底稿，避免沿用其他项目的结论。'],['对照来源起草','将正文段落、数据与来源对应，保留未决项。'],['交给专业人员复核','逐项核对引用与版式，记录仍需确认的内容。']],
  input:'获准的原始资料与分册模板。',output:'可供复核的分册草稿。',limit:'仅展示拟定能力，不形成正式申报文件。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null});
