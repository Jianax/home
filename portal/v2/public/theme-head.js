// Synchronous, before the first stylesheet. An explicit light choice is the only opt-out.
(function () {
  var value='dark';
  try { if(localStorage.getItem('jclaw.theme')==='light')value='light'; } catch {}
  document.documentElement.dataset.theme=value;
  document.documentElement.style.colorScheme=value;
  document.querySelector('meta[name="theme-color"]').content=value==='dark'?'#07121b':'#f7fcfc';
})();
