/** Menu du compte, ouvert par l'avatar. Grand écran : à côté de la barre. Téléphone : panneau qui monte du bas, sous-menus dans le même panneau. */
import { api } from '../core/cloud/api.ts';
import { prefs, setPref } from '../core/prefs.ts';
import { pageUrl } from './compte-pages.js';
import { C, CONTACT, esc, HOME, INDEX, LEGAL, svg } from './views.js';

const D = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>',
  tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  look: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor"/>',
  help: '<path d="M20 12a8 8 0 0 1-11.500 7.200L4 20l.9-4.400A8 8 0 1 1 20 12Z"/><path d="M9 10.500h6M9 13.500h4"/>',
  tools: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><path d="M16.750 13.500v6.500M13.500 16.750H20"/>',
  plus: '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4Z"/><path d="m14 6-4 12"/>',
  install: '<path d="M12 4v10M8 10.500l4 4 4-4M5 19h14"/>',
  out: '<path d="M14 5V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-1M10 12h11M17.500 8.500 21 12l-3.500 3.500"/>',
  next: '<path d="m9 5 7 7-7 7"/>', back: '<path d="m15 5-7 7 7 7"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
};
const FAMILY = ['image', 'pdf', 'doc', 'design', 'video'];

/** @param install demande d'installation donnée par le navigateur, ou null. */
export function openMenu(button, account, avatar, L, install) {
  const t = (fr, en) => L ? en : fr, phone = () => innerWidth <= 980;
  const link = (icon, text, href) => `<a role="menuitem" tabindex="-1" href="${href}">${icon ? svg(D[icon]) : ''}<span>${text}</span></a>`;
  const sub = (icon, text, key) => `<button role="menuitem" tabindex="-1" data-sub="${key}" aria-haspopup="menu" aria-expanded="false">${svg(D[icon])}<span>${text}</span>${svg(D.next)}</button>`;
  const act = (icon, text, key) => `<button role="menuitem" tabindex="-1" data-act="${key}">${svg(D[icon])}<span>${text}</span></button>`;
  const help = s => `${CONTACT[L]}?${t('sujet', 'subject')}=${s}`;
  const SUBS = {
    look: [t('Apparence', 'Appearance'), () => [['light', t('Clair', 'Light')], ['dark', t('Sombre', 'Dark')], ['auto', t('Comme mon appareil', 'Same as my device')]].map(([v, n]) => `<button role="menuitemradio" tabindex="-1" data-mode="${v}" aria-checked="${prefs().mode === v}"><span>${n}</span>${svg(D.ok)}</button>`).join('')],
    help: [t('Aide et avis', 'Help and feedback'), () => link('', t('Obtenir de l’aide', 'Get help'), help('aide')) + link('', t('Proposer une idée', 'Suggest an idea'), help('idee')) + link('', t('Signaler un contenu', 'Report content'), help('signaler')) + link('', t('Confidentialité', 'Privacy'), LEGAL[L][1])],
    tools: [t('Tous les outils', 'All tools'), () => C.map((c, k) => link('', c.n[L], `${INDEX[L]}#${FAMILY[k]}`)).join('')],
  };
  const box = document.createElement('div');
  box.id = 'cmenu';
  box.innerHTML = `<div class="cm-main" role="menu" aria-label="${t('Mon compte', 'My account')}">
   <a class="cm-me" role="menuitem" tabindex="-1" href="${pageUrl('profile', L)}">${avatar}<span><b>${esc(account.name || t('Mon compte', 'My account'))}</b><small>${esc(account.email)}</small></span></a><hr>
   ${link('user', t('Mon compte', 'My account'), pageUrl('profile', L))}${link('tune', t('Paramètres', 'Settings'), pageUrl('plan', L))}${sub('look', SUBS.look[0], 'look')}${sub('help', SUBS.help[0], 'help')}${sub('tools', SUBS.tools[0], 'tools')}<hr>
   ${link('plus', account.plan === 'plus' ? t('Mon Pass Cutova', 'My Cutova Pass') : t('Prendre le Pass Cutova', 'Get the Cutova Pass'), pageUrl('plan', L))}<hr>
   ${install ? act('install', t('Installer Cutova', 'Install Cutova'), 'install') : ''}${act('out', t('Se déconnecter', 'Log out'), 'out')}<p class="cm-no" role="status"></p></div><div class="cm-sub" role="menu" hidden></div>`;
  document.body.append(box);
  const main = box.firstElementChild, side = box.lastElementChild, items = m => [...m.querySelectorAll('[role^=menuitem]')];
  let from = null;

  const closeSub = focus => { if (!from) return; const f = from; from = null; side.hidden = true; main.hidden = false; f.setAttribute('aria-expanded', false); if (focus) f.focus() };
  const openSub = (b, focus) => {
    if (from === b) { if (focus) items(side)[0].focus(); return }
    closeSub(); from = b; const [name, draw] = SUBS[b.dataset.sub];
    side.setAttribute('aria-label', name);
    side.innerHTML = `<button class="cm-back" role="menuitem" tabindex="-1">${svg(D.back)}<b>${name}</b></button>${draw()}`;
    side.hidden = false; main.hidden = phone(); b.setAttribute('aria-expanded', true);
    side.style.top = ''; if (!phone()) { const y = b.offsetTop - main.scrollTop + main.offsetTop - 7; side.style.top = `${Math.max(0, Math.min(y, innerHeight - 24 - side.offsetHeight - box.offsetTop))}px` }
    if (focus || phone()) items(side).find(x => x.offsetParent && !x.matches('.cm-back')).focus();
  };
  const close = focus => { box.remove(); removeEventListener('pointerdown', outside, true); removeEventListener('resize', bye); button.setAttribute('aria-expanded', false); if (focus) button.focus() };
  const bye = () => close(false), outside = e => { if (!box.contains(e.target) && !button.contains(e.target)) close(false); else if (e.target === box) close(false) };

  box.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('.cm-back')) return closeSub(true);
    if (b.dataset.sub) return from === b && !phone() ? closeSub(true) : openSub(b, e.detail === 0);
    if (b.dataset.mode) { const show = () => side.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-checked', x.dataset.mode === prefs().mode)); setPref({ mode: b.dataset.mode }).catch(() => { say() }).finally(show); return show() }
    if (b.dataset.act === 'install') { close(true); install.prompt(); return }
    if (b.dataset.act === 'out') { b.disabled = true; try { await api('/auth/logout', { method: 'POST', body: {} }); location.assign(HOME[L]) } catch { b.disabled = false; say() } }
  };
  const say = () => { main.querySelector('.cm-no').textContent = t('Cela n’a pas marché. Réessayez dans un instant.', 'That did not work. Try again in a moment.') };
  // La souris ouvre le sous-menu en passant ; le toucher et le clavier demandent un appui.
  main.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || phone()) return; const b = e.target.closest('[role=menuitem]'); if (b?.dataset.sub) openSub(b); else if (b) closeSub() });
  box.onkeydown = e => {
    const m = side.contains(document.activeElement) ? side : main, l = items(m).filter(x => x.offsetParent), i = l.indexOf(document.activeElement), go = n => l[(n + l.length) % l.length].focus();
    const k = { ArrowDown: () => go(i + 1), ArrowUp: () => go(i < 0 ? -1 : i - 1), Home: () => go(0), End: () => go(-1), ArrowRight: () => { const b = document.activeElement; if (b.dataset.sub) openSub(b, true) }, ArrowLeft: () => { if (m === side) closeSub(true) }, Escape: () => { if (m === side) closeSub(true); else close(true) }, Tab: () => close(true) }[e.key];
    if (!k) return; e.preventDefault(); e.stopPropagation(); k();
  };
  addEventListener('pointerdown', outside, true); addEventListener('resize', bye);
  button.setAttribute('aria-expanded', true);
  items(main)[0].focus({ preventScroll: true });
  return close;
}
