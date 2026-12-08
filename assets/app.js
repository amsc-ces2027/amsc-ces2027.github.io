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
    if(get('l_'+EX)){toast('You already liked this ♥');return}
    set('l_'+EX,'1');paintLike();likeBtn.classList.remove('pop');void likeBtn.offsetWidth;likeBtn.classList.add('pop');
    send('like');toast('Thanks for the like!');
  });
  var sheet=$('#sheet'), ta=$('#msg'), cnt=$('#cnt'), sendBtn=$('#send'), form=$('#form'), thanks=$('#thanks');
  function chips(){return Array.prototype.map.call(document.querySelectorAll('.chip.on'),function(c){return c.getAttribute('data-v')})}
  function check(){cnt.textContent=ta.value.length+' / 500';sendBtn.disabled=!(ta.value.trim()||chips().length)}
  document.querySelectorAll('.chip').forEach(function(c){c.addEventListener('click',function(){c.classList.toggle('on');check()})});
  ta.addEventListener('input',check);
  $('#fb').addEventListener('click',function(){form.style.display='';thanks.style.display='none';sheet.classList.add('open');check()});
  $('#cancel').addEventListener('click',function(){sheet.classList.remove('open')});
  $('#done').addEventListener('click',function(){sheet.classList.remove('open')});
  sheet.addEventListener('click',function(e){if(e.target===sheet)sheet.classList.remove('open')});
  sendBtn.addEventListener('click',function(){
    send('feedback',{tags:chips().join(', '),message:ta.value.trim().slice(0,500)});
    ta.value='';document.querySelectorAll('.chip.on').forEach(function(c){c.classList.remove('on')});
    form.style.display='none';thanks.style.display='';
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
