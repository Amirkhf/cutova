/** En-tête commun à toutes les pages : menus, compte. */
import { C, HOME, SUIVI, USER, esc, svg, url } from './views.js';
import { choix, compte } from './suivi.js';
import { PAGE } from './templates/page-url.js';
import { card, list, preview } from './menu.js';
import { depot } from './volet.js';
import { initFind, panel } from './search.js';
import { me } from '../core/cloud/api.ts';
import { adopt } from '../core/prefs.ts';

export const L = /^\/fr(\/|$)/.test(location.pathname.replace(/^\/classic/, '')) ? 0 : 1;
const $ = i => document.getElementById(i);
/** Animations réduites : réglage de l'appareil, ou choix fait dans « Accessibilité » (public/theme.js). */
export const calm = { get matches() { return document.documentElement.dataset.motion === 'reduce' } };

export function initChrome() {
/* ---------- menu de l'en-tête ---------- */
let mega=null,ptr='',avant=null,timer,ouvre,vx=0;const nav=$('nav'),root=document.documentElement;
// volet gardé ouvert : la page se décale. Seulement s'il reste de la place, et jamais dans un outil.
const large=()=>innerWidth>=1200&&!document.body.classList.contains('in-tool');let pin=root.dataset.volet&&large()?+root.dataset.volet:null;
const epingle=k=>{pin=k;if(k===null)delete root.dataset.volet;else root.dataset.volet=k;try{k===null?localStorage.removeItem('cutova-volet'):localStorage.setItem('cutova-volet',k)}catch{/* navigation privée */}};
// pas la place pour l'aperçu sous la liste : on l'enlève plutôt que de le couper
const tient=()=>{const v=$('megain').querySelector('.vo');if(!v)return;v.classList.remove('sans');v.classList.toggle('sans',v.scrollHeight>v.clientHeight+1)};addEventListener('resize',tient);
const dessine=m=>{$('megain').innerHTML=card(m,L,large()?pin!==null:null);const e=$('megain');e.ondrop=e.ondragover=e.ondragleave=null;depot(e,m,L,()=>dessine(m));tient();const b=$('pin');if(b)b.onclick=()=>{epingle(pin===null?m:null);b.setAttribute('aria-pressed',pin!==null);if(pin===null)setMega(null)}};
const setMega=m=>{clearTimeout(timer);clearTimeout(ouvre);if(m===null&&pin!==null)m=pin;if(m===mega)return;if(pin!==null&&typeof m==='number'&&m!==pin)epingle(m);mega=m;$('mega').classList.toggle('on',m!==null);$('mega').classList.toggle('list',m==='all'||m==='find'&&innerWidth<=980);$('mega').classList.toggle('s',m==='find');$('find')?.setAttribute('aria-expanded',m==='find');$('scrim').classList.toggle('on',m==='find'||m==='all');
 nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-expanded',i===m));for(const b of[$('burger'),document.querySelector('#head .cta')])b?.setAttribute('aria-expanded',m==='all');
 if(m!==null)$('megain').innerHTML=m==='all'?list(L):m==='find'?panel(L):'';if(m==='all')menuSuivi();if(m==='find')initFind($('megain'),L);else if(typeof m==='number')dessine(m)};
// l'outil survolé, ou atteint au clavier, s'affiche dans l'aperçu
const pick=e=>{const a=e.target.closest('[data-s]'),p=$('megain').querySelector('.vo-p');if(!a||!p||a.classList.contains('cur'))return;$('megain').querySelector('.cur')?.classList.remove('cur');a.classList.add('cur');p.innerHTML=preview(a.dataset.s,L)};
$('mega').addEventListener('pointerover',pick);$('mega').addEventListener('focusin',pick);
const idx=e=>[...nav.children].indexOf(e.target.closest('button'));
// Au survol, on attend un peu : traverser la barre n'ouvre rien. Volet ouvert et souris qui va vers lui : on attend plus, pour qu'il ne change pas en route.
$('head').addEventListener('pointermove',e=>{vx=e.movementX>Math.abs(e.movementY)*.5?1:0},{passive:true});
nav.addEventListener('pointerover',e=>{const i=idx(e);if(e.pointerType!=='mouse'||mega==='find'||i<0)return;clearTimeout(ouvre);if(i!==mega)ouvre=setTimeout(()=>setMega(i),pin!==null?1e9:typeof mega!=='number'?250:vx?350:80)});
nav.addEventListener('pointerout',e=>{if(!nav.contains(e.relatedTarget))clearTimeout(ouvre)});
// un fichier que l'on fait glisser sur une famille l'ouvre
nav.addEventListener('dragover',e=>{const i=idx(e);if(i>=0){e.preventDefault();setMega(i)}});
nav.addEventListener('pointerdown',e=>ptr=e.pointerType);
nav.onclick=e=>{const i=idx(e);if(i<0)return;setMega(mega===i&&!(ptr==='mouse'&&e.detail)?null:i)};
// Clic ailleurs : le volet se ferme. (Le voile gris ne sert plus qu'à la recherche et au téléphone.)
addEventListener('pointerdown',e=>{if(typeof mega==='number'&&pin===null&&!$('head').contains(e.target))setMega(null)});
$('head').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&typeof mega==='number'&&pin===null&&!$('megain').querySelector('.vo-f'))timer=setTimeout(()=>setMega(null),320)});$('head').addEventListener('pointerenter',()=>clearTimeout(timer));
$('find')?.addEventListener('click',()=>{setMega(mega==='find'?null:'find');if(mega!=='find')$('find').focus()});for(const b of[$('burger'),document.querySelector('#head .cta')])b?.addEventListener('click',()=>setMega(mega==='all'?null:'all'));$('scrim').onclick=()=>setMega(null);
addEventListener('keydown',e=>{if(!nav.isConnected)return;if(e.key==='Escape'){if(mega==='find')($('find')?.offsetParent?$('find'):avant)?.focus();else if(typeof mega==='number'){if($('megain').contains(document.activeElement))nav.children[mega]?.focus();if(pin!==null)epingle(null)}setMega(null)}else if(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&!document.querySelector('dialog[open],#cved')){e.preventDefault();if(mega!=='find')avant=document.activeElement;setMega('find')}});addEventListener('pageshow',()=>setMega(null));addEventListener('hashchange',()=>setMega(null));
addEventListener('resize',()=>{if(pin!==null&&!large()){const k=pin;epingle(null);try{localStorage.setItem('cutova-volet',k)}catch{/* navigation privée */}}if(typeof mega==='number'&&innerWidth<=980||mega==='all'&&innerWidth>980)setMega(null)});
if(pin!==null)setMega(pin);else delete root.dataset.volet;

// « Mes candidatures » : seulement pour qui a accepté le suivi, avec le nombre de choses à faire
const suivi=()=>{const l=choix();return l?{n:compte(l),nom:L?'My applica\u00adtions':'Mes candida\u00adtures'}:null},pastille=n=>n?`<b aria-label="${n} ${L?'to do':'à faire'}">${n}</b>`:'';
const menuSuivi=()=>{const s=suivi(),p=$('megain').querySelector('.m-prix');if(s&&p)p.insertAdjacentHTML('afterend',`<a class="m-prix" href="${SUIVI[L]}"><em>${s.nom}</em>${pastille(s.n)}</a>`)};
const barreSuivi=()=>{const s=suivi(),lieux=$('lieux');lieux.querySelector('.l-su')?.remove();$('burger').classList.toggle('a-faire',!!s?.n);if(s)lieux.insertAdjacentHTML('beforeend',`<a class="l-su" href="${SUIVI[L]}"${location.pathname===SUIVI[L]?' aria-current="page"':''}><i>${svg('<path d="M21 3L10 14M21 3l-6.500 18-4.500-7-7-4.500z"/>')}</i>${s.nom}${pastille(s.n)}</a>`)};
barreSuivi();addEventListener('suivi',barreSuivi);addEventListener('storage',e=>{if(e.key==='cutova-suivi')barreSuivi()});

// page en cours, dans la barre
for(const a of document.querySelectorAll('#lieux a')){const p=a.pathname;if(location.pathname===p||p===PAGE[L]&&location.pathname.startsWith(p))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}

// catégorie de l'outil ouvert
const ici=C.findIndex(c=>c.g.some(([,...l])=>l.some(x=>url(x,L)===location.pathname)));if(ici>=0)nav.children[ici].setAttribute('aria-current','true');

/* ---------- compte ---------- */
let who=null,shut=null,install=null;
const short=a=>{const w=(a.name||a.email.split('@')[0]).split(/[\s._-]+/).filter(Boolean);return(w.length>1?w[0][0]+w.at(-1)[0]:(w[0]||'?').slice(0,2)).toUpperCase()};
const avatar=a=>a.photo?`<img src="/api/auth/photo?v=${encodeURIComponent(a.photo)}" width="36" height="36" alt="">`:`<b>${esc(short(a))}</b>`;
const badge=a=>{who=a;const b=$('me');b.innerHTML=a?avatar(a):USER;b.setAttribute('aria-label',a?(L?'My account':'Mon compte')+(a.photo?'':`, ${short(a)}`):(L?'Log in':'Se connecter'));if(a){b.setAttribute('role','button');b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false')}else for(const x of['role','aria-haspopup','aria-expanded'])b.removeAttribute(x)};
// Connecté : l'avatar ouvre le menu du compte. Sinon, le lien mène à la page de connexion.
$('me').onclick=async e=>{if(!who||e.metaKey||e.ctrlKey)return;e.preventDefault();if($('cmenu')){shut?.(true);return}setMega(null);const{openMenu}=await import('./compte-menu.js');if(!$('cmenu'))shut=openMenu($('me'),who,avatar(who),L,install)};
$('me').onkeydown=e=>{if(who&&(e.key===' '||e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();$('me').click()}};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e});addEventListener('appinstalled',()=>install=null);
const account=me();account.then(a=>{badge(a);adopt(a)},()=>badge(null));
return{account,badge};
}
