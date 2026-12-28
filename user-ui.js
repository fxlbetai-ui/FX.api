(() => {
  const api = async (url, options={}) => {
    const r = await fetch(url, {credentials:'same-origin', ...options, headers:{'Content-Type':'application/json', ...(options.headers||{})}});
    const d = await r.json().catch(()=>({}));
    if(!r.ok || d.ok===false) throw new Error(d.message || `HTTP ${r.status}`);
    return d;
  };
  window.RX_USER_SESSION = api('/api/user/register',{method:'POST',body:'{}'}).then(d=>{
    window.RX_UID=d.uid;
    const tag=document.createElement('div');tag.id='rx-user-chip';tag.textContent=`Browser UID: ${d.uid}`;
    Object.assign(tag.style,{position:'fixed',zIndex:'2147483646',right:'8px',bottom:'8px',background:'#172033',color:'#fff',padding:'7px 11px',borderRadius:'9px',font:'12px system-ui',boxShadow:'0 2px 12px #0004'});
    document.body.appendChild(tag);
    const wallet=document.createElement('div');wallet.id='rx-wallet-chip';wallet.textContent='Account balance: loading…';
    Object.assign(wallet.style,{position:'fixed',zIndex:'2147483646',right:'8px',bottom:'42px',background:'#f8fafc',color:'#172033',padding:'7px 11px',border:'1px solid #cbd5e1',borderRadius:'9px',font:'12px system-ui',boxShadow:'0 2px 12px #0002'});
    document.body.appendChild(wallet);
    return d.uid;
  }).catch(e=>{console.error('Browser session:',e);throw e;});
  async function poll(){
    try{
      await window.RX_USER_SESSION;
      const [d,wallet]=await Promise.all([api('/api/user/messages'),api('/api/user/balance')]);
      const walletChip=document.getElementById('rx-wallet-chip');if(walletChip)walletChip.textContent=`Account balance: ৳${Number(wallet.balance||0).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
      const unseen=(d.messages||[]).filter(x=>!x.read);
      if(!unseen.length)return;
      let panel=document.getElementById('rx-message-panel');
      if(!panel){panel=document.createElement('section');panel.id='rx-message-panel';Object.assign(panel.style,{position:'fixed',zIndex:'2147483647',left:'10px',right:'10px',bottom:'48px',maxHeight:'40vh',overflow:'auto',background:'#fff',color:'#172033',border:'1px solid #cbd5e1',borderRadius:'12px',padding:'12px',boxShadow:'0 4px 24px #0003',font:'14px system-ui'});document.body.appendChild(panel);}
      panel.innerHTML='<b>Admin message</b><button id="rx-close" style="float:right">×</button><div id="rx-msg-list"></div>';
      panel.querySelector('#rx-close').onclick=()=>panel.remove();
      const list=panel.querySelector('#rx-msg-list');
      for(const m of unseen){const p=document.createElement('p');p.textContent=m.message;list.appendChild(p);api(`/api/user/messages/${encodeURIComponent(m.id)}/read`,{method:'POST',body:'{}'}).catch(()=>{});}
    }catch(e){/* no session/network yet */}
  }
  window.addEventListener('load',()=>{poll();setInterval(poll,15000);});
})();
