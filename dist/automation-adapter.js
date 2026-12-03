"use strict";
window.PrimeiraCamadaAutomation = Object.freeze({
  async send({ endpoint, timeoutMs = 15000, payload }) {
    if (typeof endpoint !== "string" || !endpoint.startsWith("/")) return { ok: false, kind: "configuration" };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload), signal: controller.signal, credentials: "same-origin", redirect: "error" });
      let data = {}; try { data = await response.json(); } catch { /* resposta sem JSON */ }
      if (response.ok && data.accepted) return { ok: true, data };
      return { ok: false, kind: response.status === 409 ? "conflict" : response.status === 422 ? "validation" : response.status === 403 ? "configuration" : "network", fieldErrors: [] };
    } catch (error) { return { ok: false, kind: error.name === "AbortError" ? "timeout" : "network", fieldErrors: [] }; }
    finally { clearTimeout(timer); }
  }
});
