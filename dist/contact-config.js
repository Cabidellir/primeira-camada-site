/* Contacto comercial indicado pelo proprietário; formulário automático por ativar. */
window.PRIMEIRA_CAMADA_CONFIG = Object.freeze({
  mode: "local-review",
  email: "primeiracamadapt@gmail.com",
  phone: "",
  whatsapp: "+351938944868",
  automation: Object.freeze({
    mode: "auto",
    localEndpoint: "/intake/lithophane",
    publicEndpoint: "/api/intake/lithophane",
    timeoutMs: 15000
  }),
  formspree: Object.freeze({
    endpoint: "",
    timeoutMs: 15000
  })
});
