/**
 * Petit programme Cloudflare qui envoie au propriétaire les messages du formulaire « Nous contacter ». Le site (Cloudflare Pages) ne sait
 * pas envoyer d'e-mail lui-même : il appelle celui-ci par la liaison MAILER. Aucune adresse publique (`workers_dev = false`).
 * Le destinataire est le secret OWNER_EMAIL : une adresse vérifiée dans Email Routing, vers qui l'envoi est gratuit.
 */
export default {
  async fetch(request, env) {
    const { from, subject, text, client } = await request.json();
    // Par personne, puis pour tout le monde : la boîte du propriétaire ne peut pas être noyée.
    for (const [limit, key] of [[env.PER_CLIENT, client], [env.TOTAL, "all"]]) if (!(await limit.limit({ key })).success) return Response.json({ error: "too_many" }, { status: 429 });
    try {
      const { messageId } = await env.EMAIL.send({ from: { email: "contact@cutova.app", name: "Cutova" }, to: env.OWNER_EMAIL, replyTo: from, subject, text });
      return Response.json({ messageId });
    } catch (error) {
      console.error(error.code, error.message);
      return Response.json({ error: "not_sent", code: error.code }, { status: 502 });
    }
  },
};
