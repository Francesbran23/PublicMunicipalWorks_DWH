(function () {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const message = $("#report-message");
  const staffRoles = new Set(["director", "supervisor", "secretario"]);

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }

  async function getJson(path, options = {}) {
    const response = await fetch(path, options);
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`El servidor devolvió una respuesta inválida (HTTP ${response.status}).`);
    }
    if (!response.ok || payload.success === false) {
      throw new Error(payload.message || `La solicitud falló (HTTP ${response.status}).`);
    }
    return payload;
  }

  function money(value) {
    return new Intl.NumberFormat("es-MX", {
      style: "currency", currency: "MXN", maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  function setMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("is-error", isError);
  }

  function renderSummary(data) {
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
    $("#kpi-grid").innerHTML = indicators.map(([label, value]) => `
      <article class="kpi-card"><span>${escapeHtml(label)}</span>
        <strong>${escapeHtml(value)}</strong></article>`).join("");
    $("#region-budget").innerHTML = (data.presupuestoPorRegion || []).map((row) => `
      <tr><td>${escapeHtml(row.comunidad)}</td><td>${money(row.total)}</td></tr>
    `).join("") || '<tr><td colspan="2">No hay datos de presupuesto por región.</td></tr>';
  }

  async function loadSummary() {
    const response = await getJson("/api/public/resumen");
    renderSummary(response.data);
  }

  async function loadRegions() {
    const response = await getJson("/api/public/regiones");
    const select = $("#region-filter");
    for (const region of response.data || []) {
      const option = document.createElement("option");
      option.value = region.id;
      option.textContent = `${region.comunidad} — ${region.barrio}`;
      select.append(option);
    }
  }

  function renderWorks(works) {
    const tbody = $("#work-results");
    tbody.innerHTML = works.map((work) => `
      <tr>
        <td><strong>${escapeHtml(work.nombre)}</strong><br>${escapeHtml(work.id)}</td>
        <td>${escapeHtml(work.regionComunidad)} · ${escapeHtml(work.regionBarrio)}</td>
        <td>${escapeHtml(work.etapa ?? "—")}</td>
        <td>${escapeHtml(work.status)}</td>
        <td>${escapeHtml(work.avanceFisico)}%</td>
        <td>${escapeHtml(work.avanceFinanciero)}%</td>
        <td>${money(work.presupuestoTotal)}</td>
        <td>${escapeHtml(work.supervisorNombre || "—")}</td>
      </tr>`).join("") || '<tr><td colspan="8">No se encontraron obras para esos filtros.</td></tr>';
    $("#work-count").textContent = `${works.length} obra(s)`;

    const stage = $("#stage-filter");
    const selected = stage.value;
    const stages = [...new Set(works.map((work) => work.etapa).filter((value) => value !== null))].sort();
    stage.innerHTML = '<option value="">Todas</option>' + stages.map((value) =>
      `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`
    ).join("");
    stage.value = selected;
  }

  async function loadWorks(event) {
    if (event) event.preventDefault();
    const params = new URLSearchParams(new FormData($("#work-filters")));
    for (const [key, value] of [...params.entries()]) {
      if (!value) params.delete(key);
    }
    const suffix = params.toString() ? `?${params}` : "";
    const response = await getJson(`/api/public/obras${suffix}`);
    renderWorks(response.data || []);
  }

  async function loadAlerts() {
    const response = await getJson("/api/analitica/anomalias?limite=500");
    const rows = (response.data || []).filter((row) => row.es_anomalia);
    $("#alerts-list").innerHTML = rows.slice(0, 20).map((row) => `
      <article class="alert-card">
        <strong>${escapeHtml(row.obra_id)} · ${escapeHtml(row.nombre_obra)}</strong>
        <div>Retraso: ${escapeHtml(row.dias_retraso)} días;
          avance físico: ${escapeHtml(row.avance_fisico_acumulado)}%;
          financiero: ${escapeHtml(row.avance_presup_acumulado)}%.</div>
        <div>Reglas: ${[
          row.c1_desviacion_costo && "desviación de costo",
          row.c2_retraso && "retraso > 120 días",
          row.c3_inconsistencia && "desfase físico-financiero",
        ].filter(Boolean).map(escapeHtml).join(", ")}</div>
      </article>`).join("") || '<p class="empty-state">No se encontraron anomalías en los registros consultados.</p>';
  }

  function staffHeaders(json = false) {
    const headers = {
      "X-User-Id": localStorage.getItem("user_id") || "",
      "X-User-Role": localStorage.getItem("user_role") || "",
    };
    if (json) headers["Content-Type"] = "application/json";
    return headers;
  }

  function renderFeedback(rows) {
    $("#feedback-list").innerHTML = rows.map((item) => `
      <article class="feedback-card" data-observation="${escapeHtml(item.id)}">
        <div><strong>${escapeHtml(item.obraNombre || item.obraId || "Obra")}</strong>
          · ${escapeHtml(item.categoria)} · ${escapeHtml(item.estado)}</div>
        <p>${escapeHtml(item.comentario)}</p>
        ${item.respuesta ? `<p><strong>Respuesta anterior:</strong> ${escapeHtml(item.respuesta)}</p>` : ""}
        <div class="feedback-card__actions">
          <select aria-label="Estado de seguimiento">
            ${["RECIBIDO", "EN_REVISION", "RESPONDIDO", "CERRADO"].map((status) =>
              `<option value="${status}" ${status === item.estado ? "selected" : ""}>${status.replace("_", " ")}</option>`
            ).join("")}
          </select>
          <textarea rows="2" maxlength="2000" aria-label="Respuesta municipal"
            placeholder="Respuesta para la ciudadanía"></textarea>
          <button type="button" data-action="reply">Guardar seguimiento</button>
          <span role="status"></span>
        </div>
      </article>`).join("") || '<p class="empty-state">No hay observaciones registradas.</p>';
  }

  async function loadStaffFeedback() {
    const role = (localStorage.getItem("user_role") || "").toLowerCase();
    const userId = localStorage.getItem("user_id");
    const panel = $("#staff-feedback");
    if (!userId || !staffRoles.has(role)) return;
    panel.hidden = false;
    const response = await getJson("/api/observaciones?limite=100", {
      headers: staffHeaders(),
    });
    renderFeedback(response.data || []);
  }

  async function updateFeedback(event) {
    const button = event.target.closest('[data-action="reply"]');
    if (!button) return;
    const card = button.closest("[data-observation]");
    const [status, response] = card.querySelectorAll("select, textarea");
    const feedback = card.querySelector('[role="status"]');
    feedback.textContent = "Guardando…";
    try {
      await getJson(`/api/observaciones/${encodeURIComponent(card.dataset.observation)}/seguimiento`, {
        method: "PATCH",
        headers: staffHeaders(true),
        body: JSON.stringify({ estado: status.value, respuesta: response.value.trim() }),
      });
      feedback.textContent = "Seguimiento actualizado.";
      await loadStaffFeedback();
    } catch (error) {
      feedback.textContent = error.message;
    }
  }

  async function downloadCsv(key) {
    const response = await fetch(`/api/analitica/${encodeURIComponent(key)}/export.csv`);
    if (!response.ok) {
      let payload = {};
      try { payload = await response.json(); } catch { /* The response may be plain text. */ }
      throw new Error(payload.message || `No se pudo descargar el reporte (HTTP ${response.status}).`);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${key}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function start() {
    $("#work-filters").addEventListener("submit", (event) => {
      loadWorks(event).catch((error) => setMessage(error.message, true));
    });
    $("#work-filters").addEventListener("reset", () => {
      setTimeout(() => loadWorks().catch((error) => setMessage(error.message, true)), 0);
    });
    $("#print-report").addEventListener("click", () => window.print());
    document.querySelectorAll("[data-export]").forEach((button) => {
      button.addEventListener("click", () => {
        downloadCsv(button.dataset.export)
          .then(() => setMessage("Descarga CSV iniciada."))
          .catch((error) => setMessage(error.message, true));
      });
    });
    $("#feedback-list").addEventListener("click", (event) => {
      updateFeedback(event);
    });

    const jobs = [
      ["resumen", loadSummary],
      ["regiones", loadRegions],
      ["obras", loadWorks],
      ["alertas", loadAlerts],
      ["observaciones", loadStaffFeedback],
    ];
    const failures = [];
    for (const [name, job] of jobs) {
      try { await job(); }
      catch (error) { failures.push(`${name}: ${error.message}`); }
    }
    setMessage(failures.length ? `Algunas secciones no cargaron: ${failures.join(" | ")}` : "Datos actualizados.");
    if (failures.length) message.classList.add("is-error");
  }

  document.addEventListener("DOMContentLoaded", start);
})();
