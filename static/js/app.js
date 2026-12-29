/* LUDO ROYALE - playable client engine (classic 4-colour rules) */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const tg = window.Telegram?.WebApp; tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#25104a'); tg?.setBackgroundColor?.('#180b3d');
  const home = $('#homeScreen'), gameScreen = $('#gameScreen'), boardHost = $('#board3d');
  const statusEl = $('#status'), rollBtn = $('#rollButton'), turnEl = $('#turnIndicator');
  const playersBar = $('.players-bar'), playersFooter = $('.game-footer');
  const colors = ['red','blue','yellow','green'];
  const labels = {red:'قرمز',blue:'آبی',yellow:'زرد',green:'سبز'};
  const hex = {red:'#ef334f',blue:'#168bff',yellow:'#ffd52e',green:'#00c98b'};
  const startAt = {red:0,blue:13,yellow:26,green:39};
  const safe = new Set([0,8,13,21,26,34,39,47]);
  const track = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
  const lanes = {red:[[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],blue:[[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],yellow:[[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],green:[[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]};
  let state=null, mode='bot', canvas=null, ctx=null, hitTargets=[], lastRoll=null, busy=false, modal=null;
  function newState(m='bot') { mode=m; const order=m==='bot'?['red','blue']:colors.slice(); return {players:order,turn:0,tokens:Object.fromEntries(colors.map(c=>[c,[-1,-1,-1,-1]])),dice:null,legal:[],winner:null,extra:false,started:true}; }
  function say(t){ if(statusEl) statusEl.textContent=t; }
  function player(){return state.players[state.turn];}
  function globalPos(c,p){return p<0||p>51?null:(startAt[c]+p)%52;}
  function legal(c,d){return state.tokens[c].map((p,i)=> (p===-1?d===6:p+d<=57)?i:-1).filter(i=>i>=0);}
  function nextTurn(extra=false){ if(state.winner)return; if(!extra) state.turn=(state.turn+1)%state.players.length; state.dice=null; state.legal=[]; rollBtn.disabled=false; updateLabels(); draw(); if(mode==='bot'&&player()==='blue') setTimeout(botTurn,650); }
  function renderPlayers(){
    if(!state)return;
    const icons={red:'🔴',blue:'🔵',yellow:'🟡',green:'🟢'};
    if(playersBar){
      playersBar.innerHTML='';
      state.players.forEach((c,index)=>{
        const card=document.createElement('div');
        card.className=`player-card ${c}-player${c===player()?' active':''}`;
        const avatar=document.createElement('div');avatar.className='player-avatar';avatar.textContent=icons[c];
        const name=document.createElement('strong');name.textContent=`بازیکن ${labels[c]}`;
        const number=document.createElement('small');number.textContent=mode==='bot'&&c==='blue'?'هوش مصنوعی':`بازیکن ${index+1}`;
        card.append(avatar,name,number);playersBar.appendChild(card);
      });
    }
    if(playersFooter){
      playersFooter.innerHTML='';
      state.players.forEach(c=>{const item=document.createElement('div');item.textContent=`${icons[c]} بازیکن ${labels[c]}`;item.classList.toggle('active',c===player());playersFooter.appendChild(item);});
    }
  }
  function updateLabels(){ const c=player(); turnEl.textContent=`نوبت بازیکن ${labels[c]}`; rollBtn.textContent=state.dice?`🎲 تاس: ${state.dice} — مهره را انتخاب کن`:'🎲 انداختن تاس'; renderPlayers(); }
  function enterGame(m){ state=newState(m); home.hidden=true; gameScreen.hidden=false; $('#gameModeTitle').textContent=m==='bot'?'بازی با هوش مصنوعی':m==='local'?'بازی محلی چهار نفره':'بازی لدو'; rollBtn.disabled=false; say('برای شروع، تاس را بینداز. برای خروج از خانه عدد ۶ لازم است.'); setupCanvas(); updateLabels(); draw(); }
  function backHome(){ gameScreen.hidden=true; home.hidden=false; closeModal(); }
  function setupCanvas(){ boardHost.innerHTML=''; canvas=document.createElement('canvas'); canvas.setAttribute('aria-label','تخته تعاملی لودو'); boardHost.appendChild(canvas); ctx=canvas.getContext('2d'); resizeCanvas(); }
  function resizeCanvas(){ if(!canvas)return; const r=boardHost.getBoundingClientRect(), d=Math.min(devicePixelRatio||1,2); canvas.width=Math.floor(r.width*d); canvas.height=Math.floor(r.width*d); canvas.style.width='100%';canvas.style.height='100%';ctx.setTransform(d,0,0,d,0,0);canvasClick();draw(); }
  function draw(){ if(!ctx||!canvas||!state)return; const size=canvas.clientWidth||boardHost.clientWidth, cell=size/15; ctx.clearRect(0,0,size,size); ctx.fillStyle='#f5eddf';ctx.fillRect(0,0,size,size);
    // Four raised home quadrants
    const homes=[['red',0,0],['blue',0,9],['yellow',9,9],['green',9,0]];
    homes.forEach(([c,r,col])=>{ctx.fillStyle=hex[c];ctx.fillRect(col*cell,r*cell,6*cell,6*cell);ctx.fillStyle='#fff9ef';roundRect(ctx,(col+.65)*cell,(r+.65)*cell,4.7*cell,4.7*cell,cell*.28,true);for(let i=0;i<4;i++){let x=(col+(i%2?4:2))*cell,y=(r+(i>1?4:2))*cell;ctx.beginPath();ctx.arc(x,y,cell*.38,0,Math.PI*2);ctx.fillStyle=hex[c];ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();}});
    // Main track and safe spaces
    track.forEach(([r,c],i)=>{const x=c*cell,y=r*cell;ctx.fillStyle=safe.has(i)?'#fce7a1':'#fff';ctx.fillRect(x+1,y+1,cell-2,cell-2);ctx.strokeStyle='#c9bda9';ctx.lineWidth=1;ctx.strokeRect(x+1,y+1,cell-2,cell-2);});
    Object.entries(lanes).forEach(([c,arr])=>arr.forEach(([r,col])=>{ctx.fillStyle=hex[c];ctx.globalAlpha=.78;ctx.fillRect(col*cell+1,r*cell+1,cell-2,cell-2);ctx.globalAlpha=1;}));
    // Center finish
    ctx.fillStyle='#fff';ctx.fillRect(6*cell,6*cell,3*cell,3*cell);[['red',0,0],['blue',0,1],['yellow',1,1],['green',1,0]].forEach(([c,x,y])=>{ctx.fillStyle=hex[c];ctx.beginPath();ctx.moveTo((6+x*1.5)*cell,(6+y*1.5)*cell);ctx.lineTo((7.5)*cell,(6+y*1.5)*cell);ctx.lineTo((6+x*1.5)*cell,(7.5)*cell);ctx.closePath();ctx.fill();});
    hitTargets=[];
    colors.forEach(c=>state.tokens[c].forEach((p,i)=>{let r,col;if(p===-1){const h=homes.find(v=>v[0]===c);const offsets=[[2,2],[4,2],[2,4],[4,4]];r=h[1]+offsets[i][1];col=h[2]+offsets[i][0];}else if(p>=52){[r,col]=lanes[c][p-52];}else{[r,col]=track[globalPos(c,p)];}
      const x=(col+.5)*cell,y=(r+.5)*cell;const same=hitTargets.filter(t=>Math.abs(t.x-x)<2&&Math.abs(t.y-y)<2).length;const yy=y+same*cell*.16;ctx.beginPath();ctx.ellipse(x,yy+cell*.12,cell*.31,cell*.18,0,0,Math.PI*2);ctx.fillStyle='#0005';ctx.fill();ctx.beginPath();ctx.arc(x,yy,cell*.29,0,Math.PI*2);ctx.fillStyle=hex[c];ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=state.legal.includes(i)&&c===player()?'#fff36b':'#fff';ctx.stroke();ctx.beginPath();ctx.arc(x-cell*.08,yy-cell*.09,cell*.07,0,Math.PI*2);ctx.fillStyle='#ffffffaa';ctx.fill();hitTargets.push({x,y:yy,c,i});
    }));
  }
  function roundRect(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);if(fill)c.fill();}
  function roll(fromBot=false){ if(!state||busy||state.winner||state.dice!==null)return; if(mode==='bot'&&player()==='blue'&&!fromBot)return; const d=1+Math.floor(Math.random()*6);state.dice=d;state.legal=legal(player(),d);rollBtn.disabled=true;updateLabels();say(state.legal.length?`عدد تاس ${d} است؛ یکی از مهره‌های روشن را انتخاب کن.`:d===6?'عدد ۶ آمد، اما مهرهٔ قابل حرکت وجود ندارد.':'حرکت قانونی نداری؛ نوبت بعدی.');draw(); if(!state.legal.length)setTimeout(()=>nextTurn(d===6),850); }
  function moveToken(c,i){ if(!state||busy||state.dice===null||c!==player()||!state.legal.includes(i))return; const d=state.dice, old=state.tokens[c][i];state.tokens[c][i]=old===-1?0:old+d; const pos=globalPos(c,state.tokens[c][i]);let captured=0;if(pos!==null&&!safe.has(pos)){state.players.filter(o=>o!==c).forEach(o=>state.tokens[o].forEach((p,j)=>{if(globalPos(o,p)===pos){state.tokens[o][j]=-1;captured++;}}));}
    if(state.tokens[c].every(p=>p===57)){state.winner=c;say(`🏆 بازیکن ${labels[c]} برنده شد!`);rollBtn.disabled=true;showModal('پیروزی! 👑',`تبریک! بازیکن ${labels[c]} تمام مهره‌ها را به خانه رساند.`,[{text:'بازی دوباره',fn:()=>enterGame(mode)},{text:'خانه',fn:backHome}]);draw();return;}
    const extra=d===6||captured>0||state.tokens[c][i]===57;say(captured?`آفرین! ${captured} مهرهٔ حریف را زدی.`:'حرکت انجام شد.');draw();setTimeout(()=>nextTurn(extra),500);
  }
  canvasClick();
  function canvasClick(){ if(!canvas||canvas.dataset.inputReady==='1')return; canvas.dataset.inputReady='1';
    const handle=e=>{e.preventDefault();const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const hit=[...hitTargets].reverse().find(t=>Math.hypot(t.x-x,t.y-y)<(canvas.clientWidth/15)*.48);if(hit)moveToken(hit.c,hit.i);};
    canvas.addEventListener('pointerup',handle,{passive:false});
  }
  function botTurn(){if(!state||state.winner||mode!=='bot'||player()!=='blue')return;roll(true);setTimeout(()=>{if(!state||state.dice===null||player()!=='blue')return;const score=i=>{const p=state.tokens.blue[i];return p<0?1000:(p>=52?500+p:p);};const options=state.legal.slice().sort((a,b)=>score(b)-score(a));if(options.length)moveToken('blue',options[0]);},1050);}
  function showModal(title,body,actions=[]){closeModal();modal=document.createElement('div');modal.className='lr-modal-backdrop';modal.innerHTML=`<section class="lr-modal" role="dialog" aria-modal="true"><button class="lr-close" aria-label="بستن">×</button><h3>${title}</h3><p>${body}</p><div class="lr-modal-actions"></div></section>`;document.body.appendChild(modal);$('.lr-close',modal).onclick=closeModal;const box=$('.lr-modal-actions',modal);actions.forEach(a=>{const b=document.createElement('button');b.textContent=a.text;b.className='lr-action';b.onclick=()=>{closeModal();a.fn?.();};box.appendChild(b);});}
  function closeModal(){modal?.remove();modal=null;}
  function settings(){showModal('تنظیمات بازی','در این نسخه، راهنمای قوانین و گزینه‌های پایه در دسترس است. تنظیم صدای بازی پس از اضافه‌شدن موسیقی فعال می‌شود.',[{text:'راهنمای بازی',fn:()=>showModal('راهنمای لودو','برای خارج‌کردن مهره از خانه عدد ۶ لازم است. سپس مهره را به اندازه عدد تاس حرکت بده. روی خانه امن مهره‌ات زده نمی‌شود و برای رسیدن به مقصد باید عدد دقیق بیاوری. هر چهار مهره را به مقصد برسان تا برنده شوی.',[{text:'متوجه شدم'}])},{text:'بستن'}]);}
  function chooseMode(m){ if(m==='private'||m==='friends'){showModal(m==='private'?'بازی خصوصی':'بازی با دوستان','برای بازی آنلاین واقعی، اتصال ربات، نشانی HTTPS و پایگاه دادهٔ پایدار باید تنظیم شده باشد. در این نسخه، بازی محلی و مقابل هوش مصنوعی قابل اجراست.',[{text:'بازی محلی',fn:()=>enterGame('local')},{text:'فعلاً نه'}]);return;} enterGame(m); }
  $$('.mode-card').forEach(b=>b.addEventListener('click',()=>chooseMode(b.dataset.mode)));
  $('.ludo-launch-button')?.addEventListener('click',()=>enterGame('local'));
  $$('.icon-button').forEach(b=>{if(b.getAttribute('aria-label')==='تنظیمات'||b.querySelector('img[src*="settings"]'))b.addEventListener('click',settings);});
  $('#backButton')?.addEventListener('click',backHome);rollBtn?.addEventListener('click',roll);
  const nav=$$('.bottom-nav button');nav.forEach((b,i)=>b.addEventListener('click',()=>{nav.forEach(x=>x.classList.remove('active'));b.classList.add('active');if(i===2){backHome();return;}showModal(i===0?'اجتماعی':'رویدادها',i===0?'بخش اجتماعی پس از اتصال حساب تلگرام و سرور آنلاین فعال می‌شود.':'رویدادها و مسابقات پس از راه‌اندازی سرویس آنلاین نمایش داده می‌شوند.',[{text:'باشه'}]);}));
  window.addEventListener('resize',resizeCanvas);window.addEventListener('orientationchange',()=>setTimeout(resizeCanvas,250));
  // Accessible keyboard dice roll
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
})();
