/** En-tête commun à toutes les pages : menus, compte. */
import { C, HOME, USER, esc, url } from './views.js';
import { PAGE } from './templates/page-url.js';
import { card, list, preview } from './menu.js';
import { initFind, panel } from './search.js';
import { me } from '../core/cloud/api.ts';
import { adopt } from '../core/prefs.ts';

export const L = /^\/fr(\/|$)/.test(location.pathname.replace(/^\/classic/, '')) ? 0 : 1;
const $ = i => document.getElementById(i);
/** Animations réduites : réglage de l'appareil, ou choix fait dans « Accessibilité » (public/theme.js). */
export const calm = { get matches() { return document.documentElement.dataset.motion === 'reduce' } };

export function initChrome() {
/* ---------- menu de l'en-tête ---------- */
let mega=null,ptr='',avant=null,timer;const nav=$('nav');
const setMega=m=>{clearTimeout(timer);if(m===mega)return;mega=m;$('mega').classList.toggle('on',m!==null);$('mega').classList.toggle('list',m==='all'||m==='find'&&innerWidth<=980);$('mega').classList.toggle('s',m==='find');$('find').setAttribute('aria-expanded',m==='find');$('scrim').classList.toggle('on',m!==null);
 nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-expanded',i===m));$('burger').setAttribute('aria-expanded',m==='all');document.querySelector('#head .cta').setAttribute('aria-expanded',m==='all');
 if(m!==null)$('megain').innerHTML=m==='all'?list(L):m==='find'?panel(L):card(m,L);if(m==='find')initFind($('megain'),L)};
// l'outil survolé, ou atteint au clavier, s'affiche dans l'aperçu
const pick=e=>{const a=e.target.closest('[data-s]'),p=$('megain').querySelector('.m-pre');if(!a||!p||a.classList.contains('cur'))return;$('megain').querySelector('.cur')?.classList.remove('cur');a.classList.add('cur');p.innerHTML=preview(a.dataset.s,L)};
$('mega').addEventListener('pointerover',pick);$('mega').addEventListener('focusin',pick);
const idx=e=>[...nav.children].indexOf(e.target.closest('button'));
nav.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&mega!=='find'&&idx(e)>=0)setMega(idx(e))});
nav.addEventListener('pointerdown',e=>ptr=e.pointerType);
nav.onclick=e=>{const i=idx(e);if(i<0)return;setMega(mega===i&&!(ptr==='mouse'&&e.detail)?null:i)};
$('head').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&mega!=='all'&&mega!=='find')timer=setTimeout(()=>setMega(null),180)});$('head').addEventListener('pointerenter',()=>clearTimeout(timer));
$('find').onclick=()=>{setMega(mega==='find'?null:'find');if(mega!=='find')$('find').focus()};$('burger').onclick=()=>setMega(mega==='all'?null:'all');$('scrim').onclick=()=>setMega(null);
document.querySelector('#head .cta').onclick=()=>setMega(mega==='all'?null:'all');
addEventListener('keydown',e=>{if(!$('find')||!nav.isConnected)return;if(e.key==='Escape'){if(mega==='find')($('find').offsetParent?$('find'):avant)?.focus();setMega(null)}else if(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&!document.querySelector('dialog[open],#cved')){e.preventDefault();if(mega!=='find')avant=document.activeElement;setMega('find')}});addEventListener('pageshow',()=>setMega(null));addEventListener('hashchange',()=>setMega(null));
addEventListener('resize',()=>{if(typeof mega==='number'&&innerWidth<=980)setMega(null)});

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
