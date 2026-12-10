import React, { useEffect, useMemo, useState } from "react";

const STORE = "medimate_demo_v1";
const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const readStore = () => {
  try { return JSON.parse(localStorage.getItem(STORE)) || { users: {}, session: null }; }
  catch { return { users: {}, session: null }; }
};
const writeStore = (data) => localStorage.setItem(STORE, JSON.stringify(data));
const blankUser = (name, email, password) => ({
  name, email, password, age: "", emergency: "", medicines: [], contacts: [], logs: []
});
const timeLabel = (time) => {
  if (!time) return "Time not set";
  const [h, m] = time.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

function App() {
  const [store, setStore] = useState(readStore);
  const [user, setUser] = useState(() => {
    const s = readStore();
    return s.session ? s.users[s.session] || null : null;
  });
  const [page, setPage] = useState("Overview");
  const [toast, setToast] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [auth, setAuth] = useState({ name: "", email: "", password: "" });
  const [notifyPermission, setNotifyPermission] = useState(
    "Notification" in window ? Notification.permission : "unsupported"
  );

  useEffect(() => { writeStore(store); }, [store]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const updateUser = (patch) => {
    if (!user) return;
    const next = { ...user, ...patch };
    setUser(next);
    setStore(s => ({ ...s, users: { ...s.users, [user.email]: next } }));
  };

  const login = (e) => {
    e.preventDefault();
    const email = auth.email.trim().toLowerCase();
    const emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/;
    if (!emailPattern.test(email)) {
      setToast("Please enter a valid email address, for example name@example.com.");
      return;
    }
    const existing = store.users[email];
    if (authMode === "register") {
      if (!auth.name.trim() || !email || auth.password.length < 6) {
        setToast("Enter your name, email and a password with at least 6 characters.");
        return;
      }
      if (existing) { setToast("An account with this email already exists. Please sign in."); return; }
      const created = blankUser(auth.name.trim(), email, auth.password);
      const nextStore = { ...store, users: { ...store.users, [email]: created }, session: email };
      setStore(nextStore); setUser(created); setPage("Overview"); setToast("Welcome to MediMate!");
    } else {
      if (!existing || existing.password !== auth.password) {
        setToast("We couldn't sign you in. Check your email and password.");
        return;
      }
      const nextStore = { ...store, session: email };
      setStore(nextStore); setUser(existing); setPage("Overview"); setToast(`Welcome back, ${existing.name.split(" ")[0]}!`);
    }
  };

  const logout = () => {
    const next = { ...store, session: null };
    setStore(next); setUser(null); setAuth({ name: "", email: "", password: "" });
  };

  const recordDose = (medicineId, time, status) => {
    const med = user.medicines.find(m => m.id === medicineId);
    if (!med) return;
    const exists = user.logs.findIndex(l => l.date === todayKey() && l.medicineId === medicineId && l.time === time);
    const entry = { id: uid(), date: todayKey(), medicineId, medicineName: med.name, dose: med.dose, time, status, recordedAt: new Date().toISOString() };
    const logs = [...user.logs];
    if (exists >= 0) logs[exists] = { ...logs[exists], ...entry, id: logs[exists].id };
    else logs.push(entry);
    updateUser({ logs });
    setToast(status === "Taken" ? "Dose marked as taken." : "Dose marked as skipped.");
  };

  // In-app reminders always appear while this page is open. Browser notifications are optional.
  useEffect(() => {
    if (!user) return;
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      user.medicines.forEach(m => (m.times || []).forEach(t => {
        const key = `medimate_notice_${user.email}_${todayKey()}_${m.id}_${t}`;
        if (t === hhmm && !localStorage.getItem(key)) {
          const alreadyLogged = user.logs.some(l => l.date === todayKey() && l.medicineId === m.id && l.time === t);
          if (!alreadyLogged) {
            setToast(`Reminder: ${m.name} (${m.dose}) is scheduled now.`);
            if ("Notification" in window && Notification.permission === "granted") {
              try { new Notification("MediMate medication reminder", { body: `${m.name} · ${m.dose}` }); } catch {}
            }
          }
          localStorage.setItem(key, "1");
        }
      }));
    };
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [user?.email, user?.medicines, user?.logs]);

  const enableNotifications = async () => {
    if (!("Notification" in window)) { setNotifyPermission("unsupported"); setToast("This browser does not support notifications."); return; }
    try {
      const result = await Notification.requestPermission();
      setNotifyPermission(result);
      if (result === "granted") {
        new Notification("MediMate is ready", { body: "Browser notification test successful." });
        setToast("Notifications enabled. Keep MediMate open for scheduled checks.");
      } else setToast("Notification permission was not granted.");
    } catch { setToast("Could not request notification permission in this browser."); }
  };

  if (!user) return <AuthScreen auth={auth} setAuth={setAuth} mode={authMode} setMode={setAuthMode} onSubmit={login} toast={toast} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">✚</div><div><b>MediMate</b><small>Medication companion</small></div></div>
        <div className="nav-label">WORKSPACE</div>
        <nav>{[
          ["Overview","⌂"],["My medicines","▤"],["Reminders","◷"],["Care circle","♡"],["Reports","▥"],["My profile","○"]
        ].map(([label, icon]) => <button key={label} className={`nav-item ${page === label ? "active" : ""}`} onClick={() => setPage(label)}><span>{icon}</span>{label}</button>)}</nav>
        <div className="sidebar-bottom"><div className="mini-user"><div className="avatar">{user.name.charAt(0).toUpperCase()}</div><div className="mini-user-text"><b>{user.name}</b><small>{user.email}</small></div></div><button className="signout" onClick={logout}>↪ Sign out</button></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div><span className="eyebrow">YOUR PERSONAL CARE SPACE</span><h1>{page}</h1></div><div className="top-actions"><span className="today-pill">◷ {new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span><div className="avatar">{user.name.charAt(0).toUpperCase()}</div></div></header>
        <div className="content">
          {page === "Overview" && <Overview user={user} setPage={setPage} recordDose={recordDose} />}
          {page === "My medicines" && <Medicines user={user} updateUser={updateUser} setToast={setToast} />}
          {page === "Reminders" && <Reminders user={user} recordDose={recordDose} permission={notifyPermission} enableNotifications={enableNotifications} />}
          {page === "Care circle" && <CareCircle user={user} updateUser={updateUser} setToast={setToast} />}
          {page === "Reports" && <Reports user={user} />}
          {page === "My profile" && <Profile user={user} updateUser={updateUser} setToast={setToast} />}
          <div className="disclaimer">MediMate is a demonstration project, not a medical device. Always follow instructions from your healthcare professional.</div>
        </div>
      </main>
      {toast && <div className="toast" role="status"><span>✓</span>{toast}</div>}
    </div>
  );
}

function AuthScreen({ auth, setAuth, mode, setMode, onSubmit, toast }) {
  return <div className="auth-page"><div className="auth-decoration"><div className="auth-brand"><div className="brand-mark">✚</div><b>MediMate</b></div><div className="auth-message"><span className="eyebrow light">A LITTLE MORE PEACE OF MIND</span><h1>Your health.<br/>Your schedule.<br/><em>Your care.</em></h1><p>A calmer, clearer way to keep track of your daily medicines and routines.</p><div className="decor-card"><span>♡</span><div><b>Care that fits your day</b><small>Simple tools. Clear reminders. Helpful progress.</small></div></div></div><div className="auth-foot">A medication companion for everyday routines.</div></div><div className="auth-panel"><div className="auth-form-wrap"><div className="mobile-brand"><div className="brand-mark">✚</div><b>MediMate</b></div><span className="eyebrow">WELCOME TO MEDIMATE</span><h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2><p className="muted">{mode === "login" ? "Sign in to view your personal care space." : "Let's set up your personal care space."}</p><form onSubmit={onSubmit} className="form-stack">{mode === "register" && <label>Full name<input value={auth.name} onChange={e => setAuth({ ...auth, name: e.target.value })} placeholder="Enter your name" required /></label>}<label>Email address<input type="email" value={auth.email} onChange={e => setAuth({ ...auth, email: e.target.value })} placeholder="you@example.com" autoComplete="email" pattern="[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}" title="Enter a valid email address such as name@example.com" required /></label><label>Password<input type="password" value={auth.password} onChange={e => setAuth({ ...auth, password: e.target.value })} placeholder={mode === "register" ? "At least 6 characters" : "Enter your password"} minLength={mode === "register" ? 6 : undefined} required /></label><button className="primary-btn full-btn">{mode === "login" ? "Sign in" : "Create account"} <span>→</span></button></form><p className="switch-auth">{mode === "login" ? "New to MediMate?" : "Already have an account?"} <button onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>{toast && <div className="inline-alert">{toast}</div>}<div className="privacy-note">For this presentation build, account information is stored only in this browser. Use fictional demo details, not real patient information.</div></div></div></div>;
}

function PageTitle({ title, desc, action }) { return <div className="section-heading"><div><h2>{title}</h2><p>{desc}</p></div>{action}</div>; }

function Overview({ user, setPage, recordDose }) {
  const todayLogs = user.logs.filter(l => l.date === todayKey());
  const taken = todayLogs.filter(l => l.status === "Taken").length;
  const total = user.medicines.reduce((n, m) => n + (m.times || []).length, 0);
  const upcoming = user.medicines.flatMap(m => (m.times || []).map(t => ({ ...m, time: t }))).sort((a,b) => a.time.localeCompare(b.time));
  const pending = upcoming.filter(m => !todayLogs.some(l => l.medicineId === m.id && l.time === m.time));
  const next = pending.find(m => m.time >= new Date().toTimeString().slice(0,5)) || pending[0];
  return <><div className="welcome-banner"><div><span className="eyebrow light">YOUR DAILY WELLNESS SNAPSHOT</span><h2>Hello, {user.name.split(" ")[0]} <span>✦</span></h2><p>One step at a time. You're doing great by staying organised.</p></div><div className="banner-art">✚</div></div><div className="stat-grid"><Stat label="My medicines" value={user.medicines.length} detail="In your list" icon="▤"/><Stat label="Doses taken today" value={`${taken}/${total}`} detail="Based on your schedule" icon="✓"/><Stat label="Care circle" value={user.contacts.length} detail="Trusted contacts" icon="♡"/></div><div className="dashboard-grid"><section className="panel"><PageTitle title="Next on your schedule" desc="Your upcoming medication times" action={<button className="text-btn" onClick={() => setPage("Reminders")}>View all →</button>}/>{next ? <div className="next-dose"><div className="dose-icon">✚</div><div className="dose-info"><b>{next.name}</b><span>{next.dose} · {next.instructions || "As prescribed"}</span><small>Scheduled for {timeLabel(next.time)}</small></div><button className="small-primary" onClick={() => recordDose(next.id, next.time, "Taken")}>Mark taken</button></div> : <Empty text={user.medicines.length ? "All scheduled doses are recorded for now." : "Add your first medicine to see your schedule here."} action={() => setPage("My medicines")} label="Manage medicines"/>}</section><section className="panel"><PageTitle title="Today's progress" desc="Your daily check-in"/><div className="progress-wrap"><div className="progress-ring" style={{"--progress": `${total ? Math.min(100, taken/total*100) : 0}%`}}><div><b>{total ? Math.round(taken/total*100) : 0}%</b><small>complete</small></div></div><div className="progress-legend"><span><i className="dot teal"/>Taken <b>{taken}</b></span><span><i className="dot pale"/>Remaining <b>{Math.max(0,total-taken)}</b></span></div></div></section></div><section className="panel recent-panel"><PageTitle title="Your medicines" desc="A quick look at your current list" action={<button className="text-btn" onClick={() => setPage("My medicines")}>Manage list →</button>}/>{user.medicines.length ? <div className="medicine-mini-list">{user.medicines.slice(0,4).map(m => <div className="medicine-mini" key={m.id}><div className="dose-icon">✚</div><div><b>{m.name}</b><small>{m.dose} · {(m.times || []).map(timeLabel).join(", ")}</small></div><span className="status-chip">{m.times.length} {m.times.length === 1 ? "reminder" : "reminders"}</span></div>)}</div> : <Empty text="Your medicine list is empty." action={() => setPage("My medicines")} label="Add a medicine"/>}</section></>;
}
function Stat({ label, value, detail, icon }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{detail}</small></div>; }
function Empty({ text, action, label }) { return <div className="empty-state"><div>✧</div><p>{text}</p>{action && <button className="outline-btn" onClick={action}>{label}</button>}</div>; }

function Medicines({ user, updateUser, setToast }) {
  const [form, setForm] = useState({ name: "", dose: "", times: ["08:00"], instructions: "" });
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const reset = () => { setForm({ name: "", dose: "", times: ["08:00"], instructions: "" }); setEditing(null); setShowForm(false); };
  const save = e => {
    e.preventDefault();
    const times = [...new Set(form.times.filter(Boolean))].sort();
    if (!form.name.trim() || !form.dose.trim() || !times.length) { setToast("Please enter a medicine name, dose and at least one reminder time."); return; }
    const item = { id: editing || uid(), name: form.name.trim(), dose: form.dose.trim(), times, instructions: form.instructions.trim() };
    updateUser({ medicines: editing ? user.medicines.map(m => m.id === editing ? item : m) : [...user.medicines, item] });
    setToast(editing ? "Medicine updated." : "Medicine added."); reset();
  };
  const edit = m => { setForm({ name: m.name, dose: m.dose, times: m.times.length ? m.times : ["08:00"], instructions: m.instructions || "" }); setEditing(m.id); setShowForm(true); };
  const remove = id => { if (confirm("Remove this medicine and its schedule?")) { updateUser({ medicines: user.medicines.filter(m => m.id !== id) }); setToast("Medicine removed."); } };
  return <><PageTitle title="My medicines" desc="Keep your medication list and daily schedule organised." action={<button className="primary-btn" onClick={() => { reset(); setShowForm(true); }}>＋ Add medicine</button>}/>{showForm && <section className="panel form-panel"><div className="form-panel-head"><div><h3>{editing ? "Edit medicine" : "Add a medicine"}</h3><p>Enter the details exactly as provided by your healthcare professional.</p></div><button className="icon-btn" onClick={reset}>×</button></div><form onSubmit={save} className="medicine-form"><label>Medicine name<input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="e.g. Medicine name" required/></label><label>Dose / strength<input value={form.dose} onChange={e => setForm({...form,dose:e.target.value})} placeholder="e.g. 1 tablet · 500 mg" required/></label><label className="wide-field">Reminder times<div className="time-inputs">{form.times.map((t,i)=><div className="time-input-row" key={i}><input type="time" value={t} onChange={e => setForm({...form,times:form.times.map((x,j)=>j===i?e.target.value:x)})}/>{form.times.length>1 && <button type="button" className="remove-time" onClick={()=>setForm({...form,times:form.times.filter((_,j)=>j!==i)})}>Remove</button>}</div>)}</div><button type="button" className="text-btn add-time" onClick={()=>setForm({...form,times:[...form.times,"12:00"]})}>＋ Add another time</button></label><label className="wide-field">Instructions (optional)<input value={form.instructions} onChange={e => setForm({...form,instructions:e.target.value})} placeholder="e.g. Take with food (as prescribed)"/></label><div className="form-actions"><button type="button" className="outline-btn" onClick={reset}>Cancel</button><button className="primary-btn">{editing ? "Save changes" : "Add medicine"}</button></div></form></section>}<div className="medicine-card-grid">{user.medicines.map(m=><article className="medicine-card" key={m.id}><div className="medicine-card-top"><div className="dose-icon">✚</div><div className="card-actions"><button className="icon-btn" onClick={()=>edit(m)} aria-label="Edit">✎</button><button className="icon-btn danger" onClick={()=>remove(m.id)} aria-label="Delete">×</button></div></div><h3>{m.name}</h3><p className="medicine-dose">{m.dose}</p><div className="medicine-times">{m.times.map(t=><span key={t}>◷ {timeLabel(t)}</span>)}</div>{m.instructions && <p className="instruction-text">{m.instructions}</p>}</article>)}</div>{!user.medicines.length && !showForm && <section className="panel"><Empty text="No medicines added yet. Add your first medicine to build your schedule." action={()=>setShowForm(true)} label="＋ Add your first medicine"/></section>}</>;
}

function Reminders({ user, recordDose, permission, enableNotifications }) {
  const rows = user.medicines.flatMap(m => m.times.map(t => ({...m,time:t}))).sort((a,b)=>a.time.localeCompare(b.time));
  const logs = user.logs.filter(l=>l.date===todayKey());
  const statusFor = row => logs.find(l=>l.medicineId===row.id && l.time===row.time)?.status;
  return <><PageTitle title="Reminders" desc="Your daily schedule. Check in when you've completed a dose."/><section className="notification-banner"><div className="notification-icon">♧</div><div><b>Browser notifications</b><p>{permission==="granted"?"Notifications are enabled for this browser. Keep this page open for reminder checks.":permission==="denied"?"Notifications are blocked. You can change this in your browser's site settings.":"Enable optional browser notifications for this device."}</p></div><button className="outline-btn" onClick={enableNotifications} disabled={permission==="granted"||permission==="unsupported"}>{permission==="granted"?"Enabled":"Enable notifications"}</button></section><section className="panel"><PageTitle title="Today's schedule" desc={`${rows.length} scheduled ${rows.length===1?"dose":"doses"}`}/>{rows.length ? <div className="schedule-list">{rows.map((r,i)=>{const status=statusFor(r);return <div className="schedule-row" key={`${r.id}-${r.time}`}><div className="schedule-time">{timeLabel(r.time)}<small>{r.time}</small></div><div className="timeline-dot"/><div className="schedule-details"><b>{r.name}</b><span>{r.dose}{r.instructions?` · ${r.instructions}`:""}</span></div><div className="schedule-actions">{status ? <span className={`log-status ${status==="Taken"?"taken":"skipped"}`}>{status==="Taken"?"✓":"—"} {status}</span> : <><button className="small-primary" onClick={()=>recordDose(r.id,r.time,"Taken")}>✓ Taken</button><button className="small-quiet" onClick={()=>recordDose(r.id,r.time,"Skipped")}>Skip</button></>}</div></div>})}</div>:<Empty text="No reminders yet. Add medicines and set their reminder times."/>}</section><p className="helper-note">Reminder checks run while this app is open. Browser notifications may be delayed or unavailable when the browser is closed, the device is asleep, or notifications are restricted.</p></>;
}

function CareCircle({ user, updateUser, setToast }) {
  const [name,setName]=useState(""); const [relation,setRelation]=useState(""); const [contact,setContact]=useState("");
  const add=e=>{
    e.preventDefault();
    if(!name.trim()||!contact.trim())return;
    const value = contact.trim();
    const isEmail = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(value);
    const isPhone = /^\\d{10}$/.test(value);
    if (!isEmail && !isPhone) {
      setToast("Enter a valid email address or a 10-digit phone number.");
      return;
    }
    updateUser({contacts:[...user.contacts,{id:uid(),name:name.trim(),relation:relation.trim(),contact:value}]});
    setName("");setRelation("");setContact("");setToast("Contact added to your care circle.");
  };
  const remove=id=>{updateUser({contacts:user.contacts.filter(c=>c.id!==id)});setToast("Contact removed.");};
  return <><PageTitle title="Care circle" desc="Keep trusted people and emergency contact details together."/><div className="dashboard-grid care-grid"><section className="panel"><h3>Add a trusted contact</h3><p className="muted">Add someone you may want to contact for support.</p><form onSubmit={add} className="form-stack"><label>Full name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Contact name" required/></label><label>Relationship<input value={relation} onChange={e=>setRelation(e.target.value)} placeholder="e.g. Family member"/></label><label>Phone number or email<input value={contact} onChange={e=>setContact(e.target.value)} placeholder="10-digit phone or name@example.com" inputMode="text" required/><small className="field-hint">Enter a valid email address or exactly 10 digits for a phone number.</small></label><button className="primary-btn">＋ Add contact</button></form></section><section className="panel"><PageTitle title="Trusted contacts" desc={`${user.contacts.length} saved contacts`}/>{user.contacts.length?user.contacts.map(c=><div className="contact-row" key={c.id}><div className="avatar soft">{c.name.charAt(0).toUpperCase()}</div><div className="contact-info"><b>{c.name}</b><small>{c.relation||"Trusted contact"} · {c.contact}</small></div><button className="icon-btn danger" onClick={()=>remove(c.id)}>×</button></div>):<Empty text="Your trusted contacts will appear here once added."/>}</section></div></>;
}

function Reports({ user }) {
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=d.toISOString().slice(0,10);const logs=user.logs.filter(l=>l.date===key);return {key,label:d.toLocaleDateString([],{weekday:"short"}),taken:logs.filter(l=>l.status==="Taken").length,skipped:logs.filter(l=>l.status==="Skipped").length};});
  const max=Math.max(1,...days.map(d=>d.taken+d.skipped));
  const all=user.logs; const taken=all.filter(l=>l.status==="Taken").length; const skipped=all.filter(l=>l.status==="Skipped").length;
  const exportCsv=()=>{const rows=[["Date","Medicine","Dose","Scheduled time","Status"],...all.map(l=>[l.date,l.medicineName,l.dose,l.time,l.status])];const csv=rows.map(r=>r.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="medimate-report.csv";a.click();URL.revokeObjectURL(a.href);};
  return <><PageTitle title="Reports & progress" desc="A simple view of the check-ins recorded in this browser." action={<button className="outline-btn" onClick={exportCsv} disabled={!all.length}>↓ Export CSV</button>}/><div className="stat-grid"><Stat label="Recorded doses" value={all.length} detail="All saved check-ins" icon="▤"/><Stat label="Marked taken" value={taken} detail="Recorded as taken" icon="✓"/><Stat label="Marked skipped" value={skipped} detail="Recorded as skipped" icon="—"/></div><section className="panel"><PageTitle title="Last 7 days" desc="Recorded check-ins by day"/>{all.length?<div className="chart-area"><div className="chart-y"><span>{max}</span><span>{Math.ceil(max/2)}</span><span>0</span></div><div className="bar-chart">{days.map(d=><div className="bar-column" key={d.key}><div className="bar-stack" title={`${d.taken} taken, ${d.skipped} skipped`}><div className="bar-taken" style={{height:`${d.taken/max*100}%`}}/><div className="bar-skipped" style={{height:`${d.skipped/max*100}%`}}/></div><small>{d.label}</small></div>)}</div><div className="chart-legend"><span><i className="dot teal"/>Taken</span><span><i className="dot amber"/>Skipped</span></div></div>:<Empty text="Your progress chart will appear after you record your first dose."/>}</section><section className="panel"><PageTitle title="Recent activity" desc="Your latest medication check-ins"/>{all.length?<div className="activity-list">{[...all].reverse().slice(0,12).map(l=><div className="activity-row" key={l.id}><div className={`activity-symbol ${l.status==="Taken"?"good":"warn"}`}>{l.status==="Taken"?"✓":"—"}</div><div><b>{l.medicineName}</b><small>{l.date} · {timeLabel(l.time)} · {l.dose}</small></div><span className={`log-status ${l.status==="Taken"?"taken":"skipped"}`}>{l.status}</span></div>)}</div>:<Empty text="No activity recorded yet."/>}</section></>;
}

function Profile({ user, updateUser, setToast }) {
  const [form,setForm]=useState({name:user.name,age:user.age||"",emergency:user.emergency||""});
  useEffect(()=>setForm({name:user.name,age:user.age||"",emergency:user.emergency||""}),[user.name,user.age,user.emergency]);
  const save=e=>{e.preventDefault();updateUser({name:form.name.trim(),age:form.age,emergency:form.emergency.trim()});setToast("Profile updated.");};
  return <><PageTitle title="My profile" desc="Manage the personal details shown in your MediMate account."/><section className="panel profile-panel"><div className="profile-heading"><div className="profile-avatar">{user.name.charAt(0).toUpperCase()}</div><div><h3>{user.name}</h3><p>{user.email}</p></div></div><form onSubmit={save} className="medicine-form"><label>Full name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></label><label>Age (optional)<input type="number" min="1" max="120" value={form.age} onChange={e=>setForm({...form,age:e.target.value})} placeholder="Age"/></label><label className="wide-field">Emergency contact details (optional)<input value={form.emergency} onChange={e=>setForm({...form,emergency:e.target.value})} placeholder="Name and contact details"/></label><div className="form-actions"><button className="primary-btn">Save profile</button></div></form></section><div className="privacy-card"><b>About your information</b><p>This presentation version stores account and medication data in this browser's local storage. It is not encrypted, not synced between devices, and is not suitable for real patient information. Use fictional data only.</p></div></>;
}

export default App;
