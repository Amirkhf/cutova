/** Accueil : carrousel, familles d'outils et Labo. */
import { C, DEMO, img, nm, S, tool, url } from './views.js';
import { calm, L } from './chrome.js';
import { api } from '../core/cloud/api.ts';
import { prefs, projectTarget } from '../core/prefs.ts';

/** « Vous utilisez Cutova pour » : familles d'outils dans l'ordre utile. Sans réponse, l'ordre ne change pas. */
const ORDER={study:[2,3,1,0,4],work:[1,2,3,0,4],business:[0,3,2,1,4],charity:[3,2,1,0,4],personal:[0,4,3,1,2]};

export function initHome(chrome) {
const $=i=>document.getElementById(i);
/* ---------- ordre choisi ---------- */
let order='';
const arrange=()=>{const u=prefs().usage;if(u===order)return;order=u;const o=ORDER[u]??[0,1,2,3,4],box=$('outils'),end=box.querySelector('.cat.all'),r=$('rail'),n=S.length,l=[...r.children],fam=i=>o.indexOf(C.findIndex(c=>c.g.some(g=>g.slice(1).some(t=>t[3]===S[i%n][0]))));
 o.forEach((k,p)=>{const f=$('f'+k);f.dataset.p=p;end.before(box.querySelector(`.cat[data-k="${k}"]`),f)});
 const at=l.map((a,i)=>[a,+(a.dataset.i??=i)]).sort((x,y)=>Math.floor(x[1]/n)-Math.floor(y[1]/n)||(u?fam(x[1])-fam(y[1]):0)||x[1]-y[1]);r.append(...at.map(x=>x[0]))};
arrange();addEventListener('cutova-mode',arrange);
/* La politique du site interdit l'envoi direct d'un formulaire : la demande passe dans l'adresse. */
$('demander')?.addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget,v=f.demande.value.trim();location.assign(f.dataset.vers+(v?'?demande='+encodeURIComponent(v):''))});
/* ---------- carrousel ---------- */
const rail=$('rail');let pos=0,hold=false,until=0;
const half=()=>rail.children[S.length].offsetLeft-rail.children[0].offsetLeft||1e9;
rail.onpointerenter=e=>{if(e.pointerType==='mouse')hold=true};rail.onpointerleave=()=>hold=false;
rail.addEventListener('touchstart',()=>until=performance.now()+4e3,{passive:true});rail.addEventListener('touchmove',()=>until=performance.now()+4e3,{passive:true});
let last=0;const tick=t=>{const dt=Math.min(50,t-last);last=t;const h=half();
 if(!calm.matches&&!hold&&t>until&&!rail.contains(document.activeElement)){if(Math.abs(rail.scrollLeft-pos)>2)pos=rail.scrollLeft;pos+=dt*.054;if(pos>=h)pos-=h;rail.scrollLeft=pos}
 else pos=rail.scrollLeft;
 requestAnimationFrame(tick)};
const jump=d=>{until=performance.now()+2500;const h=half();if(d<0&&rail.scrollLeft<380)rail.scrollLeft+=h;else if(d>0&&rail.scrollLeft>h)rail.scrollLeft-=h;rail.scrollBy({left:d*360,behavior:calm.matches?'auto':'smooth'})};
$('prev').onclick=()=>jump(-1);$('next').onclick=()=>jump(1);

requestAnimationFrame(tick);

/* ---------- cartes dépliantes ---------- */
let open=-1;const box=$('outils');
const show=k=>{open=k;for(const b of box.querySelectorAll('button.cat'))b.setAttribute('aria-expanded',+b.dataset.k===k);for(const f of box.querySelectorAll('.fold'))f.classList.toggle('on',+f.dataset.k===k)};
box.onclick=e=>{const b=e.target.closest('button.cat');if(!b)return;const k=+b.dataset.k;show(open===k?-1:k);if(open>=0)setTimeout(()=>{if(open===k)$('f'+k).scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})},480)};


/* ---------- labo ----------
   `on` = session ouverte ; `docs` = créations gardées sur cet appareil, ou des exemples floutés derrière la porte. */
let on=false;
// [outil, nom fr, nom en, ancienneté en jours]
let docs=DEMO;
let fam=-1,sel=0,gone=null,real=false;
const famOf=d=>C.findIndex(c=>c.g.some(g=>g.slice(1).some(t=>t[3]===d.k)));
const when=n=>{const lg=L?'en':'fr';if(n<2){const w=new Intl.RelativeTimeFormat(lg,{numeric:'auto'}).format(-n,'day');return w[0].toUpperCase()+w.slice(1)}const d=new Date();d.setDate(d.getDate()-n);return d.toLocaleDateString(lg,{day:'numeric',month:'long'})};
const shown=()=>docs.filter(d=>fam<0||famOf(d)===fam);
const pic=d=>d.th?`<img src="${d.th}" width="546" height="360" alt="">`:img(d.k,L,0), H=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const drawView=()=>{const d=docs.find(d=>d.id===sel),t=d&&tool(d.k);
 $('view').innerHTML=d?`<div class="lens">${pic(d)}<span class="scan"></span></div><h3 aria-level="2">${H(d.n[L])}</h3><p>${nm(t,L)}, ${when(d.ago).toLowerCase()}${d.far?L?', saved online':', enregistré en ligne':''}${d.by?L?`, shared by ${H(d.by)}`:`, partagé par ${H(d.by)}`:''}</p><div class="act"><a class="pill" href="${url(t,L)}${d.far?`?online=${encodeURIComponent(d.far)}`:real?`?open=${encodeURIComponent(d.id)}`:''}" id="redo" target="${real?projectTarget():''}">${L?'Pick up again':'Reprendre'}</a>${d.far?`<a class="pill alt" href="${L?'/account':'/fr/compte'}/">${L?'Manage':'Gérer'}</a>`:`${real?`<button class="pill alt" id="get">${L?'Download':'Télécharger'}</button>`:''}<button class="pill alt" id="del">${L?'Delete':'Supprimer'}</button>`}</div>`:`<h3 aria-level="2">${L?'Nothing here yet.':'Rien ici pour l’instant.'}</h3><p>${L?'Your next creations will show up here.':'Vos prochaines créations apparaîtront ici.'}</p>`};
const drawRack=()=>$('rack').innerHTML=[-1,0,1,2,3,4].map(i=>`<button data-f="${i}" aria-pressed="${fam===i}">${i<0?(L?'All':'Tout'):i===2?'Docs':C[i].n[L]}</button>`).join('');
const drawSlides=()=>$('slides').innerHTML=shown().map(d=>`<button data-d="${d.id}" aria-pressed="${d.id===sel}" title="${H(d.n[L])}">${pic(d)}<span>${H(d.n[L])}</span></button>`).join('');
const drawNote=()=>$('note').innerHTML=gone?`${L?'Deleted.':'Supprimé.'}<button id="undo">${L?'Undo':'Annuler'}</button>`:real?(docs.some(d=>d.far)?L?'On this device and in your account':'Sur cet appareil et dans votre compte':L?'Saved on this device':'Enregistrés sur cet appareil'):on?'':L?'Sample documents':'Documents d’exemple';
const mark=(b,a)=>{for(const x of $(b).children)x.setAttribute('aria-pressed',x.dataset[a]===String(a==='f'?fam:sel))};
const drawLab=()=>{$('lab').classList.toggle('off',!on);$('in').inert=!on;drawView();drawRack();drawSlides();drawNote()};
$('out').onclick=()=>api('/auth/logout',{method:'POST',body:{}}).then(()=>{on=false;gone=null;chrome.badge(null);loadLab()},()=>{$('note').textContent=L?'Logging out did not work. Try again in a moment.':'La déconnexion n’a pas marché. Réessayez dans un instant.'});
$('rack').onclick=e=>{const b=e.target.closest('button');if(!b)return;fam=+b.dataset.f;const l=shown();if(!l.some(d=>d.id===sel)){sel=l.length?l[0].id:-1;drawView()}mark('rack','f');drawSlides()};
$('slides').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.d===String(sel))return;sel=real?b.dataset.d:+b.dataset.d;mark('slides','d');drawView();if(innerWidth<=960)$('view').scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})};
$('view').onclick=e=>{const id=e.target.id;if(id==='get')import('./core.js').then(async c=>{const d=await c.lab.get(sel);c.save(d.blob,d.name).catch(c.fail)});if(id!=='del')return;const i=docs.findIndex(d=>d.id===sel);gone=[i,docs[i]];docs.splice(i,1);if(real)import('./core.js').then(async c=>{const g=gone;g[2]=await c.lab.get(g[1].id);c.lab.del(g[1].id)});const l=shown();sel=l.length?l[0].id:-1;drawView();drawRack();drawSlides();drawNote();$('undo').focus({preventScroll:true})};
$('note').onclick=e=>{if(e.target.id!=='undo')return;docs.splice(gone[0],0,gone[1]);if(gone[2]){const d=gone[2];import('./core.js').then(c=>c.lab.put(d))}sel=gone[1].id;fam=fam<0?-1:famOf(gone[1]);gone=null;drawView();drawRack();drawSlides();drawNote()};

// Projets enregistrés en ligne avec les outils actuels, à côté des créations de l'appareil.
const mine=()=>on?api('/projects').then(r=>r.projects.filter(p=>p.kind.startsWith('app:')&&tool(p.kind.slice(4))).map(p=>({id:'far:'+p.id,far:p.id,k:p.kind.slice(4),name:p.title||(L?'Untitled':'Sans titre'),by:p.owner,date:p.updated})),()=>[]):Promise.resolve([]);
const loadLab=()=>Promise.all([import('./core.js').then(c=>c.lab.all()),mine()]).then(([x,y])=>{const a=[...x,...y].sort((p,q)=>q.date-p.date),now=new Date().setHours(0,0,0,0);real=a.length>0;docs=real?a.map(d=>({id:d.id,k:d.k,far:d.far,by:d.by,n:[d.name,d.name],th:d.thumb,ago:Math.max(0,Math.round((now-new Date(d.date).setHours(0,0,0,0))/864e5))})):on?[]:DEMO.slice();sel=docs[0]?.id??-1;fam=-1;gone=null;drawLab()}).catch(()=>{});
addEventListener('lab',loadLab);

loadLab();chrome.account.then(a=>{on=!!a;loadLab()},()=>{});
if(location.hash)requestAnimationFrame(()=>$(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));
}
