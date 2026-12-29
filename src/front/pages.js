/** Pages de texte (guides, pages légales, introuvable) et compte : même en-tête que l'accueil. */
import '../styles/base.css';
import '../styles/site.css';
import '../seo/seo.css';
import './chrome.css';
import './pages.css';
import { track } from '../core/analytics/analytics.ts';
import { api } from '../core/cloud/api.ts';
import { accountHtml, footerHtml, headerHtml } from './views.js';
import { initChrome, L } from './chrome.js';

if (!document.getElementById('head')) {
  document.documentElement.lang = L ? 'en' : 'fr';
  document.body.innerHTML = headerHtml(L) + accountHtml(L) + footerHtml(L);
}
initChrome();
const account = document.getElementById('account');
if (account) import('../ui/cloud/account-page.ts').then(m => m.mountAccount(account));
const contact = document.querySelector('.contact');
// Sujet choisi dans le menu du compte.
const about = new URLSearchParams(location.search).get(L ? 'subject' : 'sujet'), subjects = { aide: ['Besoin d’aide', 'I need help'], idee: ['Une idée pour Cutova', 'An idea for Cutova'], signaler: ['Signaler un contenu', 'Report content'] };
if (contact && Object.hasOwn(subjects, about ?? '')) contact.elements.subject.value = subjects[about][L];
if (contact) contact.onsubmit = async e => {
  e.preventDefault();
  const send = contact.querySelector('button'), status = contact.querySelector('.contact-status'), body = Object.fromEntries(new FormData(contact));
  send.disabled = true; status.textContent = '';
  try {
    await api('/contact', { method: 'POST', body });
    contact.reset(); status.textContent = contact.dataset.sent.replace('{email}', () => body.email);
  } catch (error) { status.textContent = error.status === 429 ? contact.dataset.tooMany : contact.dataset.failed }
  send.disabled = false;
};
track({ type: 'page_view' });
