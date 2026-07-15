window.Login = {
  data() {
    return { username: "", password: "", error: "" };
  },
  computed: { store() { return this.$store; } },
  methods: {
    async submit() {
      this.error = "";
      const { ok, data } = await this.$api("/auth/login", {
        method: "POST",
        body: { username: this.username, password: this.password },
      });
      if (ok) this.$setAuth(data.access_token, data.role, data.username);
      else this.error = (data && data.msg) || "login failed";
    },
  },
  template: `
  <div class="row justify-content-center">
    <div class="col-md-5">
      <div class="card shadow-sm">
        <div class="card-body">
          <h4 class="card-title mb-3">Login</h4>
          <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
          <form @submit.prevent="submit">
            <div class="mb-3">
              <label class="form-label">Username</label>
              <input v-model="username" class="form-control" required />
            </div>
            <div class="mb-3">
              <label class="form-label">Password</label>
              <input v-model="password" type="password" class="form-control" required />
            </div>
            <button class="btn btn-primary w-100">Login</button>
          </form>
          <p class="mt-3 mb-1 text-center">
            No account?
            <a href="#" @click.prevent="store.authView = 'register'">Register</a>
          </p>
          <p class="text-muted small mb-0 text-center">Admin login: <code>admin / admin123</code></p>
        </div>
      </div>
    </div>
  </div>`,
};
