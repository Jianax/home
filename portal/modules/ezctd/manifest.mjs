export default {
  navigation:{lines:['定位申报文件中的问题','复核修订后的副本'],hue:209,plan:['定位申报文件','在同一个工作区查阅申报 PDF、定位待处理的问题，并复核处理后的副本。','申报资料 PDF','目录、页码与问题位置','核对修订副本']},
  id:'ezctd',name:'EZCTD',short:'申报资料',kind:'资料工具',status:'planned',stage:'申报准备',color:'#214e7c',
  summary:'面向临床申报资料，规划在一个工作区内阅读 PDF、定位问题并复核处理后的副本。',keywords:'eCTD CTD 申报 PDF 目录 模块 阅读 定位',
  steps:[['整理文件','按临床资料所属位置建立阅读顺序，保留原文件。'],['定位问题','从检查条目返回对应文件和页码，核对具体上下文。'],['复验副本','将处理前后的内容与页面分别核对，留下复验记录。']],
  input:'获准使用的临床 PDF 文件。',output:'问题位置与复核记录。',limit:'不承诺完整电子申报或监管校验。'};
export const publication=Object.freeze({revision:1,video:null,poster:null,captions:null,image:null});
