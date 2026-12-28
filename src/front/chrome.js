/** En-tête commun à toutes les pages : menus, mode sombre, compte. */
import { MOON, SUN, USER, esc } from './views.js';
import { card, list, preview } from './menu.js';
import { me } from '../core/cloud/api.ts';

export const L = /^\/fr(\/|$)/.test(location.pathname.replace(/^\/classic/, '')) ? 0 : 1;
const $ = i => document.getElementById(i);
export const calm = matchMedia('(prefers-reduced-motion:reduce)');

export function initChrome() {
/* ---------- menu de l'en-tête ---------- */
let mega=null,ptr='',timer;const nav=$('nav');
const setMega=m=>{clearTimeout(timer);if(m===mega)return;mega=m;$('mega').classList.toggle('on',m!==null);$('mega').classList.toggle('list',m==='all');$('scrim').classList.toggle('on',m!==null);
 nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-expanded',i===m));$('burger').setAttribute('aria-expanded',m==='all');
 if(m!==null)$('megain').innerHTML=m==='all'?list(L):card(m,L)};
// l'outil survolé, ou atteint au clavier, s'affiche dans l'aperçu
const pick=e=>{const a=e.target.closest('[data-s]'),p=$('megain').querySelector('.m-pre');if(!a||!p||a.classList.contains('cur'))return;$('megain').querySelector('.cur')?.classList.remove('cur');a.classList.add('cur');p.innerHTML=preview(a.dataset.s,L)};
$('mega').addEventListener('pointerover',pick);$('mega').addEventListener('focusin',pick);
const idx=e=>[...nav.children].indexOf(e.target.closest('button'));
nav.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&idx(e)>=0)setMega(idx(e))});
nav.addEventListener('pointerdown',e=>ptr=e.pointerType);
nav.onclick=e=>{const i=idx(e);if(i<0)return;setMega(mega===i&&!(ptr==='mouse'&&e.detail)?null:i)};
$('head').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&mega!=='all')timer=setTimeout(()=>setMega(null),180)});$('head').addEventListener('pointerenter',()=>clearTimeout(timer));
$('burger').onclick=()=>setMega(mega==='all'?null:'all');$('scrim').onclick=()=>setMega(null);
document.querySelector('.cta').addEventListener('click',()=>setMega(null));
addEventListener('keydown',e=>{if(e.key==='Escape')setMega(null)});addEventListener('pageshow',()=>setMega(null));addEventListener('hashchange',()=>setMega(null));
addEventListener('resize',()=>{if(mega==='all'&&innerWidth>980||typeof mega==='number'&&innerWidth<=980)setMega(null)});

/* ---------- clair / sombre : public/theme.js change et retient le mode, ici on ne fait que le dessiner ---------- */
const root=document.documentElement;
const paintMode=()=>{const d=root.dataset.theme==='dark';$('mode').innerHTML=d?SUN:MOON;$('mode').setAttribute('aria-label',d?(L?'Light mode':'Mode clair'):(L?'Dark mode':'Mode sombre'))};
new MutationObserver(paintMode).observe(root,{attributes:true,attributeFilter:['data-theme']});paintMode();

/* ---------- compte ---------- */
const badge=a=>{const w=(a?.name||a?.email.split('@')[0]||'').split(/[\s._-]+/).filter(Boolean);$('me').innerHTML=a?`<b>${esc((w.length>1?w[0][0]+w.at(-1)[0]:(w[0]||'?').slice(0,2)).toUpperCase())}</b>`:USER;$('me').setAttribute('aria-label',a?(L?'Your lab':'Votre labo'):(L?'Log in':'Se connecter'))};
const account=me();account.then(badge,()=>badge(null));
return{account,badge};
}
