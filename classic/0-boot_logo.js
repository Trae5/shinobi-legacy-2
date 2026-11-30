/* up64: boot logo helper. game.js removes #loading at once; this shows a non-blocking 300 ms fade-out copy,
   pauses the loading animations while the tab is hidden, marks a picture failure (fallback text logo) and
   stops the progress bar when game.js writes an error into #loading .tag. Never delays or blocks the game.
   up74: when boot_progress.js held the screen for its minimum time and faded it out (.slbOut), no copy is shown. */
(function(){
  try{
    var L=document.getElementById('loading');if(!L)return;
    var img=L.querySelector('.slbLogo img');
    if(img&&img.complete&&!img.naturalWidth)L.classList.add('noimg');
    if(img)img.addEventListener('error',function(){L.classList.add('noimg')});
    var tag=L.querySelector('.tag'),tag0=tag?tag.textContent:'';
    if(tag&&window.MutationObserver)new MutationObserver(function(){if(tag.textContent!==tag0)L.classList.add('err')}).observe(tag,{childList:true,characterData:true,subtree:true});
    function vis(){L.classList.toggle('hid',!!document.hidden)}
    document.addEventListener('visibilitychange',vis);vis();
    var par=L.parentNode,done=false;
    if(!par||!window.MutationObserver)return;
    var mo=new MutationObserver(function(){
      if(done||L.isConnected)return;done=true;mo.disconnect();document.removeEventListener('visibilitychange',vis);
      if(L.classList.contains('slbOut'))return; /* up74: boot_progress.js already held and faded the screen out itself */
      try{
        var c=L.cloneNode(true);c.id='slBootFade';c.classList.remove('hid');c.setAttribute('aria-hidden','true');
        var n=c.querySelector('noscript');if(n)n.remove();
        document.body.appendChild(c);
        requestAnimationFrame(function(){requestAnimationFrame(function(){c.classList.add('out')})});
        var gone=function(){if(c.parentNode)c.parentNode.removeChild(c)};
        c.addEventListener('transitionend',gone);setTimeout(gone,700);
      }catch(e){}
    });
    mo.observe(par,{childList:true});
  }catch(e){}
})();
