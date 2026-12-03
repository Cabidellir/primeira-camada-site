"use strict";
(() => {
  const config = window.PRIMEIRA_CAMADA_CONFIG || {};
  const email = typeof config.email === "string" ? config.email.trim() : "";
  const valid = /^[^\s@?&#%:]+@[^\s@?&#%:]+\.[^\s@?&#%:]+$/.test(email);
  const link = document.getElementById("email-summary");
  const help = document.getElementById("email-summary-help");
  const summary = document.getElementById("request-summary");
  if (!link || !help || !summary || !valid) return;
  const t = (value) => document.documentElement.lang === "en" ? (window.PC_I18N_EN?.[value] || value) : value;
  let message = "O envio é concluído por si na aplicação escolhida. Junte fotografias e ficheiros manualmente.";
  const show = (value) => { message = value; help.textContent = t(message); };
  new MutationObserver(() => { help.textContent = t(message); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  link.hidden = false;
  link.href = "mailto:" + email;
  link.addEventListener("click", (event) => {
    help.hidden = false;
    const otherHelp = document.getElementById("whatsapp-summary-help");
    if (otherHelp) otherHelp.hidden = true;
    const body = summary.value.trim();
    if (!body) {
      event.preventDefault();
      show("Gere ou escreva o resumo antes de abrir o email.");
      summary.focus();
      return;
    }
    const base = "mailto:" + email + "?subject=" + encodeURIComponent(t("Primeira Camada — pedido de análise"));
    const complete = base + "&body=" + encodeURIComponent(body);
    if (complete.length <= 1800) {
      link.href = complete;
      show("O email será aberto como rascunho. Reveja e envie na sua aplicação; anexe os ficheiros manualmente.");
    } else {
      link.href = base;
      show("O resumo é extenso: copie o texto ou guarde o TXT e anexe-o ao email. Os ficheiros de referência também precisam de ser anexados manualmente.");
    }
    // Opening a mail client is a visitor action. It never confirms transmission or receipt.
  });
})();
