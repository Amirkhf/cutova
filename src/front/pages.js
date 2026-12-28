/** Pages de texte (guides, pages légales, introuvable) et compte : même en-tête que l'accueil. */
import '../styles/base.css';
import '../styles/site.css';
import '../seo/seo.css';
import './chrome.css';
import './pages.css';
import { track } from '../core/analytics/analytics.ts';
import { accountHtml, footerHtml, headerHtml } from './views.js';
import { initChrome, L } from './chrome.js';

if (!document.getElementById('head')) {
  document.documentElement.lang = L ? 'en' : 'fr';
  document.body.innerHTML = headerHtml(L) + accountHtml(L) + footerHtml(L);
}
initChrome();
const account = document.getElementById('account');
if (account) import('../ui/cloud/account-page.ts').then(m => m.mountAccount(account));
const copy = document.querySelector('.contact button');
if (copy) {
  const text = copy.textContent;
  copy.hidden = false;
  copy.onclick = async () => {
    const mail = document.querySelector('.contact-mail');
    try { await navigator.clipboard.writeText(mail.textContent); copy.textContent = copy.dataset.copied; setTimeout(() => { copy.textContent = text }, 2000) }
    catch { getSelection().selectAllChildren(mail) } // copie refusée : l'adresse est sélectionnée
  };
}
track({ type: 'page_view' });
