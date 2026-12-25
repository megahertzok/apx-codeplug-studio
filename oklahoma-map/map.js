{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),mi=k=>k*.621371,ft=m=>m*3.28084,n0=x=>Math.round(x).toLocaleString('en-US');
const SIG={A:'Analog FM',P:'P25 digital',D:'DMR digital',N:'NXDN digital',X:'Not known'};
const WHO={M:'City police',C:'Sheriff, county',H:'State, OHP',F:'Fire',E:'EMS',T:'Tribal',U:'Campus',O:'Schools, hospitals, works'};
const map=L.map('map',{zoomControl:false,minZoom:6,maxZoom:16,preferCanvas:true,zoomSnap:.25,attributionControl:true}).fitBounds([[33.6,-103],[37,-94.4]]);
L.control.zoom({position:'topleft'}).addTo(map);map.attributionControl.setPrefix('');map.attributionControl.addAttribution('FCC ULS, USGS National Structures, U.S. Census');
let D,items=[],on={sig:new Set('APDNX'),who:new Set('MCHFETU')},lay={d:1,s:1,c:0},cty=-1,sel=null,base=null,sheet;
const css=v=>getComputedStyle(document.body).getPropertyValue(v).trim();let COL={};
const probe=document.createElement('i');probe.hidden=true;document.body.append(probe);
const colors=()=>{for(const k of ['A','P','D','N','X','ink','bg','land','line','mut']){probe.style.color=`var(--${k})`;COL[k]=getComputedStyle(probe).color}};
/* shapes: one per kind of agency, so color can mean signal type */
const shape=(g,k,x,y,r)=>{g.beginPath();
 if(k==='M'||k==='U'||k==='T'){g.rect(x-r*.85,y-r*.85,r*1.7,r*1.7)}
 else if(k==='C'){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.52:r*1.3;g.lineTo(x+q*Math.cos(a),y+q*Math.sin(a))}g.closePath()}
 else if(k==='H'){g.moveTo(x,y-r*1.4);g.lineTo(x+r*1.2,y);g.lineTo(x,y+r*1.4);g.lineTo(x-r*1.2,y);g.closePath()}
 else if(k==='F'){g.moveTo(x,y-r*1.15);g.lineTo(x+r*1.1,y+r*.85);g.lineTo(x-r*1.1,y+r*.85);g.closePath()}
 else if(k==='E'){const a=r*.42,b=r*1.1;for(const[p,q]of[[-a,-b],[a,-b],[a,-a],[b,-a],[b,a],[a,a],[a,b],[-a,b],[-a,a],[-b,a],[-b,-a],[-a,-a]])g.lineTo(x+p,y+q);g.closePath()}
 else g.arc(x,y,r,0,7)};
const Marks=L.Layer.extend({
 onAdd(m){this.c=L.DomUtil.create('canvas','leaflet-zoom-hide',m.getPane('overlayPane'));this.c.style.pointerEvents='none';m.on('moveend zoomend resize viewreset',this.draw,this);this.draw()},
 draw(){if(!D)return;const m=map,s=m.getSize(),pr=devicePixelRatio||1,pad=60,o=m.containerPointToLayerPoint([-pad,-pad]),c=this.c,w=s.x+2*pad,h=s.y+2*pad;L.DomUtil.setPosition(c,o);c.width=w*pr;c.height=h*pr;c.style.width=w+'px';c.style.height=h+'px';const g=c.getContext('2d');g.scale(pr,pr);
  const P=(a,b)=>{const p=m.latLngToContainerPoint([a,b]);return[p.x+pad,p.y+pad]},z=m.getZoom(),R=Math.max(3.1,Math.min(9,3.4+(z-7)*1.05));
  const kmpx=(la,km)=>km*1000/(40075016.7*Math.cos(la*Math.PI/180)/(256*2**z));
  /* plain ground: counties and towns */
  if(!base){g.lineWidth=1;g.fillStyle=COL.land;g.strokeStyle=COL.line;for(const[,rs]of D.C){g.beginPath();for(const r of rs)r.forEach((q,i)=>{const p=P(q[1],q[0]);i?g.lineTo(...p):g.moveTo(...p)});g.closePath();g.fill();g.stroke()}}
  else{g.lineWidth=1;g.strokeStyle=COL.mut;g.globalAlpha=.55;for(const[,rs]of D.C){g.beginPath();for(const r of rs)r.forEach((q,i)=>{const p=P(q[1],q[0]);i?g.lineTo(...p):g.moveTo(...p)});g.stroke()}g.globalAlpha=1}
  const vis=items.filter(show);
  /* coverage: flatten each color to one tone, so overlaps read as area and not as traffic */
  if(lay.c){const t=document.createElement('canvas');t.width=w;t.height=h;const q=t.getContext('2d');for(const k of 'APDN'){if(!on.sig.has(k))continue;q.clearRect(0,0,w,h);q.fillStyle=COL[k];for(const i of vis)if(i.s&&i.m.includes(k)&&i.r[8]){const p=P(i.la,i.lo);q.beginPath();q.arc(p[0],p[1],kmpx(i.la,i.r[8]),0,7);q.fill()}g.globalAlpha=.2;g.drawImage(t,0,0)}g.globalAlpha=1}
  if(sel)this.focus(g,P,kmpx);
  if(!base&&z>=6.5){g.fillStyle=COL.mut;g.font='600 12px Overpass,sans-serif';g.textAlign='center';if(z<9)for(const[n,,q]of D.C){if(z<7.4)continue;const p=P(q[0],q[1]);g.globalAlpha=.8;g.fillText(n,...p)}else{const used=[];for(const[n,a,b]of D.T){const p=P(a,b),x=p[0],y=p[1]+20;if(x<0||y<0||x>w||y>h||used.some(u=>Math.abs(u[0]-x)<74&&Math.abs(u[1]-y)<16))continue;used.push([x,y]);g.fillText(n,x,y)}}g.globalAlpha=1}
  this.hit=[];const near=sel?new Set(sel.rel):null;
  for(const pass of [0,1])for(const i of vis){if(i.s!==!pass)continue;const p=P(i.la,i.lo);if(p[0]<0||p[1]<0||p[0]>w||p[1]>h)continue;const f=i===sel?.i,dim=sel&&!f&&!near.has(i);this.hit.push([p[0]-pad,p[1]-pad,i]);this.mark(g,i,p,i.s?R*.72:R*(f?1.5:1),dim)}
  if(sel&&!vis.includes(sel.i)){const p=P(sel.i.la,sel.i.lo);this.mark(g,sel.i,p,R*1.4,false)}
 },
 mark(g,i,p,r,dim){const ms=i.m||'X',[x,y]=p;g.globalAlpha=dim?.28:1;
  if(i.s){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=COL.bg;g.fill();g.lineWidth=Math.max(1.5,r*.55);for(let k=0;k<ms.length;k++){g.beginPath();g.arc(x,y,r,-Math.PI/2+k*2*Math.PI/ms.length,-Math.PI/2+(k+1)*2*Math.PI/ms.length);g.strokeStyle=COL[ms[k]];g.stroke()}}
  else{shape(g,i.k,x,y,r);g.save();g.lineWidth=2.4;g.strokeStyle=COL.bg;g.stroke();if(i.h){g.fillStyle=COL.bg;g.fill()}g.clip();for(let k=0;k<ms.length;k++){g.fillStyle=COL[ms[k]];if(!i.h)g.fillRect(x-r*1.5+k*3*r/ms.length,y-r*1.5,3*r/ms.length+.5,3*r)}g.restore();if(i.h){shape(g,i.k,x,y,r*.85);g.lineWidth=1.6;g.strokeStyle=COL[ms[0]];g.stroke()}}
  g.globalAlpha=1},
 focus(g,P,kmpx){const seen=new Set(),big=[...sel.areas].sort((a,b)=>(b[0]==='c'?1e4:b[1])-(a[0]==='c'?1e4:a[1]));for(const a of big){const k=a[0]+a[1];if(seen.has(k)||a[0]==='s'||seen.size>2)continue;seen.add(k);g.strokeStyle=COL.ink;g.lineWidth=1.6;g.setLineDash([7,5]);g.beginPath();
   if(a[0]==='r'){const p=P(a[2],a[3]);g.arc(p[0],p[1],kmpx(a[2],a[1]),0,7)}else for(const r of D.C[a[1]][1])r.forEach((q,i)=>{const p=P(q[1],q[0]);i?g.lineTo(...p):g.moveTo(...p)});g.stroke();g.setLineDash([])}
  const hue=i=>COL[[...(i.m||'X')].find(k=>sel.i.m.includes(k))||(i.m||'X')[0]];for(const i of [sel.i,...sel.rel])if(i.s&&i.r[8]){const p=P(i.la,i.lo);g.beginPath();g.arc(p[0],p[1],kmpx(i.la,i.r[8]),0,7);g.fillStyle=hue(i);g.globalAlpha=sel.rel.length>8?.07:.15;g.fill();g.globalAlpha=1;g.strokeStyle=hue(i);g.lineWidth=1.5;g.stroke()}
  g.strokeStyle=COL.ink;g.globalAlpha=.5;g.lineWidth=1.2;for(const i of sel.rel){g.beginPath();g.moveTo(...P(sel.i.la,sel.i.lo));g.lineTo(...P(i.la,i.lo));g.stroke()}g.globalAlpha=1}
});
const show=i=>(i.s?lay.s:lay.d)&&on.who.has(i.f)&&[...(i.m||'X')].some(k=>on.sig.has(k))&&(cty<0||i.co===cty);
const marks=new Marks();
const badge=ms=>[...(ms||'X')].map(k=>`<span class="b b${k}">${SIG[k]}</span>`).join('');
const lic=l=>{const[c,u,e,m]=D.L[l],d=e?new Date(e+'T12:00'):null;return `<tr><td><a href="https://wireless2.fcc.gov/UlsApp/UlsSearch/license.jsp?licKey=${u}" target="_blank" rel="noopener">${esc(c)}</a></td><td>${[...m].map(k=>SIG[k].split(' ')[0]).join(', ')||'Data only'}</td><td>${d?d.toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}</td></tr>`};
const dist=(a,b)=>{const r=Math.PI/180,x=(b.lo-a.lo)*r*Math.cos((a.la+b.la)/2*r),y=(b.la-a.la)*r;return Math.hypot(x,y)*6371};
const areaText=as=>{const o=new Set;for(const a of as)o.add(a[0]==='s'?'Statewide':a[0]==='c'?D.C[a[1]][0]+' County':`${n0(mi(a[1]))} mi around base`);return [...o].join('; ')};
const siteBtn=(i,from)=>`<button type="button" data-i="${i.id}">${esc(i.r[3]||'Site')}${i.r[4]?', '+esc(i.r[4]):''}<small>${i.r[10].length} ${i.r[10].length>1?'channels':'channel'}, ${[...(i.m||'X')].map(k=>SIG[k].split(' ')[0]).join(' and ')}${i.r[8]?`, about ${n0(mi(i.r[8]))} mi range`:''}${from?`, ${n0(mi(dist(from,i)))} mi away`:''}</small></button>`;
function pick(i,fly){if(!i){sel=null;$('#info').hidden=true;marks.draw();return}
 let h='<button id="x" type="button" aria-label="Close">×</button>',rel=[],areas=[];
 if(i.s){const r=i.r,a=D.A[r[2]],ls=[...new Set(r[10].map(c=>c[4]))];areas=ls.flatMap(l=>D.L[l][4]);
  h+=`<h3>${esc(a[0])}</h3><p class="mut">${r[11]?esc(r[11])+'<br>':''}${esc([r[3],r[4],r[5]>=0?D.C[r[5]][0]+' County':''].filter(Boolean).join(', '))}</p>${badge(i.m)}<div class="nums"><div><b>${r[8]?n0(mi(r[8]))+' mi':'Unknown'}</b>estimated range to a car radio</div><div><b>${r[6]?n0(ft(r[6]))+' ft':'Not listed'}</b>antenna height</div><div><b>${n0(Math.max(...r[10].map(c=>c[2])))} W</b>highest radiated power</div></div>${areas.length?`<p><b>Licensed operating area:</b> ${esc(areaText(areas))}</p>`:''}
  <h4>Licensed channels</h4><table><tr><th>MHz</th><th>Use</th><th>Licensed for</th><th>Callsign</th></tr>${r[10].map(c=>`<tr><td>${c[0].toFixed(4).replace(/0$/,'')}</td><td>${['Base','Repeater','Trunked'][c[1]]}</td><td>${[...c[3]].map(k=>k==='X'?'Data':SIG[k].split(' ')[0]).join(', ')}</td><td><a href="https://wireless2.fcc.gov/UlsApp/UlsSearch/license.jsp?licKey=${D.L[c[4]][1]}" target="_blank" rel="noopener">${esc(D.L[c[4]][0])}</a></td></tr>`).join('')}</table>`;
  const ds=items.filter(d=>!d.s&&!d.r[8]&&d.r[7].includes(r[2])).slice(0,12);if(ds.length)h+=`<h4>Departments on these licenses</h4><div class="links">${ds.map(d=>`<button type="button" data-i="${d.id}">${esc(d.r[0])}</button>`).join('')}</div>`}
 else{const r=i.r;rel=items.filter(s=>s.s&&r[7].includes(s.r[2]));if(i.k==='H'||rel.length>14)rel=rel.sort((a,b)=>dist(i,a)-dist(i,b)).slice(0,14);const ls=[...new Set(r[7].flatMap(a=>D.A[a][2]))];const tk=D.priv&&i.k!=='H'&&r[13].length&&!r[12].some(q=>!D.R[q][9]&&/Dispatch/.test(D.R[q][8]))?r[13][0][0].split(' ')[0]:'';if(tk){const t=items.filter(s=>s.s&&s.r[11].startsWith(tk)).sort((a,b)=>dist(i,a)-dist(i,b)).slice(0,5);if(t.length)rel=t}if(i.k!=='H'&&!tk)areas=ls.flatMap(l=>D.L[l][4]);
  h+=`<h3>${esc(r[0])}</h3><p class="mut">${esc([r[2],r[3],D.C[r[6]][0]+' County'].filter(Boolean).join(', '))}</p>`;
  if(D.priv){const src=r[11];h+=badge(i.m);h+=`<p class="mut">${src===0?'On the air, from RadioReference.':src===1?'No channel of its own on RadioReference. These are the county channels.':'RadioReference has nothing for it. This is what the FCC license allows.'}</p>`;
   if(r[13].length)h+=r[13].map(s=>`<p><b>${esc(s[0])}</b>${s[1]?`: ${s[1]} talkgroup${s[1]>1?'s':''}${s[2]?`, ${s[2]===s[1]?'all':s[2]} encrypted`:', none encrypted'}`:''}</p>`).join('');
   if(r[12].length)h+=`<h4>Conventional channels</h4><table><tr><th>MHz</th><th>Use</th><th>Signal</th></tr>${r[12].map(q=>D.R[q]).sort((a,b)=>a[9]-b[9]).map(q=>`<tr${q[9]?' class="old"':''}><td>${esc(q[1])}<br><span class="mut">${esc(q[3])}</span></td><td>${esc(q[5]||q[4])}</td><td>${esc(q[7]==='FMN'||q[7]==='FM'?'Analog':q[7]==='DMRE'?'DMR, encrypted':q[7])}</td></tr>`).join('')}</table>`;
   if(r[14].length)h+=`<h4>Talkgroups</h4><table><tr><th>Name</th><th>Use</th><th></th></tr>${r[14].map(t=>`<tr><td>${esc(t[1])}</td><td>${esc(t[2])}</td><td>${/E/.test(t[3])?'Encrypted':/e/.test(t[3])?'Sometimes encrypted':''}</td></tr>`).join('')}</table>`}
  else h+=r[7].length?`${badge(i.m)}<p class="mut">${r[8]?'No FCC license in its own name. These are the county licenses, which often cover smaller departments.':'What its FCC licenses allow. That is not proof of what is on the air today.'}</p>`:'<p>No FCC license found under this name. It may use another agency’s system.</p>';
  if(rel.length)h+=`<h4>${tk?`Nearest ${esc(r[13][0][0])} sites`:i.k==='H'?'Nearest state sites':r[8]?'County repeaters and bases':'Repeaters and bases'}</h4><div class="links">${rel.map(s=>siteBtn(s,i)).join('')}</div>`;
  if(areas.length)h+=`<p style="margin-top:12px"><b>Licensed operating area:</b> ${esc(areaText(areas))}</p>`;
  if(ls.length&&i.k!=='H')h+=`<h4>FCC licenses</h4><table><tr><th>Callsign</th><th>Allows</th><th>Expires</th></tr>${ls.slice(0,20).map(lic).join('')}</table>`}
 sel={i,rel,areas};const b=$('#info');b.innerHTML=h;b.hidden=false;b.scrollTop=0;$('#x').onclick=()=>pick(null);b.querySelectorAll('[data-i]').forEach(e=>e.onclick=()=>pick(items[+e.dataset.i],1));document.body.classList.remove('open');$('#filt').textContent='Filters';
 if(fly){const pts=[i,...(i.k==='H'?[]:rel)].map(q=>[q.la,q.lo]);let km=Math.max(12,i.s?i.r[8]:0,...rel.map(q=>q.r[8]));if(i.k==='H')km=60;const bb=L.latLngBounds(pts);bb.extend([bb.getSouth()-km/111,bb.getWest()-km/91]);bb.extend([bb.getNorth()+km/111,bb.getEast()+km/91]);const wide=innerWidth>820;map.fitBounds(bb,{maxZoom:13,animate:false,paddingTopLeft:[20,20],paddingBottomRight:wide?[420,20]:[10,innerHeight*.5]})}
 marks.draw()}
const icon=k=>{const c=document.createElement('canvas');c.width=c.height=44;const g=c.getContext('2d');g.scale(2,2);shape(g,k,11,11,7);g.fillStyle=COL.ink;g.fill();return `<img src="${c.toDataURL()}" width="22" height="22" alt="">`};
function ui(){colors();const cnt={},tot={};for(const i of items){for(const k of (i.m||'X'))if(!i.s&&on.who.has(i.f)&&(cty<0||i.co===cty))cnt[k]=(cnt[k]||0)+1}
 $('#sig').innerHTML=Object.keys(SIG).map(k=>`<button type="button" data-k="${k}" aria-pressed="${on.sig.has(k)}"><i style="background:${COL[k]}"></i><span>${SIG[k]}</span><span>${n0(cnt[k]||0)}</span></button>`).join('')+'<p class="hint">Counts are departments. A split marker uses more than one.</p>';
 $('#who').innerHTML=Object.keys(WHO).map(k=>`<button type="button" data-k="${k}" aria-pressed="${on.who.has(k)}">${icon(k)}<span>${WHO[k]}</span></button>`).join('');
 const tog=(set,all,k)=>{if(set.size===all.length){set.clear();set.add(k)}else if(set.has(k)){set.delete(k);if(!set.size)all.forEach(x=>set.add(x))}else set.add(k)};
 $('#sig').querySelectorAll('button').forEach(b=>b.onclick=()=>{tog(on.sig,Object.keys(SIG),b.dataset.k);re('#sig',b)});
 $('#who').querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k,dflt=[...'MCHFETU'];if(on.who.size===7&&!on.who.has('O')&&k!=='O'){on.who=new Set([k])}else{on.who.has(k)?on.who.delete(k):on.who.add(k);if(!on.who.size)on.who=new Set(dflt)}re('#who',b)});
 count();marks.draw()}
const re=(p,b)=>{const k=b.dataset.k;ui();$(`${p} [data-k="${k}"]`)?.focus()};
const count=()=>{let a=0,b=0;for(const i of items)if(show(i))i.s?b++:a++;$('#count').textContent=`${n0(a)} departments and ${n0(b)} radio sites shown`};
function find(q){q=q.trim().toLowerCase();if(q.length<2)return[];const w=q.split(/\s+/),num=/^\d{2,3}\.\d+$/.test(q);const o=[];for(const i of items){let t;if(num){t=i.s?i.r[10].some(c=>c[0].toFixed(5).startsWith(q)):D.priv&&i.r[12].some(x=>D.R[x][1].startsWith(q))&&i.r[11]===0}else t=w.every(x=>i.t.includes(x));if(t)o.push([(i.s?2:0)+(i.t.startsWith(q)?-1:0),i])}return o.sort((a,b)=>a[0]-b[0]).slice(0,30).map(x=>x[1])}
const hits=l=>{const b=$('#hits');b.hidden=false;b.innerHTML=l.length?l.map(i=>`<li><button type="button" data-i="${i.id}">${esc(i.s?D.A[i.r[2]][0]:i.r[0])}<small>${esc(i.s?'Radio site, '+(i.r[3]||'')+(i.r[4]?', '+i.r[4]:''):[i.r[2],i.r[3]].filter(Boolean).join(', '))}</small></button></li>`).join(''):'<p>Nothing matches. Try a town, a callsign like KKG865, or a frequency like 155.370.</p>';b.querySelectorAll('button').forEach(e=>e.onclick=()=>{b.hidden=true;pick(items[+e.dataset.i],1)})};
$('#q').oninput=e=>{e.target.value.trim().length<2?$('#hits').hidden=true:hits(find(e.target.value))};$('#q').onkeydown=e=>{if(e.key==='Enter')$('#hits button')?.click();if(e.key==='Escape')$('#hits').hidden=true};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.find'))$('#hits').hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sel)pick(null)});
$('#filt').onclick=()=>{const o=document.body.classList.toggle('open');$('#filt').textContent=o?'Show the map':'Filters'};
const at=(p,r)=>{let b=null,m=r;for(const[x,y,i]of marks.hit||[]){const d=Math.hypot(x-p.x,y-p.y)+(i.s?1.5:0);if(d<m){m=d;b=i}}return b};
const tip=document.createElement('div');tip.id='tip';tip.hidden=true;$('main').append(tip);
map.on('click',e=>{const i=at(e.containerPoint,matchMedia('(pointer:coarse)').matches?22:12);pick(i,0)});
map.on('mousemove',e=>{const i=at(e.containerPoint,10);tip.hidden=!i;map.getContainer().style.cursor=i?'pointer':'';if(i){tip.textContent=i.s?`${D.A[i.r[2]][0]} radio site`:i.r[0];tip.style.left=Math.min(e.containerPoint.x+14,map.getSize().x-240)+'px';tip.style.top=e.containerPoint.y+14+'px'}});map.on('mouseout movestart',()=>tip.hidden=true);
/* Background tiles: USGS, public domain. Where the host blocks them the plain county map stays. */
const topo=L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:16,maxZoom:16,attribution:'Background: USGS National Map'});
const test=new Image();test.onload=()=>{base=topo.addTo(map);$('#baserow').hidden=false;marks.draw()};test.src='https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/7/50/29';
$('#base').onchange=e=>{if(e.target.value==='plain'){map.removeLayer(topo);base=null}else base=topo.addTo(map);marks.draw()};
fetch('data.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{D=d;const WM={M:'M',C:'C',S:'H',F:'F',E:'E',T:'T',U:'U',O:'O'};
 for(const c of D.C){let x=0,y=0,a=0;const r=c[1][0];for(let i=0;i<r.length-1;i++){const k=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];a+=k;x+=(r[i][0]+r[i+1][0])*k;y+=(r[i][1]+r[i+1][1])*k}c.push([y/(3*a),x/(3*a)])}
 for(const r of D.D)items.push({s:false,k:r[1],f:r[1],la:r[4],lo:r[5],co:r[6],h:D.priv?r[11]===1:!!r[8],m:D.priv&&r[10]?r[10]:r[9],r,t:[r[0],r[3],...r[7].flatMap(a=>r[8]?[]:D.A[a][2].map(l=>D.L[l][0]))].join(' ').toLowerCase()});
 for(const r of D.S)items.push({s:true,k:'',f:WM[D.A[r[2]][1]],la:r[0],lo:r[1],co:r[5],m:r[9],r,t:[D.A[r[2]][0],r[3],r[4],r[11],...new Set(r[10].map(c=>D.L[c[4]][0]))].join(' ').toLowerCase()});
 items.forEach((i,n)=>i.id=n);
 $('#lede').textContent=`${n0(D.D.length)} departments and ${n0(D.S.length)} licensed transmitter sites, colored by signal.`;
 $('#sigh').textContent=D.priv?'Signal on the air':'Signal the license allows';
 $('#lay').innerHTML=[['d','Department buildings'],['s','Repeaters and base stations'],['c','Estimated coverage of every site']].map(([k,t])=>`<label><input type="checkbox" id="l-${k}" ${lay[k]?'checked':''}>${t}</label>`).join('');
 for(const k in lay)$('#l-'+k).onchange=e=>{lay[k]=+e.target.checked;count();marks.draw()};
 $('#cty').insertAdjacentHTML('beforeend',D.C.map((c,i)=>`<option value="${i}">${esc(c[0])}</option>`).join(''));
 $('#cty').onchange=e=>{cty=+e.target.value;pick(null);if(cty>=0)map.fitBounds(D.C[cty][1][0].map(q=>[q[1],q[0]]),{animate:false,padding:[20,20]});else map.fitBounds([[33.6,-103],[37,-94.4]],{animate:false});ui()};
 $('#aboutx').innerHTML=`<ul><li><b>Solid shape:</b> ${D.priv?'the department has its own channels or talkgroups':'the department has its own FCC license'}. <b>Hollow shape:</b> it doesn’t, so the county’s are shown.</li><li><b>Ring:</b> a licensed repeater or base station.</li><li><b>Filled circle after you select something:</b> estimated range to a car radio, from licensed power, antenna height and frequency. It ignores hills and buildings, so treat it as a rough guide.</li><li><b>Dashed line:</b> the area the FCC license lets its radios operate in. It is a legal limit, not a measured one.</li></ul>
 <p>${D.priv?'“On the air” comes from RadioReference county pages and talkgroup lists pulled in December 2026. Where RadioReference has nothing, the color shows what the FCC license allows.':'Color shows what each FCC license allows. Many agencies license digital and still use analog, or the other way round. Agencies that moved to the statewide OKWIN network may still show old local licenses.'}</p>
 <p>Sources: <a href="https://www.fcc.gov/uls/transactions/daily-weekly" target="_blank" rel="noopener">FCC license database</a>, weekly file of December 20, 2026. Buildings from the <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank" rel="noopener">USGS National Map</a>. County lines from the U.S. Census Bureau. Highway Patrol troops are marked at their town only. Matching of departments to licenses is by name and can be wrong.</p>`;
 marks.addTo(map);ui();document.fonts?.ready.then(()=>marks.draw())}).catch(e=>$('#count').textContent='The map data didn’t load. Reload the page to try again.');
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>D&&ui());new MutationObserver(()=>D&&ui()).observe(document.documentElement,{attributeFilter:['data-theme']});
window.__m={map,items,pick,find,marks,get sel(){return sel}};
}
