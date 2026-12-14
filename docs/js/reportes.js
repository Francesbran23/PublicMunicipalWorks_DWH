(function () {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const message = $("#report-message");

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }
  function money(value) {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(Number(value) || 0);
  }
  function request(path, options = {}) {
    if (!window.StaticBackend) throw new Error("El módulo de demostración no se cargó.");
    return window.StaticBackend.request(path, options);
  }
  function setMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("is-error", isError);
  }
  async function loadSummary() {
    const { data } = await request("/api/public/resumen");
    const indicators = [
      ["Obras registradas", data.obrasActivas],
      ["Completadas", data.obrasCompletadas],
      ["Retrasadas", data.obrasRetrasadas],
      ["Avance físico promedio", `${data.avancePromedio}%`],
      ["Avance financiero promedio", `${data.avanceFinancieroPromedio}%`],
      ["Presupuesto asignado", money(data.presupuestoAsignado)],
      ["Monto ejercido", money(data.montoEjercido)],
      ["Saldo pendiente", money(data.saldoPendiente)],
    ];
    $("#kpi-grid").innerHTML = indicators.map(([label, value]) => `<article class="kpi-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join("");
    $("#region-budget").innerHTML = (data.presupuestoPorRegion || []).map((row) => `<tr><td>${escapeHtml(row.comunidad)}</td><td>${money(row.total)}</td></tr>`).join("") || '<tr><td colspan="2">No hay datos de presupuesto por región.</td></tr>';
  }
  async function loadRegions() {
    const { data } = await request("/api/public/regiones");
    const select = $("#region-filter");
    for (const region of data || []) {
      const option = document.createElement("option");
      option.value = region.id;
      option.textContent = `${region.comunidad} — ${region.barrio}`;
      select.append(option);
    }
  }
  function renderWorks(works) {
    $("#work-results").innerHTML = works.map((work) => `<tr><td><strong>${escapeHtml(work.nombre)}</strong><br>${escapeHtml(work.id)}</td><td>${escapeHtml(work.regionComunidad)} · ${escapeHtml(work.regionBarrio)}</td><td>${escapeHtml(work.etapa ?? "—")}</td><td>${escapeHtml(work.status)}</td><td>${escapeHtml(work.avanceFisico)}%</td><td>${escapeHtml(work.avanceFinanciero)}%</td><td>${money(work.presupuestoTotal)}</td><td>${escapeHtml(work.supervisorNombre || "—")}</td></tr>`).join("") || '<tr><td colspan="8">No se encontraron obras para esos filtros.</td></tr>';
    $("#work-count").textContent = `${works.length} obra(s)`;
  }
  async function loadWorks(event) {
    if (event) event.preventDefault();
    const params = new URLSearchParams(new FormData($("#work-filters")));
    for (const [key, value] of [...params.entries()]) if (!value) params.delete(key);
    const suffix = params.toString() ? `?${params}` : "";
    const { data } = await request(`/api/public/obras${suffix}`);
    renderWorks(data || []);
  }
  async function loadAlerts() {
    const { data } = await request("/api/analitica/anomalias");
    const rows = (data || []).filter((row) => row.es_anomalia);
    $("#alerts-list").innerHTML = rows.slice(0, 20).map((row) => `<article class="alert-card"><strong>${escapeHtml(row.obra_id)} · ${escapeHtml(row.nombre_obra)}</strong><div>Retraso: ${escapeHtml(row.dias_retraso)} días; avance físico: ${escapeHtml(row.avance_fisico_acumulado)}%; financiero: ${escapeHtml(row.avance_presup_acumulado)}%.</div><div>Reglas: ${[row.c1_desviacion_costo && "desviación de costo", row.c2_retraso && "retraso > 120 días", row.c3_inconsistencia && "desfase físico-financiero"].filter(Boolean).map(escapeHtml).join(", ")}</div></article>`).join("") || '<p class="empty-state">No se encontraron anomalías en los registros consultados.</p>';
  }
  async function loadStaffFeedback() {
    const role = (localStorage.getItem("user_role") || "").toLowerCase();
    const userId = localStorage.getItem("user_id");
    if (!userId || !["director", "supervisor", "secretario"].includes(role)) return;
    const { data } = await request("/api/observaciones");
    $("#staff-feedback").hidden = false;
    $("#feedback-list").innerHTML = (data || []).map((item) => `<article class="feedback-card" data-observation="${escapeHtml(item.id)}"><div><strong>${escapeHtml(item.obraNombre)}</strong> · ${escapeHtml(item.categoria)} · ${escapeHtml(item.estado)}</div><p>${escapeHtml(item.comentario)}</p><p>${item.respuesta ? `<strong>Respuesta:</strong> ${escapeHtml(item.respuesta)}` : ""}</p><div class="feedback-card__actions"><select aria-label="Estado de seguimiento">${["RECIBIDO", "EN_REVISION", "RESPONDIDO", "CERRADO"].map((status) => `<option value="${status}" ${status === item.estado ? "selected" : ""}>${status.replace("_", " ")}</option>`).join("")}</select><textarea rows="2" maxlength="2000" aria-label="Respuesta municipal">${escapeHtml(item.respuesta)}</textarea><button type="button" data-action="reply">Guardar seguimiento</button><span role="status"></span></div></article>`).join("") || '<p class="empty-state">No hay observaciones registradas.</p>';
  }
  async function downloadCsv(key) {
    const response = await request(`/api/analitica/${encodeURIComponent(key)}/export.csv`);
    const { filename, rows } = response.data;
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
  document.addEventListener("DOMContentLoaded", async () => {
    $("#print-report").addEventListener("click", () => window.print());
    $("#work-filters").addEventListener("submit", (event) => loadWorks(event).catch((error) => setMessage(error.message, true)));
    $("#work-filters").addEventListener("reset", () => setTimeout(() => loadWorks().catch((error) => setMessage(error.message, true)), 0));
    document.querySelectorAll("[data-export]").forEach((button) => button.addEventListener("click", () => downloadCsv(button.dataset.export).then(() => setMessage("Descarga CSV iniciada.")).catch((error) => setMessage(error.message, true))));
    $("#feedback-list").addEventListener("click", async (event) => {
      const button = event.target.closest('[data-action="reply"]');
      if (!button) return;
      const card = button.closest("[data-observation]");
      const status = card.querySelector("select").value;
      const respuesta = card.querySelector("textarea").value.trim();
      const statusNode = card.querySelector('[role="status"]');
      try {
        await request(`/api/observaciones/${encodeURIComponent(card.dataset.observation)}/seguimiento`, { method: "PATCH", body: { estado: status, respuesta } });
        statusNode.textContent = "Seguimiento actualizado.";
        await loadStaffFeedback();
      } catch (error) { statusNode.textContent = error.message; }
    });
    const jobs = [loadSummary, loadRegions, loadWorks, loadAlerts, loadStaffFeedback];
    const failures = [];
    for (const job of jobs) {
      try { await job(); } catch (error) { failures.push(error.message); }
    }
    setMessage(failures.length ? `Algunas secciones no cargaron: ${failures.join(" | ")}` : "Datos actualizados.", failures.length > 0);
  });
})();
