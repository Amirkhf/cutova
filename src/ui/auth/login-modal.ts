import "./login-modal.css";

export interface LoginModalHandle {
  element: HTMLElement;
  destroy: () => void;
}

export interface LoginModalOptions {
  onClose: () => void;
  returnTo?: string;
  googleEnabled: boolean;
}

type ModalStep = "form" | "sent" | "error";

export function renderLoginModal({ onClose, returnTo = "/", googleEnabled }: LoginModalOptions): LoginModalHandle {
  const overlay = document.createElement("div");
  overlay.className = "auth-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "auth-modal-title");

  let step: ModalStep = "form";
  let loading = false;

  function render(): void {
    overlay.innerHTML = "";

    const backdrop = document.createElement("div");
    backdrop.className = "auth-backdrop";
    backdrop.addEventListener("click", onClose);

    const card = document.createElement("div");
    card.className = "auth-card";

    // Bouton fermer
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "auth-close";
    closeBtn.setAttribute("aria-label", "Fermer");
    closeBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    closeBtn.addEventListener("click", onClose);

    const title = document.createElement("h2");
    title.id = "auth-modal-title";
    title.className = "auth-title";

    if (step === "sent") {
      title.textContent = "Vérifiez votre e-mail";
      const msg = document.createElement("p");
      msg.className = "auth-msg";
      msg.textContent = "Un lien de connexion vous a été envoyé. Il expire dans 15 minutes.";

      const note = document.createElement("p");
      note.className = "auth-note";
      note.textContent = "Pas reçu ? Vérifiez vos spams ou renvoyez le lien.";

      const resendBtn = document.createElement("button");
      resendBtn.type = "button";
      resendBtn.className = "auth-btn auth-btn--secondary";
      resendBtn.textContent = "Retour";
      resendBtn.addEventListener("click", () => {
        step = "form";
        render();
      });

      card.append(closeBtn, title, msg, note, resendBtn);
    } else if (step === "error") {
      title.textContent = "Une erreur est survenue";
      const msg = document.createElement("p");
      msg.className = "auth-msg";
      msg.textContent = "Impossible d'envoyer le lien pour l'instant. Réessayez dans quelques minutes.";

      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "auth-btn auth-btn--secondary";
      retryBtn.textContent = "Réessayer";
      retryBtn.addEventListener("click", () => {
        step = "form";
        render();
      });

      card.append(closeBtn, title, msg, retryBtn);
    } else {
      title.textContent = "Se connecter à Cutova";

      const sub = document.createElement("p");
      sub.className = "auth-sub";
      sub.textContent = "Entrez votre adresse e-mail pour recevoir un lien de connexion.";

      const form = document.createElement("form");
      form.className = "auth-form";
      form.noValidate = true;

      const label = document.createElement("label");
      label.htmlFor = "auth-email";
      label.className = "auth-label";
      label.textContent = "Adresse e-mail";

      const input = document.createElement("input");
      input.type = "email";
      input.id = "auth-email";
      input.name = "email";
      input.className = "auth-input";
      input.placeholder = "vous@exemple.com";
      input.autocomplete = "email";
      input.required = true;

      const submitBtn = document.createElement("button");
      submitBtn.type = "submit";
      submitBtn.className = "auth-btn auth-btn--primary";
      submitBtn.textContent = loading ? "Envoi…" : "Envoyer le lien";
      if (loading) submitBtn.disabled = true;

      form.append(label, input, submitBtn);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = input.value.trim();
        if (!email) { input.focus(); return; }
        loading = true;
        render();

        try {
          const res = await fetch("/api/auth/magic", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          });
          if (res.ok) {
            step = "sent";
          } else {
            step = "error";
          }
        } catch {
          step = "error";
        }
        loading = false;
        render();
      });

      card.append(closeBtn, title, sub, form);

      if (googleEnabled) {
        const divider = document.createElement("div");
        divider.className = "auth-divider";
        divider.innerHTML = `<span>ou</span>`;

        const googleBtn = document.createElement("a");
        googleBtn.href = `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`;
        googleBtn.className = "auth-btn auth-btn--google";
        googleBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>Continuer avec Google`;

        // Avant le redirect Google, sauvegarder l'intent dans sessionStorage
        googleBtn.addEventListener("click", () => {
          sessionStorage.setItem("pendingAction", "create");
        });

        card.append(divider, googleBtn);
      }
    }

    overlay.append(backdrop, card);

    // Focus sur le premier élément interactif
    requestAnimationFrame(() => {
      (card.querySelector<HTMLElement>("input, button"))?.focus();
    });
  }

  render();

  // Fermer avec Échap
  const onKeydown = (e: KeyboardEvent): void => {
    if (e.key === "Escape") onClose();
  };
  document.addEventListener("keydown", onKeydown);

  return {
    element: overlay,
    destroy() {
      document.removeEventListener("keydown", onKeydown);
      overlay.remove();
    },
  };
}
