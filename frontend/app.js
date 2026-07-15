// Backend API base. Works whether the page is served by Flask (port 5000)
// or opened via Live Server, because the backend enables CORS.
const API = "http://localhost:5000/api";

// --- Shared reactive store (auth state) ---
const store = Vue.reactive({
  token: localStorage.getItem("ppa_token") || "",
  role: localStorage.getItem("ppa_role") || "",
  username: localStorage.getItem("ppa_username") || "",
  authView: "login", // 'login' or 'register' when logged out
});

function setAuth(token, role, username) {
  store.token = token;
  store.role = role;
  store.username = username;
  localStorage.setItem("ppa_token", token);
  localStorage.setItem("ppa_role", role);
  localStorage.setItem("ppa_username", username);
}

function logout() {
  store.token = store.role = store.username = "";
  localStorage.removeItem("ppa_token");
  localStorage.removeItem("ppa_role");
  localStorage.removeItem("ppa_username");
  store.authView = "login";
}

// --- Fetch wrapper: adds auth header, JSON handling, 401 -> logout ---
async function api(path, opts = {}) {
  const headers = Object.assign({}, opts.headers);
  if (store.token) headers["Authorization"] = "Bearer " + store.token;
  if (opts.body && !(opts.body instanceof FormData) && typeof opts.body === "object") {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(opts.body);
  }
  // For FormData (file upload) let the browser set the multipart Content-Type.
  let res;
  try {
    res = await fetch(API + path, Object.assign({}, opts, { headers }));
  } catch (e) {
    return { ok: false, status: 0, data: { msg: "cannot reach server - is Flask running on :5000?" } };
  }
  if (res.status === 401) logout();
  let data = null;
  try { data = await res.json(); } catch (e) {}
  return { ok: res.ok, status: res.status, data };
}

// --- Root component ---
const App = {
  computed: {
    store() { return store; },
    currentView() {
      if (!store.token) return store.authView === "register" ? "Register" : "Login";
      return { admin: "AdminDashboard", company: "CompanyDashboard", student: "StudentDashboard" }[store.role] || "Login";
    },
  },
  methods: { logout },
  template: `
    <nav class="navbar navbar-dark bg-dark px-3 mb-4">
      <span class="navbar-brand mb-0 h1">Placement Portal</span>
      <div v-if="store.token" class="d-flex align-items-center text-white gap-3">
        <span>{{ store.username }}
          <span class="badge bg-secondary text-capitalize">{{ store.role }}</span>
        </span>
        <button class="btn btn-outline-light btn-sm" @click="logout">Logout</button>
      </div>
    </nav>
    <div class="container pb-5">
      <component :is="currentView"></component>
    </div>`,
};

const app = Vue.createApp(App);
app.component("Login", window.Login);
app.component("Register", window.Register);
app.component("AdminDashboard", window.AdminDashboard);
app.component("CompanyDashboard", window.CompanyDashboard);
app.component("StudentDashboard", window.StudentDashboard);

// Expose shared helpers to all components
app.config.globalProperties.$api = api;
app.config.globalProperties.$store = store;
app.config.globalProperties.$setAuth = setAuth;
app.config.globalProperties.$logout = logout;
app.config.globalProperties.$apiBase = API;

app.mount("#app");
