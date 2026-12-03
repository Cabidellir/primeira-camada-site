"use strict";
(() => {
  // No endpoint or account is embedded here. The reviewed site config owns activation.
  const fields = Object.freeze({
    name: 150,
    company: 200,
    email: 254,
    application: 3000,
    service: 150,
    dimensions: 500,
    environment: 700,
    notes: 2000,
    request_summary: 12000,
    _subject: 200,
    _gotcha: 200
  });
  const allowed = new Set([...Object.keys(fields), "quantity", "language", "reference_files"]);
  const inFlight = new Set();
  const result = (ok, status, kind, fieldErrors = []) => ({ ok, status, kind, fieldErrors });
  const invalidField = (field, code) => ({ field, code, message: "" });

  function validateEndpoint(value) {
    if (typeof value !== "string" || value !== value.trim()) return null;
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.hostname !== "formspree.io" || url.port ||
          url.username || url.password || url.search || url.hash ||
          !/^\/f\/[A-Za-z0-9]{4,64}$/.test(url.pathname)) return null;
      return url.origin + url.pathname;
    } catch {
      return null;
    }
  }

  function validatePayload(value) {
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
      return { errors: [invalidField(null, "invalid_payload")] };
    }
    const errors = [];
    const payload = {};
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowed.has(key)) {
        errors.push(invalidField(null, "unknown_field"));
      }
    }
    for (const [field, limit] of Object.entries(fields)) {
      if (!Object.hasOwn(value, field)) continue;
      if (typeof value[field] !== "string") {
        errors.push(invalidField(field, "invalid_type"));
        continue;
      }
      const text = value[field].trim();
      if (text.length > limit || /\u0000/.test(text)) errors.push(invalidField(field, "invalid_length"));
      else payload[field] = text;
    }
    for (const field of ["application", "service"]) {
      if (!payload[field]) errors.push(invalidField(field, "required"));
    }
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      errors.push(invalidField("email", "invalid_email"));
    }
    if (!Number.isSafeInteger(value.quantity) || value.quantity < 1 || value.quantity > 100000) {
      errors.push(invalidField("quantity", "invalid_quantity"));
    } else payload.quantity = value.quantity;
    if (Object.hasOwn(value, "language")) {
      if (!["pt", "pt-PT", "en"].includes(value.language)) errors.push(invalidField("language", "invalid_language"));
      else payload.language = value.language === "pt-PT" ? "pt" : value.language;
    } else payload.language = "pt";
    if (Object.hasOwn(value, "reference_files")) {
      if (!Array.isArray(value.reference_files) || value.reference_files.length > 10 ||
          value.reference_files.some((name) => typeof name !== "string" || !name.trim() ||
            name.length > 255 || /[\\/\u0000]/.test(name))) {
        errors.push(invalidField("reference_files", "invalid_file_names"));
      } else payload.reference_files = value.reference_files.map((name) => name.trim());
    }
    return { payload, errors };
  }

  function providerErrors(body) {
    if (!body || !Array.isArray(body.errors)) return [];
    // Values remain plain text. Consumers must not insert provider text as HTML.
    return body.errors.slice(0, 20).map((error) => ({
      field: typeof error?.field === "string" && allowed.has(error.field) ? error.field : null,
      code: typeof error?.code === "string" ? error.code.slice(0, 100) : "provider_validation",
      message: typeof error?.message === "string" ? error.message.slice(0, 300) : ""
    }));
  }

  async function send(options = {}) {
    try {
      if (!options || typeof options !== "object") return result(false, 0, "configuration");
      const endpoint = validateEndpoint(options.endpoint);
      if (!endpoint) return result(false, 0, "invalid_endpoint");
      const checked = validatePayload(options.payload);
      if (checked.errors.length) return result(false, 0, "validation", checked.errors);
      if (checked.payload._gotcha) return result(false, 0, "spam_rejected");
      const fetchImpl = options.fetchImpl === undefined ? window.fetch?.bind(window) : options.fetchImpl;
      const timeoutMs = options.timeoutMs === undefined ? 15000 : options.timeoutMs;
      if (typeof fetchImpl !== "function" || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) {
        return result(false, 0, "configuration");
      }
      if (inFlight.has(endpoint)) return result(false, 0, "busy");
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      inFlight.add(endpoint);
      let timer;
      let timedOut = false;
      const expired = Symbol("request-timeout");
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          controller?.abort();
          reject(expired);
        }, timeoutMs);
      });
      const request = (async () => {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(checked.payload),
          signal: controller?.signal,
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
          referrerPolicy: "no-referrer"
        });
        const status = response?.status;
        if (!Number.isInteger(status) || status < 100 || status > 599 || typeof response?.json !== "function") {
          return result(false, 0, "invalid_response");
        }
        let body;
        try { body = await response.json(); }
        catch { body = null; }
        const errors = providerErrors(body);
        if (status === 429) return result(false, status, "rate_limit", errors);
        if (status === 400 || status === 422) return result(false, status, "validation", errors);
        if (status < 200 || status >= 300) return result(false, status, "provider_error", errors);
        if (!body || typeof body !== "object" || Array.isArray(body) || errors.length ||
            body.ok === false || body.success === false ||
            (body.ok !== true && body.success !== true)) {
          return result(false, status, "invalid_response", errors);
        }
        return result(true, status, "success");
      })();
      try {
        return await Promise.race([request, timeout]);
      } catch (error) {
        return result(false, 0, timedOut || error === expired || error?.name === "AbortError" ? "timeout" : "network");
      } finally {
        clearTimeout(timer);
        inFlight.delete(endpoint);
      }
    } catch {
      // Bad options, accessors or unsupported browser APIs must not escape to the form UI.
      return result(false, 0, "configuration");
    }
  }

  window.PrimeiraCamadaFormspree = Object.freeze({ send });
})();
