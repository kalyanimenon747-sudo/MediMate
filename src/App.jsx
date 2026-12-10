
import React, { useEffect, useState } from "react";

const STORE = "medimate_demo_v1";

const todayKey = () => new Date().toISOString().slice(0, 10);

const uid = () =>
  `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const readStore = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {
      users: {},
      session: null
    };
  } catch {
    return { users: {}, session: null };
  }
};

const writeStore = data => {
  localStorage.setItem(STORE, JSON.stringify(data));
};

const blankUser = (name, email, password) => ({
  name,
  email,
  password,
  age: "",
  emergency: "",
  medicines: [],
  contacts: [],
  logs: []
});

const timeLabel = time => {
  if (!time) return "Time not set";

  const [h, m] = time.split(":").map(Number);

  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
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

  const [auth, setAuth] = useState({
    name: "",
    email: "",
    password: ""
  });

  const [notifyPermission, setNotifyPermission] = useState(
    "Notification" in window
      ? Notification.permission
      : "unsupported"
  );

  useEffect(() => {
    writeStore(store);
  }, [store]);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(""), 3200);

    return () => clearTimeout(timer);
  }, [toast]);

  const updateUser = patch => {
    if (!user) return;

    const next = { ...user, ...patch };

    setUser(next);

    setStore(s => ({
      ...s,
      users: {
        ...s.users,
        [user.email]: next
      }
    }));
  };

  const login = e => {
    e.preventDefault();

    const email = auth.email.trim().toLowerCase();

    if (!EMAIL_PATTERN.test(email)) {
      setToast("Please enter a valid email address.");
      return;
    }

    const existing = store.users[email];

    if (authMode === "register") {
      if (!auth.name.trim() || auth.password.length < 6) {
        setToast(
          "Enter your name and a password with at least 6 characters."
        );
        return;
      }

      if (existing) {
        setToast("This account already exists. Please sign in.");
        return;
      }

      const created = blankUser(
        auth.name.trim(),
        email,
        auth.password
      );

      const nextStore = {
        ...store,
        users: {
          ...store.users,
          [email]: created
        },
        session: email
      };

      setStore(nextStore);
      setUser(created);
      setPage("Overview");
      setToast("Welcome to MediMate!");
    } else {
      if (!existing || existing.password !== auth.password) {
        setToast("Incorrect email or password.");
        return;
      }

      setStore({
        ...store,
        session: email
      });

      setUser(existing);
      setPage("Overview");
      setToast(`Welcome back, ${existing.name.split(" ")[0]}!`);
    }
  };

  const logout = () => {
    setStore({
      ...store,
      session: null
    });

    setUser(null);

    setAuth({
      name: "",
      email: "",
      password: ""
    });

    setAuthMode("login");
  };

  const recordDose = (medicineId, time, status) => {
    const med = user.medicines.find(
      m => m.id === medicineId
    );

    if (!med) return;

    const exists = user.logs.findIndex(
      l =>
        l.date === todayKey() &&
        l.medicineId === medicineId &&
        l.time === time
    );

    const entry = {
      id: uid(),
      date: todayKey(),
      medicineId,
      medicineName: med.name,
      dose: med.dose,
      time,
      status,
      recordedAt: new Date().toISOString()
    };

    const logs = [...user.logs];

    if (exists >= 0) {
      logs[exists] = {
        ...logs[exists],
        ...entry,
        id: logs[exists].id
      };
    } else {
      logs.push(entry);
    }

    updateUser({ logs });

    setToast(
      status === "Taken"
        ? "Dose marked as taken."
        : "Dose marked as skipped."
    );
  };

  // Reminder checking while MediMate is open
  useEffect(() => {
    if (!user) return;

    const check = () => {
      const now = new Date();

      const hhmm =
        `${String(now.getHours()).padStart(2, "0")}:` +
        `${String(now.getMinutes()).padStart(2, "0")}`;

      user.medicines.forEach(m => {
        (m.times || []).forEach(t => {
          const key =
            `medimate_notice_${user.email}_${todayKey()}_${m.id}_${t}`;

          if (t === hhmm && !localStorage.getItem(key)) {
            const alreadyLogged = user.logs.some(
              l =>
                l.date === todayKey() &&
                l.medicineId === m.id &&
                l.time === t
            );

            if (!alreadyLogged) {
              setToast(
                `Reminder: ${m.name} (${m.dose}) is scheduled now.`
              );

              if (
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                try {
                  new Notification("MediMate medication reminder", {
                    body: `${m.name} · ${m.dose}`
                  });
                } catch {}
              }
            }

            localStorage.setItem(key, "1");
          }
        });
      });
    };

    check();

    const timer = setInterval(check, 15000);

    return () => clearInterval(timer);
  }, [user?.email, user?.medicines, user?.logs]);

  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      setNotifyPermission("unsupported");
      setToast("This browser does not support notifications.");
      return;
    }

    try {
      const result = await Notification.requestPermission();

      setNotifyPermission(result);

      if (result === "granted") {
        new Notification("MediMate is ready", {
          body: "Browser notification test successful."
        });

        setToast(
          "Notifications enabled. Keep MediMate open for reminders."
        );
      } else {
        setToast("Notification permission was not granted.");
      }
    } catch {
      setToast("Could not request notification permission.");
    }
  };

  if (!user) {
    return (
      <AuthScreen
        auth={auth}
        setAuth={setAuth}
        mode={authMode}
        setMode={setAuthMode}
        onSubmit={login}
        toast={toast}
      />
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">✚</div>
          <div>
            <b>MediMate</b>
            <small>Medication companion</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {[
            ["Overview", "⌂"],
            ["My medicines", "▤"],
            ["Reminders", "◷"],
            ["Care circle", "♡"],
            ["Reports", "▥"],
            ["My profile", "○"]
          ].map(([label, icon]) => (
            <button
              key={label}
              className={`nav-item ${page === label ? "active" : ""}`}
              onClick={() => setPage(label)}
            >
              <span>{icon}</span>
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="mini-user">
            <div className="avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>

            <div className="mini-user-text">
              <b>{user.name}</b>
              <small>{user.email}</small>
            </div>
          </div>

          <button className="signout" onClick={logout}>
            ↪ Sign out
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="eyebrow">
              YOUR PERSONAL CARE SPACE
            </span>
            <h1>{page}</h1>
          </div>

          <div className="top-actions">
            <span className="today-pill">
              ◷{" "}
              {new Date().toLocaleDateString([], {
                weekday: "short",
                month: "short",
                day: "numeric"
              })}
            </span>

            <div className="avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="content">
          {page === "Overview" && (
            <Overview
              user={user}
              setPage={setPage}
              recordDose={recordDose}
            />
          )}

          {page === "My medicines" && (
            <Medicines
              user={user}
              updateUser={updateUser}
              setToast={setToast}
            />
          )}

          {page === "Reminders" && (
            <Reminders
              user={user}
              recordDose={recordDose}
              permission={notifyPermission}
              enableNotifications={enableNotifications}
            />
          )}

          {page === "Care circle" && (
            <CareCircle
              user={user}
              updateUser={updateUser}
              setToast={setToast}
            />
          )}

          {page === "Reports" && (
            <Reports user={user} />
          )}

          {page === "My profile" && (
            <Profile
              user={user}
              updateUser={updateUser}
              setToast={setToast}
            />
          )}

          <div className="disclaimer">
            MediMate is a demonstration project, not a medical device.
            Always follow instructions from your healthcare professional.
          </div>
        </div>
      </main>

      {toast && (
        <div className="toast" role="status">
          <span>✓</span>
          {toast}
        </div>
      )}
    </div>
  );
}

function AuthScreen({
  auth,
  setAuth,
  mode,
  setMode,
  onSubmit,
  toast
}) {
  return (
    <div className="auth-page">
      <div className="auth-decoration">
        <div className="auth-brand">
          <div className="brand-mark">✚</div>
          <b>MediMate</b>
        </div>

        <div className="auth-message">
          <span className="eyebrow light">
            A LITTLE MORE PEACE OF MIND
          </span>

          <h1>
            Your health.<br />
            Your schedule.<br />
            <em>Your care.</em>
          </h1>

          <p>
            A calmer, clearer way to keep track of your daily
            medicines and routines.
          </p>

          <div className="decor-card">
            <span>♡</span>
            <div>
              <b>Care that fits your day</b>
              <small>
                Simple tools. Clear reminders. Helpful progress.
              </small>
            </div>
          </div>
        </div>

        <div className="auth-foot">
          A medication companion for everyday routines.
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-form-wrap">
          <div className="mobile-brand">
            <div className="brand-mark">✚</div>
            <b>MediMate</b>
          </div>

          <span className="eyebrow">WELCOME TO MEDIMATE</span>

          <h2>
            {mode === "login"
              ? "Welcome back"
              : "Create your account"}
          </h2>

          <p className="muted">
            {mode === "login"
              ? "Sign in to view your personal care space."
              : "Let's set up your personal care space."}
          </p>

          <form onSubmit={onSubmit} className="form-stack">
            {mode === "register" && (
              <label>
                Full name
                <input
                  value={auth.name}
                  onChange={e =>
                    setAuth({ ...auth, name: e.target.value })
                  }
                  placeholder="Enter your name"
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                value={auth.email}
                onChange={e =>
                  setAuth({ ...auth, email: e.target.value })
                }
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={auth.password}
                onChange={e =>
                  setAuth({ ...auth, password: e.target.value })
                }
                placeholder={
                  mode === "register"
                    ? "At least 6 characters"
                    : "Enter your password"
                }
                minLength={mode === "register" ? 6 : undefined}
                required
              />
            </label>

            <button className="primary-btn full-btn">
              {mode === "login" ? "Sign in" : "Create account"}
              <span>→</span>
            </button>
          </form>

          <p className="switch-auth">
            {mode === "login"
              ? "New to MediMate?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() =>
                setMode(mode === "login" ? "register" : "login")
              }
            >
              {mode === "login"
                ? "Create an account"
                : "Sign in"}
            </button>
          </p>

          {toast && (
            <div className="inline-alert">{toast}</div>
          )}

          <div className="privacy-note">
            Account information is stored only in this browser.
            Use fictional demo details, not real patient information.
          </div>
        </div>
      </div>
    </div>
  );
}

function PageTitle({ title, subtitle }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      <p className="muted">{subtitle}</p>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <h2>{value}</h2>
    </div>
  );
}

function Empty({ message }) {
  return <p className="muted">{message}</p>;
}

function Overview({ user, setPage, recordDose }) {
  const today = todayKey();

  const doses = user.medicines.flatMap(m =>
    (m.times || []).map(time => ({
      medicine: m,
      time,
      log: user.logs.find(
        l =>
          l.date === today &&
          l.medicineId === m.id &&
          l.time === time
      )
    }))
  );

  const taken = doses.filter(
    d => d.log?.status === "Taken"
  ).length;

  const pending = doses.filter(d => !d.log).length;

  return (
    <div className="page-content">
      <PageTitle
        title={`Hello, ${user.name.split(" ")[0]}!`}
        subtitle="Here's your medication overview for today."
      />

      <div className="stats-grid">
        <Stat label="Total medicines" value={user.medicines.length} />
        <Stat label="Today's doses" value={doses.length} />
        <Stat label="Taken" value={taken} />
        <Stat label="Pending" value={pending} />
      </div>

      <div className="panel">
        <h3>Today's medication schedule</h3>

        {doses.length === 0 ? (
          <Empty message="No medicines added yet. Add your first medicine to get started." />
        ) : (
          doses
            .sort((a, b) => a.time.localeCompare(b.time))
            .map(d => (
              <div
                className="list-row"
                key={`${d.medicine.id}-${d.time}`}
              >
                <div>
                  <b>{d.medicine.name}</b>
                  <p>
                    {d.medicine.dose} · {timeLabel(d.time)}
                  </p>
                  <small>{d.log?.status || "Pending"}</small>
                </div>

                {!d.log && (
                  <button
                    className="primary-btn"
                    onClick={() =>
                      recordDose(d.medicine.id, d.time, "Taken")
                    }
                  >
                    Mark taken
                  </button>
                )}
              </div>
            ))
        )}
      </div>

      <button
        className="primary-btn"
        onClick={() => setPage("My medicines")}
      >
        + Add a medicine
      </button>
    </div>
  );
}

function Medicines({ user, updateUser, setToast }) {
  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [time, setTime] = useState("");
  const [editing, setEditing] = useState(null);

  const reset = () => {
    setName("");
    setDose("");
    setTime("");
    setEditing(null);
  };

  const saveMedicine = e => {
    e.preventDefault();

    if (!name.trim() || !dose.trim() || !time) {
      setToast("Please complete all medicine details.");
      return;
    }

    const medicine = {
      id: editing || uid(),
      name: name.trim(),
      dose: dose.trim(),
      times: [time]
    };

    const medicines = editing
      ? user.medicines.map(m =>
          m.id === editing ? medicine : m
        )
      : [...user.medicines, medicine];

    updateUser({ medicines });
    setToast(editing ? "Medicine updated." : "Medicine added.");
    reset();
  };

  const editMedicine = medicine => {
    setEditing(medicine.id);
    setName(medicine.name);
    setDose(medicine.dose);
    setTime(medicine.times?.[0] || "");
  };

  const deleteMedicine = id => {
    if (!window.confirm("Delete this medicine?")) return;

    updateUser({
      medicines: user.medicines.filter(m => m.id !== id),
      logs: user.logs.filter(l => l.medicineId !== id)
    });

    setToast("Medicine deleted.");
  };

  return (
    <div className="page-content">
      <PageTitle
        title="My medicines"
        subtitle="Manage your medication list and schedules."
      />

      <div className="panel">
        <h3>{editing ? "Edit medicine" : "Add a medicine"}</h3>

        <form className="form-stack" onSubmit={saveMedicine}>
          <label>
            Medicine name
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Medicine A"
              required
            />
          </label>

          <label>
            Dose
            <input
              value={dose}
              onChange={e => setDose(e.target.value)}
              placeholder="e.g. 1 tablet"
              required
            />
          </label>

          <label>
            Reminder time
            <input
              type="time"
              value={time}
              onChange={e => setTime(e.target.value)}
              required
            />
          </label>

          <div className="button-row">
            <button className="primary-btn">
              {editing ? "Save changes" : "Add medicine"}
            </button>

            {editing && (
              <button
                type="button"
                className="secondary-btn"
                onClick={reset}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="panel">
        <h3>Your medicine list</h3>

        {user.medicines.length === 0 ? (
          <Empty message="No medicines added yet." />
        ) : (
          user.medicines.map(m => (
            <div className="list-row" key={m.id}>
              <div>
                <b>{m.name}</b>
                <p>{m.dose}</p>
                <small>
                  {(m.times || []).map(timeLabel).join(", ")}
                </small>
              </div>

              <div className="button-row">
                <button
                  className="secondary-btn"
                  onClick={() => editMedicine(m)}
                >
                  Edit
                </button>

                <button
                  className="secondary-btn"
                  onClick={() => deleteMedicine(m.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Reminders({
  user,
  recordDose,
  permission,
  enableNotifications
}) {
  const today = todayKey();

  const doses = user.medicines
    .flatMap(m =>
      (m.times || []).map(time => ({
        medicine: m,
        time,
        log: user.logs.find(
          l =>
            l.date === today &&
            l.medicineId === m.id &&
            l.time === time
        )
      }))
    )
    .sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="page-content">
      <PageTitle
        title="Reminders"
        subtitle="View today's scheduled doses and track them."
      />

      <div className="panel">
        <h3>Browser notifications</h3>
        <p className="muted">
          Permission status: {permission}
        </p>

        <button
          className="primary-btn"
          onClick={enableNotifications}
        >
          Enable notifications
        </button>

        <p className="muted">
          Keep MediMate open for scheduled reminder checks.
        </p>
      </div>

      <div className="panel">
        <h3>Today's reminders</h3>

        {doses.length === 0 ? (
          <Empty message="No reminders scheduled. Add a medicine first." />
        ) : (
          doses.map(d => (
            <div
              className="list-row"
              key={`${d.medicine.id}-${d.time}`}
            >
              <div>
                <b>{d.medicine.name}</b>
                <p>
                  {d.medicine.dose} · {timeLabel(d.time)}
                </p>
                <small>{d.log?.status || "Pending"}</small>
              </div>

              {!d.log && (
                <div className="button-row">
                  <button
                    className="primary-btn"
                    onClick={() =>
                      recordDose(d.medicine.id, d.time, "Taken")
                    }
                  >
                    Taken
                  </button>

                  <button
                    className="secondary-btn"
                    onClick={() =>
                      recordDose(d.medicine.id, d.time, "Skipped")
                    }
                  >
                    Skip
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CareCircle({ user, updateUser, setToast }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [relation, setRelation] = useState("");

  const addContact = e => {
    e.preventDefault();

    const value = contact.trim();

    const validEmail =
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

    const validPhone = /^\d{10}$/.test(value);

    if (!name.trim() || (!validEmail && !validPhone)) {
      setToast(
        "Enter a name and a valid email or 10-digit phone number."
      );
      return;
    }

    updateUser({
      contacts: [
        ...user.contacts,
        {
          id: uid(),
          name: name.trim(),
          contact: value,
          relation: relation.trim()
        }
      ]
    });

    setName("");
    setContact("");
    setRelation("");
    setToast("Care circle contact added.");
  };

  const removeContact = id => {
    updateUser({
      contacts: user.contacts.filter(c => c.id !== id)
    });

    setToast("Contact removed.");
  };

  return (
    <div className="page-content">
      <PageTitle
        title="Care circle"
        subtitle="Keep your trusted contacts organised."
      />

      <div className="panel">
        <h3>Add a contact</h3>

        <form className="form-stack" onSubmit={addContact}>
          <label>
            Name
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </label>

          <label>
            Email or 10-digit phone
            <input
              value={contact}
              onChange={e => setContact(e.target.value)}
              required
            />
          </label>

          <label>
            Relationship
            <input
              value={relation}
              onChange={e => setRelation(e.target.value)}
              placeholder="e.g. Family"
            />
          </label>

          <button className="primary-btn">Add contact</button>
        </form>
      </div>

      <div className="panel">
        <h3>Your contacts</h3>

        {user.contacts.length === 0 ? (
          <Empty message="No contacts added yet." />
        ) : (
          user.contacts.map(c => (
            <div className="list-row" key={c.id}>
              <div>
                <b>{c.name}</b>
                <p>{c.contact}</p>
                <small>{c.relation}</small>
              </div>

              <button
                className="secondary-btn"
                onClick={() => removeContact(c.id)}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Reports({ user }) {
  const today = todayKey();

  const recent = user.logs.filter(log => {
    const days =
      (new Date(today) - new Date(log.date)) / 86400000;

    return days >= 0 && days < 7;
  });

  const taken = recent.filter(
    l => l.status === "Taken"
  ).length;

  const skipped = recent.filter(
    l => l.status === "Skipped"
  ).length;

  const total = taken + skipped;

  const percentage = total
    ? Math.round((taken / total) * 100)
    : 0;

  const exportCSV = () => {
    const rows = [
      ["Date", "Medicine", "Dose", "Time", "Status"],
      ...recent.map(l => [
        l.date,
        l.medicineName,
        l.dose,
        l.time,
        l.status
      ])
    ];

    const csv = rows
      .map(row =>
        row
          .map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv" })
    );

    const link = document.createElement("a");

    link.href = url;
    link.download = "medimate-report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-content">
      <PageTitle
        title="Reports"
        subtitle="A summary of your recorded doses over the last seven days."
      />

      <div className="stats-grid">
        <Stat label="Taken" value={taken} />
        <Stat label="Skipped" value={skipped} />
        <Stat label="Recorded doses" value={total} />
        <Stat label="Taken percentage" value={`${percentage}%`} />
      </div>

      <div className="panel">
        <h3>Recent dose history</h3>

        {recent.length === 0 ? (
          <Empty message="No dose history recorded in the last seven days." />
        ) : (
          recent
            .slice()
            .reverse()
            .map(log => (
              <div className="list-row" key={log.id}>
                <div>
                  <b>{log.medicineName}</b>
                  <p>
                    {log.date} · {timeLabel(log.time)}
                  </p>
                </div>
                <small>{log.status}</small>
              </div>
            ))
        )}

        <button className="primary-btn" onClick={exportCSV}>
          Export report as CSV
        </button>
      </div>
    </div>
  );
}

function Profile({ user, updateUser, setToast }) {
  const [name, setName] = useState(user.name);
  const [age, setAge] = useState(user.age || "");
  const [emergency, setEmergency] = useState(
    user.emergency || ""
  );

  const saveProfile = e => {
    e.preventDefault();

    if (!name.trim()) {
      setToast("Please enter your name.");
      return;
    }

    updateUser({
      name: name.trim(),
      age,
      emergency: emergency.trim()
    });

    setToast("Profile updated.");
  };

  return (
    <div className="page-content">
      <PageTitle
        title="My profile"
        subtitle="Manage your personal details."
      />

      <div className="panel">
        <form className="form-stack" onSubmit={saveProfile}>
          <label>
            Full name
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </label>

          <label>
            Email address
            <input value={user.email} disabled />
          </label>

          <label>
            Age
            <input
              type="number"
              min="1"
              max="120"
              value={age}
              onChange={e => setAge(e.target.value)}
            />
          </label>

          <label>
            Emergency contact
            <input
              value={emergency}
              onChange={e => setEmergency(e.target.value)}
              placeholder="Optional"
            />
          </label>

          <button className="primary-btn">
            Save profile
          </button>
        </form>
      </div>
    </div>
  );
}

export default App;
