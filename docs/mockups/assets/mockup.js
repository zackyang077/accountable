// Shared sample records keep the three design directions directly comparable.
window.Mockup = (() => {
  const TODAY = "2026-12-07";
  const stages = [
    ["New", "#06D6A0", 10], ["Qualified", "#FFC145", 25], ["Proposal", "#F78C6B", 50],
    ["Negotiation", "#118AB2", 75], ["Won", "#EF476F", 100], ["Lost", "#073B4C", 0]
  ].map(([name, color, probability]) => ({ name, color, probability }));
  const byStage = name => stages.find(s => s.name === name);
  const deals = [];
  function sample(number, name, org, contact, stage, value, date, history, closed = "") {
    deals.push({ id: "DL-" + number, name, org, contact, stage, value, date, closed,
      prob: byStage(stage).probability, history: history.split("/").map(i => stages[i].name) });
  }
  sample(1048, "Studio expansion", "Northline Studio", "Maya Chen", "New", 18000, "2027-01-18", "0");
  sample(1047, "Spring collection", "Porter & Pine", "Rosa Bell", "New", 12000, "2027-01-22", "0");
  sample(1046, "Field service rollout", "Harbor Works", "Theo Park", "Qualified", 32000, "2026-12-18", "0/1");
  sample(1045, "Store planning", "Forma Retail", "", "Qualified", 16000, "2026-12-21", "1");
  sample(1044, "Fleet renewal", "Aster Freight", "Lena Ortiz", "Proposal", 42000, "2026-12-04", "0/1/2");
  sample(1043, "Winter campaign", "Common Ground", "Ada Patel", "Proposal", 24000, "2027-01-08", "0/2");
  sample(1042, "East wing fit-out", "Meridian Group", "Eli Brooks", "Negotiation", 36000, "2026-12-11", "0/1/2/3");
  sample(1041, "Annual service plan", "Harbor Works", "Theo Park", "Negotiation", 20000, "2026-12-16", "0/1/2/3");
  sample(1040, "Archive digitization", "Northline Studio", "Maya Chen", "Won", 26000, "2026-11-30", "0/1/2/3/4", "2026-12-03");
  sample(1039, "West coast launch", "Forma Retail", "Sam Ellis", "Won", 38000, "2026-11-18", "0/1/2/4", "2026-11-20");
  sample(1038, "Showroom refresh", "Porter & Pine", "Rosa Bell", "Won", 14000, "2026-11-08", "1/2/3/4", "2026-11-06");
  sample(1037, "Service agreement", "Harbor Works", "Theo Park", "Won", 28000, "2026-10-16", "0/1/3/4", "2026-10-16");
  sample(1036, "Regional launch", "Common Ground", "Ada Patel", "Won", 34000, "2026-08-25", "0/1/2/3/4", "2026-08-24");
  sample(1035, "Studio retainer", "Northline Studio", "Maya Chen", "Won", 18000, "2026-07-20", "1/2/4", "2026-07-17");
  sample(1034, "Depot upgrade", "Aster Freight", "Lena Ortiz", "Lost", 22000, "2026-11-27", "0/1/2/5", "2026-11-24");
  sample(1033, "Packaging review", "Porter & Pine", "", "Lost", 9000, "2026-10-15", "0/1/5", "2026-10-13");

  const tasks = [
    { id: "t1", title: "Send the revised fleet proposal", date: "2026-12-04", deal: "DL-1044" },
    { id: "t2", title: "Confirm the rollout schedule", date: TODAY, deal: "DL-1046" },
    { id: "t3", title: "Call Maya about the expansion brief", date: TODAY, contact: "Maya Chen", org: "Northline Studio" },
    { id: "t4", title: "Share the updated fit-out estimate", date: "2026-12-09", deal: "DL-1042" }
  ];
  const events = [
    { type: "Call", text: "Reviewed the implementation dates.", deal: "DL-1046", time: "2026-12-07T10:15" },
    { type: "Stage change", text: "Moved from Proposal to Negotiation.", deal: "DL-1042", time: "2026-12-07T09:40" },
    { type: "Email", text: "Sent the floor plan and estimate.", deal: "DL-1042", time: "2026-12-06T15:20" },
    { type: "Note", text: "Added notes from the studio visit.", contact: "Maya Chen", time: "2026-12-04T11:10" }
  ];
  const paths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
    building: '<path d="M4 21V7l10-4v18m0-12h6v12M2 21h20M8 9h2m-2 4h2m-2 4h2m9-3h-2"/>',
    contacts: '<circle cx="10" cy="8" r="3.2"/><path d="M3 20v-1a6 6 0 0 1 12 0v1m1-15a3.5 3.5 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
    deals: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12q9 5 18 0m-9 0v3"/>',
    pipeline: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h2m3 0h2"/>',
    "arrow-right": '<path d="M4 12h15m-6-6 6 6-6 6"/>', "arrow-up-right": '<path d="M6 18 18 6M7 6h11v11"/>',
    "chevron-right": '<path d="m9 5 7 7-7 7"/>', check: '<path d="m4 12 5 5L20 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
    call: '<path d="m5 3 4 1 1 4-2 2a13 13 0 0 0 6 6l2-2 4 1 1 4-2 2C10 21 3 14 3 5z"/>',
    email: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
    note: '<path d="M5 3h14v12l-6 6H5zm8 18v-6h6M8 8h8m-8 4h5"/>',
    move: '<path d="M4 7h15l-4-4m5 14H5l4 4M19 7l-4 4M5 17l4-4"/>',
    layers: '<path d="m3 8 9-5 9 5-9 5zm0 5 9 5 9-5m-18 5 9 5 9-5"/>',
    grip: '<path d="M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1" stroke-width="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l3 2"/>',
    inbox: '<path d="m3 14 3-9h12l3 9v5H3zm0 0h5l2 3h4l2-3h5"/>',
    chart: '<path d="M3 3v17h18M6 15l5-5 4 3 6-8"/>',
    activity: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    funnel: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'
  };
  function icon(name, size = 18) {
    return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || paths.layers) + '</svg>';
  }
  const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = amount => "USD " + amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  });
  const day = (iso, options = { month: "short", day: "numeric" }) =>
    new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", options);
  const getDeal = id => deals.find(d => d.id === id);
  const link = (type, key, name) => '<a class="record-link" href="#' + type + '/' + encodeURIComponent(key) + '">' + escape(name) + '</a>';
  const dealLink = deal => link("deal", deal.id, deal.name);
  const contactLink = name => link("contact", name, name);
  const orgLink = name => link("org", name, name);
  const weighted = list => Math.round(list.reduce((n, d) => n + Math.round(d.value * 100) * d.prob / 100, 0)) / 100;
  const sum = list => Math.round(list.reduce((n, d) => n + Math.round(d.value * 100), 0)) / 100;
  function snapshot() {
    const summary = stages.map(s => {
      const cards = deals.filter(d => d.stage === s.name);
      return { ...s, count: cards.length, total: sum(cards), weighted: weighted(cards), cards };
    });
    const open = deals.filter(d => stages.findIndex(s => s.name === d.stage) < 4);
    return { stages: summary, deals, tasks: tasks.filter(t => !t.done), events, openTotal: sum(open), expected: weighted(open), openCount: open.length };
  }
  function nav(view) {
    const sections = [["Dashboard", "grid"], ["Organizations", "building"], ["Contacts", "contacts"], ["Deals", "deals"], ["Pipeline", "pipeline"]];
    return sections.map(([name, glyph]) => {
      const key = name.toLowerCase();
      return '<a href="#' + key + '" class="nav-item' + (key === view ? ' active" aria-current="page"' : '"') + '>' + icon(glyph) + '<span>' + name + '</span></a>';
    }).join("");
  }
  function followups(data) {
    return ["Overdue", "Due today", "Later"].map((name, index) => {
      const list = data.tasks.filter(t => (t.date < TODAY ? 0 : t.date === TODAY ? 1 : 2) === index).sort((a,b) => a.date.localeCompare(b.date));
      const rows = list.map(t => {
        const d = getDeal(t.deal);
        const record = d ? dealLink(d) + ' <span class="sep">·</span> ' + (d.contact ? contactLink(d.contact) : orgLink(d.org)) : contactLink(t.contact) + ' <span class="sep">·</span> ' + orgLink(t.org);
        return '<div class="task-row"><time class="task-date" datetime="' + t.date + '">' + day(t.date) + '</time><div class="task-copy"><div class="task-title">' + escape(t.title) + '</div><div class="task-record">' + record + '</div></div><button class="task-done" data-done="' + t.id + '" aria-label="Mark done: ' + escape(t.title) + '">' + icon("check", 13) + '<span>Mark done</span></button></div>';
      }).join("");
      const group = ["overdue", "today", "later"][index];
      const empty = ["No overdue follow-ups.", "No follow-ups due today.", "No later follow-ups."][index];
      return '<section class="task-group ' + group + '" data-group="' + group + '"><h3 class="group-label"><span class="group-name">' + name + '</span> <span class="group-count">' + list.length + '</span></h3>' + (rows || '<p class="empty-row">' + empty + '</p>') + '</section>';
    }).join("");
  }
  function metrics(data) {
    return [
      ["Open value", data.openTotal, data.openCount + " open deals"],
      ["Expected revenue", data.expected, "Weighted by probability"]
    ].map(([title,n,note]) => '<div class="metric"><span class="metric-label">' + title + '</span><strong class="metric-value">' + money(n) + '</strong><span class="metric-note">' + note + '</span></div>').join("");
  }
  function distribution(data) {
    const open = data.stages.slice(0,4);
    const share = s => data.openTotal ? s.total / data.openTotal * 100 : 0;
    return '<div class="stage-mix"><div class="mix-bar" aria-hidden="true">' + open.map(s => '<i class="mix-segment" style="width:' + share(s) + '%;background:' + s.color + '"></i>').join("") + '</div><div class="mix-key">' + open.map(s => '<span class="mix-item" title="' + s.name + ' · ' + money(s.total) + '"><i class="stage-dot" style="background:' + s.color + '"></i><span class="mix-name">' + s.name + '</span><span class="mix-share">' + Math.round(share(s)) + '%</span></span>').join("") + '</div></div>';
  }
  function funnel(data) {
    const amounts = data.stages.map(s => sum(deals.filter(d => d.history.includes(s.name))));
    return '<div class="funnel-list">' + data.stages.map((s,i) => '<div class="funnel-row"><span class="funnel-name">' + s.name + '</span><span class="funnel-track"><i class="funnel-bar" style="width:' + (amounts[i] / Math.max(1, ...amounts) * 100) + '%;background:' + s.color + '"></i></span><span class="funnel-value">' + money(amounts[i]) + '</span></div>').join("") + '</div>';
  }
  function activity(data) {
    const glyph = { Call: "call", "Stage change": "move", Email: "email", Note: "note" };
    return '<div class="activity-list">' + data.events.slice(0,4).map(e => '<div class="activity-row"><span class="activity-icon" title="' + e.type + '">' + icon(glyph[e.type],16) + '</span><div class="activity-copy"><span class="activity-description">' + escape(e.text) + '</span><span class="activity-record">' + (e.deal ? dealLink(getDeal(e.deal)) : contactLink(e.contact)) + ' · ' + e.type + '</span></div><time class="activity-time" datetime="' + e.time + '">' + day(e.time) + '<br>' + e.time.slice(11,16) + '</time></div>').join("") + '</div>';
  }
  function card(d) {
    const late = !d.closed && d.date < TODAY;
    return '<article class="deal-card" draggable="true" data-id="' + d.id + '"><div class="deal-meta"><span class="deal-id">' + d.id + '</span>' + (late ? '<span class="late">Late</span>' : icon("grip",14)) + '</div><a class="deal-name" href="#deal/' + d.id + '">' + escape(d.name) + '</a><div class="deal-org">' + orgLink(d.org) + '</div><div class="deal-value">' + money(d.value) + '</div><div class="deal-details"><span class="deal-prob" title="Probability">' + d.prob + '%</span><time datetime="' + d.date + '" title="Expected close date">' + icon("calendar",12) + day(d.date, {month:"short",day:"numeric",year:"2-digit"}) + '</time></div></article>';
  }
  function board(data) {
    return '<div class="board-scroll" tabindex="0" role="region" aria-label="Pipeline stages"><div class="stage-board">' + data.stages.map((s,i) =>
      '<section class="stage-column" data-stage="' + s.name + '" style="--stage:' + s.color + ';--on-stage:' + (i < 3 ? '#073B4C' : i === 5 ? '#CDD8DB' : '#fff') + '"><header class="stage-head"><h3 class="stage-name">' + s.name + '</h3><span class="stage-count">' + s.count + '</span></header><div class="stage-amounts"><div class="stage-total"><span>Value</span><b>' + money(s.total) + '</b></div><div class="stage-weighted"><span>Weighted</span><b>' + money(s.weighted) + '</b></div></div><div class="cards">' + (s.cards.map(card).join("") || '<p class="empty-row">No deals in this stage.</p>') + '</div><button class="add-deal" data-add="' + s.name + '">' + icon("plus",14) + 'Add deal</button></section>').join("") + '</div></div>';
  }
  function wonMonths() {
    const wins = deals.filter(d => d.stage === "Won" && d.closed);
    if (!wins.length) return [];
    const dates = wins.map(d => d.closed.slice(0,7)).sort();
    const cursor = new Date(dates[0] + "-01T12:00:00");
    const end = new Date(dates.at(-1) + "-01T12:00:00");
    const months = [];
    while (cursor <= end) {
      const month = cursor.getFullYear() + "-" + String(cursor.getMonth() + 1).padStart(2,"0");
      const list = wins.filter(d => d.closed.startsWith(month));
      months.push({ label: cursor.toLocaleString("en-US", {month:"short"}), month, count: list.length, value: sum(list) });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return months;
  }
  function charts() {
    return '<div class="wins-chart"><svg class="wins-plot" role="img" aria-label="Monthly won revenue and number of deals won, by actual close month"></svg></div>';
  }
  const compactMoney = n => n >= 1000 && n % 1000 === 0 ? 'USD ' + n / 1000 + 'k' : money(n);
  function drawChart(svg) {
    const months = wonMonths();
    if (!months.length) { svg.parentElement.textContent = "No won deals yet."; return; }
    const width = Math.max(360, Math.round(svg.getBoundingClientRect().width));
    const left = 38, right = width - 38, bottom = 125, barBottom = 192, barMax = 38;
    const maxValue = Math.max(...months.map(m => m.value), 1);
    const maxCount = Math.max(...months.map(m => m.count), 1);
    svg.setAttribute("viewBox", "0 0 " + width + " 221");
    const points = months.map((m,i) => ({
      ...m, x: left + (right - left) * (months.length === 1 ? 0.5 : i / (months.length - 1)),
      y: bottom - m.value / maxValue * 85,
      bar: barMax * m.count / maxCount
    }));
    const line = points.map((p,i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
    const label = (x,y,cls,content,anchor="middle") => '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" class="' + cls + '">' + content + '</text>';
    const rule = y => '<line x1="' + left + '" x2="' + right + '" y1="' + y + '" y2="' + y + '" class="chart-rule"/>';
    svg.innerHTML = '<title>Won revenue and deals won by actual close month</title>' +
      '<desc>' + months.map(m => m.month + ': ' + money(m.value) + ', ' + m.count + ' won').join('. ') + '</desc>' +
      label(0,12,"chart-heading","Revenue (USD)","start") + rule(83) + rule(bottom) +
      '<path class="chart-area" d="' + line + 'L' + points.at(-1).x + ' ' + bottom + 'L' + points[0].x + ' ' + bottom + 'Z"/><path class="chart-line" d="' + line + '"/>' +
      label(0,150,"chart-heading","Deals won","start") + rule(barBottom) +
      points.map(p => '<g><title>' + p.month + ' · ' + money(p.value) + ' · ' + p.count + ' deals won</title><circle cx="' + p.x + '" cy="' + p.y + '" r="3.6" class="chart-point"/>' +
        label(p.x,p.y - 11,"chart-value",compactMoney(p.value)) +
        (p.bar ? '<rect class="chart-bar" x="' + (p.x - 11) + '" y="' + (barBottom - p.bar) + '" width="22" height="' + p.bar + '" rx="3"/>' : '') +
        label(p.x,barBottom - p.bar - 5,"chart-count",p.count) + label(p.x,214,"chart-month",p.label) + '</g>').join("");
  }

  let renderScreen, view = "dashboard", dialog, observer, dragging;
  function paint() {
    if (observer) observer.disconnect();
    renderScreen(view, snapshot());
    document.querySelectorAll(".wins-plot").forEach(svg => {
      drawChart(svg);
      observer.observe(svg.parentElement);
    });
  }
  function closeDialog() {
    if (dialog.open) dialog.close();
    if (location.hash.slice(1) !== view) history.replaceState(null,"","#" + view);
  }
  function show(title, body) {
    dialog.innerHTML = '<div class="dialog-head"><h2 id="record-title">' + escape(title) + '</h2><button type="button" class="dialog-close" aria-label="Close">' + icon("x",18) + '</button></div>' + body;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector(".dialog-close").onclick = closeDialog;
  }
  function recordInfo(rows) {
    return '<dl class="record-info">' + rows.map(([name,value]) => '<div><dt>' + name + '</dt><dd>' + value + '</dd></div>').join("") + '</dl>';
  }
  function changeStage(d, next, beforeId) {
    if (d.stage === "Won" && next !== "Won") return false;
    const previous = d.stage;
    if (next !== previous) {
      d.stage = next;
      d.prob = byStage(next).probability;
      d.closed = ["Won","Lost"].includes(next) ? TODAY : "";
      if (!d.history.includes(next)) d.history.push(next);
      events.unshift({type:"Stage change", text:"Moved from " + previous + " to " + next + ".", deal:d.id, time:TODAY + "T11:00"});
    }
    if (beforeId !== d.id) {
      deals.splice(deals.indexOf(d),1);
      const position = deals.findIndex(other => other.id === beforeId);
      deals.splice(position < 0 ? deals.length : position, 0, d);
    }
    return true;
  }
  const option = (value,selected) => '<option' + (selected ? ' selected' : '') + '>' + escape(value) + '</option>';
  function dealDetail(d) {
    show(d.name, recordInfo([
      ["Deal ID", d.id], ["Organization", orgLink(d.org)], ["Main contact", d.contact ? contactLink(d.contact) : "Unassigned"],
      ["Value", money(d.value)], ["Probability", d.prob + "%"], ["Expected close", day(d.date,{dateStyle:"long"})],
      ...(d.closed ? [["Actual close", day(d.closed,{dateStyle:"long"})]] : [])
    ]) + '<form id="stage-form"><label>Stage<select name="stage"' + (d.stage === "Won" ? ' disabled' : '') + '>' + stages.map(s => option(s.name, s.name === d.stage)).join("") + '</select></label>' + (d.stage !== "Won" ? '<button type="submit" class="primary-action">Save stage</button>' : '') + '</form>' + timeline("deal",d.id));
    dialog.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const stage = e.currentTarget.elements.stage.value;
      if (stage !== d.stage) changeStage(d,stage);
      closeDialog(); paint();
    };
  }
  function timeline(type,key) {
    const activityItems = events.filter(e => e[type] === key).map(e => ({ text:e.type + " · " + e.text, date:e.time }));
    const taskItems = tasks.filter(t => t[type] === key).map(t => ({ text:(t.done ? "Completed · " : "Follow-up · ") + t.title, date:t.date }));
    const items = activityItems.concat(taskItems).sort((a,b) => b.date.localeCompare(a.date));
    if (!items.length) return "";
    return '<h3 class="dialog-subtitle">Timeline</h3><ul class="detail-list">' + items.map(e => '<li>' + escape(e.text) + '<small>' + day(e.date) + '</small></li>').join("") + '</ul>';
  }
  function addForm(stage) {
    const orgs = [...new Set(deals.map(d => d.org))].sort();
    show("Add deal", '<form id="new-deal"><label>Deal name<input name="name" required maxlength="80" autocomplete="off"></label><label>Organization<select name="org">' + orgs.map(o => option(o)).join("") + '</select></label><div class="field-pair"><label>Stage<select name="stage">' + stages.map(s => option(s.name, s.name === stage)).join("") + '</select></label><label>Probability (%)<input name="prob" type="number" required min="0" max="100"></label></div><div class="field-pair"><label>Value (USD)<input name="value" type="number" min="0" step=".01" required></label><label>Expected close<input name="date" type="date" required value="' + TODAY + '"></label></div><button class="primary-action" type="submit">Add deal</button></form>');
    const form = dialog.querySelector("form"), fields = form.elements;
    const selectStage = () => {
      fields.prob.value = byStage(fields.stage.value).probability;
      fields.prob.readOnly = ["Won","Lost"].includes(fields.stage.value);
    };
    selectStage(); fields.stage.onchange = selectStage;
    fields.name.focus();
    form.onsubmit = e => {
      e.preventDefault();
      const name = fields.name.value.trim();
      if (!name) { fields.name.setCustomValidity("Enter a deal name."); fields.name.reportValidity(); return; }
      const next = Math.max(...deals.map(d => Number(d.id.slice(3)))) + 1, stageName = fields.stage.value;
      deals.push({id:"DL-" + next, name, org:fields.org.value, contact:"", value:Number(fields.value.value), prob:Number(fields.prob.value),
        stage:stageName, date:fields.date.value, history:[stageName], closed:["Won","Lost"].includes(stageName) ? TODAY : ""});
      closeDialog(); paint();
    };
    fields.name.oninput = () => fields.name.setCustomValidity("");
  }
  function route() {
    const [section, encoded] = location.hash.slice(1).split("/");
    if (!section || ["dashboard","pipeline"].includes(section)) {
      if (dialog.open) dialog.close();
      view = section || "dashboard"; paint(); window.scrollTo(0,0); return;
    }
    if (section === "deal" && getDeal(encoded)) return dealDetail(getDeal(encoded));
    const key = decodeURIComponent(encoded || "");
    const list = items => '<ul class="detail-list">' + items.map(item => '<li>' + item + '</li>').join("") + '</ul>';
    const unique = values => [...new Set(values.filter(Boolean))].sort();
    if (section === "org" || section === "contact") {
      const related = deals.filter(d => d[section] === key);
      const relatedLabel = section === "org" ? "Contacts" : "Organization";
      const relatedLinks = section === "org" ? unique(related.map(d => d.contact)).map(contactLink) : unique(related.map(d => d.org)).map(orgLink);
      return show(key, '<h3 class="dialog-subtitle">' + relatedLabel + '</h3>' + list(relatedLinks) + '<h3 class="dialog-subtitle">Deals</h3>' + list(related.map(dealLink)) + timeline(section,key));
    }
    const directory = { deals:["Deals", deals.map(dealLink)],
      organizations:["Organizations", unique(deals.map(d => d.org)).map(orgLink)],
      contacts:["Contacts", unique(deals.map(d => d.contact)).map(contactLink)] };
    if (directory[section]) show(directory[section][0], list(directory[section][1]));
  }
  function dragEvents() {
    const clear = () => document.querySelectorAll(".drop-before,.drop-target,.dragging").forEach(el => el.classList.remove("drop-before","drop-target","dragging"));
    const target = e => {
      const column = e.target.closest(".stage-column");
      if (!dragging || !column || (dragging.stage === "Won" && column.dataset.stage !== "Won")) return null;
      const cards = [...column.querySelectorAll(".deal-card")].filter(c => c.dataset.id !== dragging.id);
      const before = cards.find(c => { const rect = c.getBoundingClientRect(); return e.clientY < rect.top + rect.height / 2; });
      return { column, before };
    };
    document.addEventListener("dragstart", e => {
      const card = e.target.closest(".deal-card");
      if (!card) return;
      dragging = getDeal(card.dataset.id); card.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragging.id);
    });
    document.addEventListener("dragover", e => {
      const to = target(e);
      document.querySelectorAll(".drop-before,.drop-target").forEach(el => el.classList.remove("drop-before","drop-target"));
      if (!to) return;
      e.preventDefault(); e.dataTransfer.dropEffect = "move";
      (to.before || to.column).classList.add(to.before ? "drop-before" : "drop-target");
    });
    document.addEventListener("drop", e => {
      const to = target(e);
      if (!to) return;
      e.preventDefault(); changeStage(dragging,to.column.dataset.stage,to.before?.dataset.id);
      clear(); dragging = null; paint();
    });
    document.addEventListener("dragend", () => { clear(); dragging = null; });
  }
  function mount(render) {
    renderScreen = render;
    observer = new ResizeObserver(entries => entries.forEach(entry => {
      const svg = entry.target.querySelector(".wins-plot");
      if (svg) drawChart(svg);
    }));
    dialog = document.createElement("dialog");
    dialog.className = "mock-dialog"; dialog.setAttribute("aria-labelledby","record-title"); document.body.append(dialog);
    dialog.oncancel = e => { e.preventDefault(); closeDialog(); };
    dialog.onclick = e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(); } };
    document.addEventListener("click", e => {
      const done = e.target.closest("[data-done]"), add = e.target.closest("[data-add]");
      if (done) { tasks.find(t => t.id === done.dataset.done).done = true; paint(); }
      if (add) addForm(add.dataset.add);
    });
    window.addEventListener("hashchange", route); dragEvents();
    if (location.hash && !["#dashboard","#pipeline"].includes(location.hash)) paint();
    route();
  }
  return { mount, icon, nav, followups, metrics, distribution, charts, board, activity, funnel, money };
})();
