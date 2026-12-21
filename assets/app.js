(function(){
  var CFG=window.CES_CFG||{}, EX=document.body.getAttribute('data-exhibit');
  if(!EX) return;
  var LS=window.localStorage, KEY='ces27_';
  function get(k){try{return LS.getItem(KEY+k)}catch(e){return null}}
  function set(k,v){try{LS.setItem(KEY+k,v)}catch(e){}}
  function did(){var d=get('did');if(!d){d=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));set('did',d)}return d}
  function queue(){try{return JSON.parse(get('q')||'[]')}catch(e){return[]}}
  function post(ev){
    if(!CFG.endpoint){console.log('[demo] would send',ev);return Promise.resolve()}
    return fetch(CFG.endpoint,{method:'POST',mode:'no-cors',body:new URLSearchParams(ev)});
  }
  function send(type,extra){
    var ev={exhibit:EX,type:type,did:did(),ts:new Date().toISOString(),tags:'',message:''};
    for(var k in (extra||{})) ev[k]=extra[k];
    var q=queue();q.push(ev);set('q',JSON.stringify(q));flush();
  }
  var busy=false;
  function flush(){
    if(busy) return; var q=queue(); if(!q.length) return; busy=true;
    var ev=q[0];
    post(ev).then(function(){var r=queue();r.shift();set('q',JSON.stringify(r));busy=false;if(r.length)flush()})
            .catch(function(){busy=false;setTimeout(flush,8000)});
  }
  window.addEventListener('online',flush);
  // unique view per device
  if(!get('v_'+EX)){set('v_'+EX,'1');send('view')} else flush();

  var $=function(s){return document.querySelector(s)};
  var toastT;function toast(t){var el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('show')},2200)}
  var likeBtn=$('#like'), likeTxt=$('#likeTxt');
  function paintLike(){var on=!!get('l_'+EX);likeBtn.classList.toggle('on',on);likeTxt.textContent=on?'Liked':'Like';likeBtn.setAttribute('aria-pressed',on)}
  paintLike();
  likeBtn.addEventListener('click',function(){
    if(get('l_'+EX)){ // tap again to un-like; the dashboard counts each phone's latest choice
      try{localStorage.removeItem(KEY+'l_'+EX)}catch(e){}
      paintLike(); send('unlike'); toast('Like removed'); return;
    }
    set('l_'+EX,'1');paintLike();likeBtn.classList.remove('pop');void likeBtn.offsetWidth;likeBtn.classList.add('pop');
    send('like');toast('Thanks for the like!');
  });
  var sheet=$('#sheet'), panel=sheet.querySelector('.panel'), ta=$('#msg'), cnt=$('#cnt'), sendBtn=$('#send');
  var views={form:$('#form'),thanks:$('#thanks'),lead:$('#lead'),leadok:$('#leadok')}, opener=null;
  function show(v,focusSel){for(var k in views) views[k].style.display=(k===v?'':'none');
    var f=focusSel?$(focusSel):null; setTimeout(function(){(f||panel).focus()},30)}
  function chipEls(){return Array.prototype.slice.call(document.querySelectorAll('.chip'))}
  function chips(){return chipEls().filter(function(c){return c.classList.contains('on')}).map(function(c){return c.getAttribute('data-v')})}
  function check(){cnt.textContent=ta.value.length+' / 500';sendBtn.disabled=!(ta.value.trim()||chips().length)}
  chipEls().forEach(function(c){c.addEventListener('click',function(){var on=c.classList.toggle('on');c.setAttribute('aria-pressed',on);check()})});
  ta.addEventListener('input',check);
  function open(v,focusSel){opener=document.activeElement;sheet.classList.add('open');document.body.style.overflow='hidden';show(v,focusSel)}
  function close(){sheet.classList.remove('open');document.body.style.overflow='';if(opener&&opener.focus)opener.focus()}
  $('#fb').addEventListener('click',function(){open('form','.chip');check()});
  $('#talk').addEventListener('click',function(){open('lead','#ln')});
  ['#cancel','#done','#leaddone','#lcancel'].forEach(function(id){$(id).addEventListener('click',close)});
  $('#tolead').addEventListener('click',function(){show('lead','#ln')});
  // Share: native share sheet where available, else copy the clean page URL
  var shareBtn=$('#share');
  if(shareBtn) shareBtn.addEventListener('click',function(){
    var url=location.origin+location.pathname, title=document.title;
    function copied(){toast('Link copied')}
    function fallback(){
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(copied,legacy)} else legacy();
    }
    function legacy(){var t=document.createElement('textarea');t.value=url;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();
      var ok=false;try{ok=document.execCommand('copy')}catch(e){} document.body.removeChild(t); ok?copied():toast(url)}
    if(navigator.share){navigator.share({title:title,url:url}).catch(function(e){if(!e||e.name!=='AbortError')fallback()})} else fallback();
  });
  sheet.addEventListener('click',function(e){if(e.target===sheet)close()});
  document.addEventListener('keydown',function(e){
    if(!sheet.classList.contains('open')) return;
    if(e.key==='Escape'){e.preventDefault();close();return}
    if(e.key==='Tab'){ // keep focus inside the dialog
      var f=Array.prototype.filter.call(panel.querySelectorAll('button,textarea,input,[tabindex]'),function(el){return !el.disabled&&el.offsetParent!==null&&el.tabIndex>=0});
      if(!f.length) return; var first=f[0], last=f[f.length-1];
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel)){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  });
  sendBtn.addEventListener('click',function(){
    send('feedback',{tags:chips().join(', '),message:ta.value.trim().slice(0,500)});
    ta.value='';chipEls().forEach(function(c){c.classList.remove('on');c.setAttribute('aria-pressed','false')});
    show('thanks','#thx');
  });
  $('#lead').addEventListener('submit',function(e){
    e.preventDefault();
    var n=$('#ln').value.trim(), c=$('#lc').value.trim(), m=$('#le').value.trim(), err=$('#lerr');
    if(!n||!c){err.textContent='Please enter your name and company.';return}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m)){err.textContent='Please enter a valid work email.';$('#le').focus();return}
    err.textContent='';
    // A lead is not tied to the anonymous device id, so it can't be linked to likes or feedback.
    var ev={exhibit:EX,type:'lead',did:'lead-'+Math.random().toString(36).slice(2),ts:new Date().toISOString(),name:n,company:c,email:m};
    var q=queue();q.push(ev);set('q',JSON.stringify(q));flush();
    $('#lead').reset(); show('leadok','#leadokt');
  });
})();
(function(){
  var b=document.body, prev=b.getAttribute('data-prev'), next=b.getAttribute('data-next'); if(!prev||!next) return;
  var wrap=document.querySelector('.wrap');
  function inUI(t,sel){return !!(t&&t.closest&&t.closest(sel))}
  function go(url,dir){ if(document.querySelector('.sheet.open')) return; wrap.classList.add(dir>0?'out-l':'out-r'); setTimeout(function(){location.href=url},180); }
  var sx=0, sy=0, st=0, tracking=false;
  document.addEventListener('touchstart',function(e){ if(e.touches.length!==1||inUI(e.target,'.sheet,textarea,input')){tracking=false;return}
    tracking=true; sx=e.touches[0].clientX; sy=e.touches[0].clientY; st=Date.now(); },{passive:true});
  document.addEventListener('touchend',function(e){ if(!tracking) return; tracking=false;
    var t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    // horizontal swipe only: long enough, clearly more sideways than vertical, reasonably quick
    if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*2 && Date.now()-st<700){ go(dx<0?next:prev, dx<0?1:-1); }
  },{passive:true});
  document.addEventListener('keydown',function(e){ if(inUI(e.target,'textarea,input')) return;
    if(e.key==='ArrowRight') go(next,1); if(e.key==='ArrowLeft') go(prev,-1); });
  window.addEventListener('pageshow',function(){ wrap.classList.remove('out-l','out-r'); });
  try{ if(!localStorage.getItem('ces27_hint')){ localStorage.setItem('ces27_hint','1');
    var h=document.createElement('div'); h.className='hint'; h.textContent='Swipe ← → for more exhibits';
    var hero=document.querySelector('.hero'); hero.appendChild(h); setTimeout(function(){h.classList.add('show')},600); setTimeout(function(){h.classList.remove('show')},3600); } }catch(e){}
})();

(function(){
  // Exhibit list sheet (opened from the "10 / 15" badge)
  var exs=document.getElementById('exs'), btn=document.getElementById('exbtn');
  if(exs&&btn){
    var panel=exs.querySelector('.panel');
    function openL(){exs.classList.add('open');document.body.style.overflow='hidden';
      var cur=exs.querySelector('.cur'); setTimeout(function(){panel.focus(); if(cur&&cur.scrollIntoView) cur.scrollIntoView({block:'center'})},30)}
    function closeL(){exs.classList.remove('open');document.body.style.overflow='';btn.focus()}
    btn.addEventListener('click',openL);
    document.getElementById('exclose').addEventListener('click',closeL);
    exs.addEventListener('click',function(e){if(e.target===exs)closeL()});
    document.addEventListener('keydown',function(e){if(exs.classList.contains('open')&&e.key==='Escape'){e.preventDefault();closeL()}});
  }
  // Home: filter exhibits by maturity
  var fs=document.querySelectorAll('.filters .chip'); if(!fs.length) return;
  Array.prototype.forEach.call(fs,function(f){f.addEventListener('click',function(){
    var k=f.getAttribute('data-f');
    Array.prototype.forEach.call(fs,function(o){var on=o===f;o.classList.toggle('on',on);o.setAttribute('aria-pressed',on)});
    Array.prototype.forEach.call(document.querySelectorAll('.home .item[data-m]'),function(it){it.style.display=(k==='all'||it.getAttribute('data-m')===k)?'':'none'});
    Array.prototype.forEach.call(document.querySelectorAll('.home .more'),function(g){var vis=Array.prototype.some.call(g.querySelectorAll('.item[data-m]'),function(it){return it.style.display!=='none'});g.style.display=vis?'':'none'});
  })});
})();
