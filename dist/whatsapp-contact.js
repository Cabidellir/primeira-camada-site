"use strict";
(() => {
  const config = window.PRIMEIRA_CAMADA_CONFIG || {};
  const raw = typeof config.whatsapp === "string" ? config.whatsapp.trim() : "";
  // Only an international number; never treat arbitrary configuration as a destination URL.
  if (!/^\+?[1-9]\d{7,14}$/.test(raw)) return;
  const digits = raw.replace(/^\+/, "");
  const base = "https://wa.me/" + digits;
  const t = (value) => document.documentElement.lang === "en" ? (window.PC_I18N_EN?.[value] || value) : value;
  const contacts = document.getElementById("verified-contacts");
  if (contacts) {
    const row = document.createElement("p");
    const contact = document.createElement("a");
    contact.href = base; contact.target = "_blank"; contact.rel = "noopener noreferrer";
    contact.textContent = "WhatsApp · " + (digits === "351938944868" ? "+351 938 944 868" : "+" + digits);
    row.append(contact); contacts.append(row); contacts.hidden = false;
  }
  const link = document.getElementById("whatsapp-summary");
  const help = document.getElementById("whatsapp-summary-help");
  const summary = document.getElementById("request-summary");
  if (!link || !help || !summary) return;
  let message = "";
  const show = (value) => { message = value; help.textContent = t(message); help.hidden = false; };
  new MutationObserver(() => { if (message) help.textContent = t(message); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  link.hidden = false; link.href = base;
  link.addEventListener("click", (event) => {
    const otherHelp = document.getElementById("email-summary-help");
    if (otherHelp) otherHelp.hidden = true;
    const body = summary.value.trim();
    if (!body) {
      event.preventDefault();
      show("Gere ou escreva o resumo antes de abrir o WhatsApp.");
      summary.focus();
      return;
    }
    const complete = base + "?text=" + encodeURIComponent(body);
    if (complete.length <= 1800) {
      link.href = complete;
      show("Reveja a mensagem no WhatsApp e toque em Enviar. Junte fotografias e ficheiros na conversa.");
    } else {
      link.href = base;
      show("O resumo é extenso: copie o texto ou guarde o TXT e junte-o à conversa no WhatsApp. O pedido completo continua nesta página.");
    }
    // A prepared chat is not proof of sending, receipt or an active destination account.
  });
})();
