"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const dictionary = window.PC_I18N_EN || {};
  const config = window.PRIMEIRA_CAMADA_CONFIG || {};
  let language = new URLSearchParams(window.location.search).get("lang") === "en" ? "en" : "pt";
  const t = (source) => language === "en" ? (dictionary[source] || dictionary[source.trim()] || source) : source;
  let currentStatus = "";
  let application = "logistica";
  let lastSummaryData = null;
  let summaryEdited = false;
  let deliveryAccepted = false;
  let deliveryAttempted = false;
  let submissionInProgress = false;
  let localRequestId = "";
  const status = (message) => { currentStatus = message; $("form-status").textContent = t(message); };

  // Guardar referências aos nós evita reconstruir o formulário ao mudar de idioma.
  document.querySelectorAll("#request-service option").forEach((option) => {
    if (!option.hasAttribute("value")) option.value = option.textContent;
  });
  const staticText = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue.trim() || node.parentElement.closest("script,style,textarea,noscript")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  while (walker.nextNode()) staticText.push({ node: walker.currentNode, source: walker.currentNode.nodeValue.trim(), original: walker.currentNode.nodeValue });
  const staticAttributes = [];
  document.querySelectorAll("[placeholder],[aria-label],meta[name='description']").forEach((element) => {
    ["placeholder", "aria-label", "content"].forEach((attribute) => {
      if (element.hasAttribute(attribute)) staticAttributes.push({ element, attribute, source: element.getAttribute(attribute) });
    });
  });

  const menuButton = document.querySelector(".menu-toggle");
  const nav = $("main-nav");
  const navLinks = [...nav.querySelectorAll("a[href^='#']")];
  const closeMenu = () => { menuButton.setAttribute("aria-expanded", "false"); nav.classList.remove("is-open"); };
  function setActiveNavigation(sectionId) {
    navLinks.forEach((link) => {
      if (link.hash === "#" + sectionId) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  });
  navLinks.forEach((link) => link.addEventListener("click", () => { closeMenu(); setActiveNavigation(link.hash.slice(1)); }));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") { closeMenu(); menuButton.focus(); }
  });
  document.documentElement.classList.add("js-ready");
  setActiveNavigation(window.location.hash.slice(1));
  window.addEventListener("hashchange", () => setActiveNavigation(window.location.hash.slice(1)));
  if ("IntersectionObserver" in window) {
    const sections = navLinks.map((link) => $(link.hash.slice(1))).filter(Boolean);
    const visibleSections = new Set();
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visibleSections.add(entry.target.id);
        else visibleSections.delete(entry.target.id);
      });
      const currentSection = sections.filter((section) => visibleSections.has(section.id)).pop();
      setActiveNavigation(currentSection ? currentSection.id : "");
    }, { rootMargin: "-15% 0px -55% 0px", threshold: 0 });
    sections.forEach((section) => sectionObserver.observe(section));
  }

  const applications = {
    logistica: {
      kicker: "Logística e armazém", title: "Cada coisa no seu lugar.\nCada acessório no sítio certo.",
      examples: ["Suportes para leitores e acessórios de posto.", "Separadores e organizadores para pequenas peças.", "Identificação física e encaixes de posicionamento."],
      note: "Começamos pelas medidas, pelo modo de fixação e pela utilização prevista.",
      checklist: ["Medidas do equipamento e espaço disponível.", "Como será fixado e removido no posto.", "Frequência de uso e condições do armazém."],
      visual: "Separadores e suportes · ilustração", service: "Organização ou gabarito"
    },
    manutencao: {
      kicker: "Manutenção e oficina", title: "Quando a peça que falta\npede uma nova solução.",
      examples: ["Botões, tampas e pequenos componentes não críticos.", "Suportes para ferramentas e acessórios de bancada.", "Adaptadores e gabaritos simples para testar um encaixe."],
      note: "A função, os esforços, a temperatura e o encaixe determinam se a impressão 3D é adequada.",
      checklist: ["Fotografias da peça e da zona de encaixe.", "Carga, temperatura e contacto com água ou produtos químicos.", "Quantidade, pontos de fixação e o que falhou no uso."],
      visual: "Suporte com reforço e pontos de fixação · ilustração", service: "Peça de reposição"
    },
    ideias: {
      kicker: "Ideias e produtos", title: "Uma ideia no papel.\nUma forma para experimentar.",
      examples: ["Protótipos para estudar a forma e a montagem.", "Produtos personalizados e acessórios à medida.", "Pequenas séries após aprovação da proposta e de eventuais testes."],
      note: "Modelação, material, quantidade e testes são definidos a partir do pedido.",
      checklist: ["Função pretendida e esboço ou referência.", "Dimensões principais e o que precisa de testar.", "Quantidade e personalização prevista."],
      visual: "Estudo de um encaixe em peças separadas · ilustração", service: "Protótipo ou pequena série"
    }
  };
  const tabs = [...document.querySelectorAll("[data-application]")];
  function activateApplication(key, focus = false) {
    if (!applications[key]) return;
    application = key;
    const content = applications[key];
    tabs.forEach((tab) => {
      const selected = tab.dataset.application === key;
      tab.setAttribute("aria-selected", String(selected)); tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    });
    $("application-panel").setAttribute("aria-labelledby", "tab-" + key);
    $("application-kicker").textContent = t(content.kicker);
    $("application-title").replaceChildren(...content.title.split("\n").flatMap((line, index) => index ? [document.createElement("br"), document.createTextNode(t(line))] : [document.createTextNode(t(line))]));
    for (const [id, items] of [["application-examples", content.examples], ["application-checklist", content.checklist]]) {
      $(id).replaceChildren(...items.map((item) => { const li = document.createElement("li"); li.textContent = t(item); return li; }));
    }
    $("application-note").textContent = t(content.note);
    $("application-visual-label").textContent = t(content.visual);
    document.querySelectorAll("[data-application-visual]").forEach((visual) => visual.toggleAttribute("hidden", visual.dataset.applicationVisual !== key));
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateApplication(tab.dataset.application));
    tab.addEventListener("keydown", (event) => {
      let next;
      if (["ArrowRight", "ArrowDown"].includes(event.key)) next = (index + 1) % tabs.length;
      if (["ArrowLeft", "ArrowUp"].includes(event.key)) next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      if (next !== undefined) { event.preventDefault(); activateApplication(tabs[next].dataset.application, true); }
    });
  });
  function prepareService(service) {
    $("request-service").value = service;
    renderModeCopy();
    $("pedido").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    $("request-application").focus({ preventScroll: true });
    status("Tipo de pedido selecionado. Descreva a aplicação para preparar o resumo.");
  }
  document.querySelectorAll("[data-service]").forEach((button) => button.addEventListener("click", () => prepareService(button.dataset.service)));
  $("application-request").addEventListener("click", () => prepareService(applications[application].service));

  const form = $("request-form");
  const field = (name) => form.elements.namedItem(name).value.trim();
  const endpoint = typeof config.formspree?.endpoint === "string" ? config.formspree.endpoint.trim() : "";
  const liveReady = config.mode === "live" && /^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/.test(endpoint) && typeof window.PrimeiraCamadaFormspree?.send === "function";
  const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
  const configuredAutomationEndpoint = isLocalHost ? config.automation?.localEndpoint : config.automation?.publicEndpoint;
  const automationEndpoint = typeof configuredAutomationEndpoint === "string" ? configuredAutomationEndpoint.trim() : "";
  const automationReady = config.automation?.mode === "auto" && automationEndpoint.startsWith("/") && typeof window.PrimeiraCamadaAutomation?.send === "function";
  const isLithophane = () => field("service") === "Luminária personalizada com 5 fotografias — €59,90";
  const useAutomation = () => automationReady && isLithophane();
  function requestId() {
    if (localRequestId) return localRequestId;
    if (crypto.randomUUID) localRequestId = crypto.randomUUID().replaceAll("-", "");
    else { const bytes = crypto.getRandomValues(new Uint8Array(16)); localRequestId = [...bytes].map((n) => n.toString(16).padStart(2, "0")).join(""); }
    return localRequestId;
  }
  function updateValidityMessages() {
    [...form.elements].forEach((element) => { if (typeof element.setCustomValidity === "function") element.setCustomValidity(""); });
    if (!field("application")) $("request-application").setCustomValidity(t("Preencha este campo para continuar."));
    const quantity = Number(field("quantity"));
    const maximum = useAutomation() ? 10 : 100000;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > maximum || !field("quantity")) $("request-quantity").setCustomValidity(t(`Indique uma quantidade inteira entre 1 e ${maximum}.`));
    const email = field("email");
    if (liveReady && !useAutomation() && !email) $("request-email").setCustomValidity(t("Indique um email válido para receber a resposta."));
    else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) $("request-email").setCustomValidity(t("Introduza um email válido ou deixe este campo vazio."));
    [...form.elements].forEach((element) => {
      if (element.validity?.tooLong) element.setCustomValidity(t("O texto ultrapassa o limite deste campo."));
    });
  }
  function validateForm() { updateValidityMessages(); return form.reportValidity(); }
  form.addEventListener("input", (event) => {
    if (typeof event.target.setCustomValidity === "function") event.target.setCustomValidity("");
    if (!lastSummaryData || $("summary-panel").hidden) return;
    if (summaryEdited) {
      status("Os campos mudaram, mas o resumo editado foi preservado. Reveja o texto ou gere um novo resumo antes de enviar.");
      return;
    }
    lastSummaryData = snapshotRequest();
    renderSummary(lastSummaryData);
    status("Resumo atualizado com as alterações feitas no pedido.");
  });
  function snapshotRequest() {
    return {
      service: field("service"), name: field("name"), company: field("company"), email: field("email"),
      quantity: field("quantity"), application: field("application"), dimensions: field("dimensions"),
      environment: field("environment"), postal_code: field("postal_code"), desired_date: field("desired_date"),
      notes: field("notes"), files: [...$("request-files").files].map((file) => file.name), request_id: requestId()
    };
  }
  function renderSummary(data) {
    const lines = [
      t("PRIMEIRA CAMADA — PEDIDO PARA ANÁLISE"),
      t(deliveryAccepted ? "Referência local do pedido aceite pelo serviço. Não é uma confirmação de encomenda." : deliveryAttempted ? "Envio sem confirmação de receção. Confirme antes de repetir." : "Rascunho local. Não enviado; não é uma encomenda nem um orçamento."), "",
      t("Tipo de pedido:") + " " + t(data.service),
      t("Nome:") + " " + (data.name || t("Por indicar")),
      t("Empresa:") + " " + (data.company || t("Não indicada")),
      t("Email:") + " " + (data.email || t("Por indicar")),
      t("Código postal:") + " " + (data.postal_code || t("Por indicar")),
      t("Data desejada:") + " " + (data.desired_date || t("Por indicar")),
      t("Quantidade de referência:") + " " + data.quantity, "",
      t("NECESSIDADE / APLICAÇÃO"), data.application, "",
      t("MEDIDAS E ENCAIXES"), data.dimensions || t("Por confirmar"), "",
      t("CONDIÇÕES DE UTILIZAÇÃO"), data.environment || t("Por confirmar"), "",
      t("REFERÊNCIAS"), data.files.length ? data.files.map((file) => "• " + file).join("\n") : t("Sem ficheiros selecionados."),
      t("Os ficheiros não foram enviados. Os nomes acima são apenas uma referência."), "",
      t("OUTRAS INFORMAÇÕES"), data.notes || t("Sem observações adicionais."), "",
      t("A proposta dependerá da análise de viabilidade, material, modelação, quantidade e testes necessários.")
    ];
    $("request-summary").value = lines.join("\n");
    $("summary-panel").hidden = false;
  }
  function updateDeliveryLabel() { $("summary-delivery").textContent = t(submissionInProgress ? "A enviar…" : deliveryAccepted ? "Pedido aceite pelo serviço" : deliveryAttempted ? "Receção não confirmada" : "Não enviado"); }
  function generateSummary() {
    if (!validateForm()) return;
    lastSummaryData = snapshotRequest(); summaryEdited = false; deliveryAccepted = false; deliveryAttempted = false;
    renderSummary(lastSummaryData); updateDeliveryLabel();
    status("Resumo criado neste dispositivo. Pode copiar ou guardar este rascunho.");
    $("request-summary").focus({ preventScroll: true });
    $("summary-panel").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); generateSummary(); });
  $("generate-summary").addEventListener("click", generateSummary);
  $("request-summary").addEventListener("input", () => { summaryEdited = true; });
  $("clear-request").addEventListener("click", () => {
    form.reset(); $("request-summary").value = ""; $("summary-panel").hidden = true;
    lastSummaryData = null; summaryEdited = false; deliveryAccepted = false; deliveryAttempted = false; localRequestId = "";
    [...form.elements].forEach((element) => { if (typeof element.setCustomValidity === "function") element.setCustomValidity(""); });
    updateDeliveryLabel(); status("Campos e resumo limpos neste dispositivo.");
  });
  $("copy-summary").addEventListener("click", async () => {
    const summary = $("request-summary");
    if (!summary.value.trim()) { status("Escreva ou gere um resumo antes de o copiar."); return; }
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error("clipboard-unavailable");
      await navigator.clipboard.writeText(summary.value); status("Resumo copiado para a área de transferência.");
    } catch {
      summary.focus(); summary.select(); status("O navegador não permitiu a cópia automática. O texto está selecionado: use Ctrl+C ou a opção Copiar.");
    }
  });
  $("download-summary").addEventListener("click", () => {
    const value = $("request-summary").value;
    if (!value.trim()) { status("Escreva ou gere um resumo antes de o guardar."); return; }
    const blob = new Blob(["\uFEFF" + value], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url;
    link.download = language === "en" ? "primeira-camada-request.txt" : "primeira-camada-pedido.txt";
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    status("Foi solicitado ao navegador que guardasse o resumo TXT.");
  });

  async function sendRequest() {
    const localMode = useAutomation();
    if (!localMode && !liveReady) { status("O canal de envio ainda não está configurado."); return; }
    if (submissionInProgress || !validateForm()) return;
    const data = snapshotRequest();
    if (data.files.length > 10) { status("Para enviar, selecione até 10 ficheiros de referência. Só os nomes serão enviados."); return; }
    lastSummaryData = data;
    deliveryAccepted = false; deliveryAttempted = true; submissionInProgress = true;
    if (!summaryEdited) renderSummary(data);
    updateDeliveryLabel();
    const controls = [...form.querySelectorAll("input,textarea,select,button")].map((element) => ({ element, disabled: element.disabled }));
    controls.forEach(({ element }) => { element.disabled = true; });
    $("send-request").textContent = t("A enviar…"); status("A enviar…");
    let result;
    try {
      const payload = {
          name: data.name, company: data.company, email: data.email, application: data.application,
          service: data.service, quantity: Number(data.quantity), dimensions: data.dimensions,
          environment: data.environment, postal_code: data.postal_code, desired_date: data.desired_date,
          notes: data.notes, request_summary: $("request-summary").value.trim(),
          language, reference_files: data.files,
          _gotcha: field("_gotcha")
      };
      result = localMode
        ? await window.PrimeiraCamadaAutomation.send({ endpoint: automationEndpoint, timeoutMs: config.automation.timeoutMs, payload: { ...payload, request_id: data.request_id, review_only: true } })
        : await window.PrimeiraCamadaFormspree.send({ endpoint, timeoutMs: config.formspree.timeoutMs, payload: { ...payload, _subject: "Primeira Camada — pedido de análise" } });
    } catch { result = { ok: false, kind: "network", fieldErrors: [] }; }
    finally {
      submissionInProgress = false; controls.forEach(({ element, disabled }) => { element.disabled = disabled; });
      $("send-request").textContent = t("Enviar pedido");
    }
    if (result.ok) {
      deliveryAccepted = true; updateDeliveryLabel();
      if (!summaryEdited) renderSummary(data);
      status(localMode ? `Pedido ${result.data.request_reference.slice(0, 8)} aceite para revisão. Nenhuma produção foi iniciada.` : "O pedido foi aceite pelo serviço. A produção só avança após proposta e aprovação.");
      return;
    }
    updateDeliveryLabel();
    if (!summaryEdited) renderSummary(data);
    const errors = {
      validation: "Reveja os campos do pedido antes de enviar.",
      configuration: "O canal de envio ainda não está configurado.",
      invalid_endpoint: "O canal de envio ainda não está configurado.",
      rate_limit: "Aguarde um momento antes de voltar a tentar.",
      busy: "Aguarde um momento antes de voltar a tentar.",
      spam_rejected: "O pedido não foi enviado. Reveja os dados ou tente outro canal."
      ,conflict: "Esta referência local já pertence a outro pedido. Limpe o formulário e tente novamente."
      ,timeout: "O serviço local demorou a responder. Confirme o estado antes de repetir."
    };
    status(errors[result.kind] || "Não foi possível confirmar o envio. Confirme antes de repetir.");
    if (result.kind === "validation") {
      const error = (result.fieldErrors || []).find((item) => item.field && form.elements.namedItem(item.field));
      const target = error && form.elements.namedItem(error.field);
      if (typeof target?.focus === "function") target.focus();
    }
  }
  $("send-request").addEventListener("click", sendRequest);

  function renderModeCopy() {
    const localMode = useAutomation();
    $("send-request").hidden = !(localMode || liveReady);
    $("request-email").required = liveReady && !localMode;
    const emailLabel = document.querySelector("label[for='request-email']");
    emailLabel.firstChild.nodeValue = t(liveReady ? "Email para resposta" : "Email para o resumo") + " ";
    emailLabel.querySelector("span").textContent = t(liveReady ? "(obrigatório)" : "(opcional)");
    const notice = document.querySelector(".preview-notice");
    const faq = document.querySelector(".faq-list details:last-child");
    if (localMode) {
      $("send-request").textContent = t("Enviar para revisão");
      notice.textContent = t(isLocalHost ? "O pedido da luminária entra na fila local para revisão humana. Fotografias, pagamento e produção não são iniciados." : "O pedido da luminária é guardado com segurança para revisão humana. Fotografias, pagamento e produção não são iniciados.");
      faq.querySelector("summary").textContent = t("Como é analisado o pedido da luminária?");
      faq.querySelector("p").textContent = t("Os dados escritos entram na automação local. Só os nomes dos ficheiros são registados; envie as cinco fotografias depois da revisão inicial.");
      document.querySelector(".footer-bottom p:last-child").textContent = t("Pedido sujeito a análise e aprovação. O envio não confirma preço final, pagamento ou produção.");
    } else if (liveReady) {
      notice.textContent = t("Ao enviar, os dados do pedido seguem para a Primeira Camada através do Formspree. Os ficheiros selecionados não são enviados.");
      faq.querySelector("summary").textContent = t("Como são enviados os pedidos?");
      faq.querySelector("p").textContent = t("O formulário envia os dados escritos através do Formspree. A receção do pedido não confirma viabilidade, preço ou prazo. Os ficheiros selecionados não são enviados.");
      document.querySelector(".footer-bottom p:last-child").textContent = t("Pedido sujeito a análise e aprovação. O envio não confirma preço, produção ou reserva.");
    } else if (typeof config.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email)) {
      const strong = document.createElement("strong"); strong.textContent = t("Pré-visualização:") + " ";
      notice.replaceChildren(strong, document.createTextNode(t("prepare o resumo e escolha email ou WhatsApp. O envio é concluído por si; junte fotografias e ficheiros na aplicação escolhida.")));
      faq.querySelector("summary").textContent = t("Como posso enviar o meu pedido?");
      faq.querySelector("p").textContent = t("Preencha o formulário, reveja o resumo e escolha email ou WhatsApp. Pode também copiar o resumo ou guardar o TXT. Reveja e envie na aplicação escolhida; junte fotografias e ficheiros na conversa ou no email.");
    } else {
      notice.textContent = t("O canal de envio ainda não está configurado.");
    }
    if (!localMode) $("send-request").textContent = t(submissionInProgress ? "A enviar…" : "Enviar pedido");
  }
  function setLanguage(next, updateUrl = true) {
    language = next === "en" ? "en" : "pt";
    staticText.forEach((record) => { record.node.nodeValue = record.original.replace(record.source, t(record.source)); });
    staticAttributes.forEach(({ element, attribute, source }) => element.setAttribute(attribute, t(source)));
    document.documentElement.lang = language === "en" ? "en" : "pt-PT";
    document.querySelectorAll("[data-language]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.language === language)));
    activateApplication(application); renderModeCopy(); updateDeliveryLabel();
    if (lastSummaryData && !summaryEdited) renderSummary(lastSummaryData);
    if (currentStatus) $("form-status").textContent = t(currentStatus);
    if (summaryEdited) status("O texto do resumo foi preservado como o escreveu. Pode gerar um novo resumo no idioma selecionado.");
    updateValidityMessages();
    if (updateUrl) {
      try {
        const url = new URL(window.location.href); url.searchParams.set("lang", language);
        window.history.replaceState(null, "", url);
      } catch { /* Em ficheiros locais, a preferência pode ficar apenas nesta página. */ }
    }
  }
  document.querySelectorAll("[data-language]").forEach((button) => button.addEventListener("click", () => setLanguage(button.dataset.language)));
  $("request-service").addEventListener("change", renderModeCopy);
  $("footer-year").textContent = String(new Date().getFullYear());
  const container = $("verified-contacts");
  if (typeof config.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email)) {
    const a = document.createElement("a"); a.href = "mailto:" + encodeURIComponent(config.email); a.textContent = config.email; container.append(a); container.hidden = false;
  }
  if (typeof config.phone === "string" && /^\+?[\d\s()-]{7,24}$/.test(config.phone)) {
    const p = document.createElement("p"); const a = document.createElement("a");
    a.href = "tel:" + config.phone.replace(/[^\d+]/g, ""); a.textContent = config.phone;
    p.append(a); container.append(p); container.hidden = false;
  }
  setLanguage(language, false);
})();
