window.Register = {
  data() {
    return {
      role: "student",
      form: {
        username: "", email: "", password: "",
        name: "", branch: "", cgpa: "", grad_year: "",
        company_name: "", hr_contact: "", website: "", description: "",
      },
      error: "", success: "",
    };
  },
  computed: { store() { return this.$store; } },
  methods: {
    async submit() {
      this.error = ""; this.success = "";
      const { ok, data } = await this.$api("/auth/register", {
        method: "POST",
        body: Object.assign({ role: this.role }, this.form),
      });
      if (ok) {
        this.success = "Registered! Redirecting to login...";
        setTimeout(() => (this.store.authView = "login"), 1200);
      } else {
        this.error = (data && data.msg) || "registration failed";
      }
    },
  },
  template: `
  <div class="row justify-content-center">
    <div class="col-md-6">
      <div class="card shadow-sm">
        <div class="card-body">
          <h4 class="card-title mb-3">Register</h4>
          <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
          <div v-if="success" class="alert alert-success py-2">{{ success }}</div>
          <form @submit.prevent="submit">
            <div class="mb-3">
              <label class="form-label">I am a</label>
              <select v-model="role" class="form-select">
                <option value="student">Student</option>
                <option value="company">Company</option>
              </select>
            </div>
            <div class="row">
              <div class="col-md-6 mb-3">
                <label class="form-label">Username</label>
                <input v-model="form.username" class="form-control" required />
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">Email</label>
                <input v-model="form.email" type="email" class="form-control" required />
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Password</label>
              <input v-model="form.password" type="password" class="form-control" required />
            </div>

            <div v-if="role === 'student'" class="row">
              <div class="col-md-6 mb-3">
                <label class="form-label">Full name</label>
                <input v-model="form.name" class="form-control" />
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">Branch</label>
                <input v-model="form.branch" class="form-control" placeholder="e.g. CSE" />
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">CGPA</label>
                <input v-model="form.cgpa" type="number" step="0.01" min="0" max="10" class="form-control" />
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">Graduation year</label>
                <input v-model="form.grad_year" type="number" class="form-control" placeholder="2026" />
              </div>
            </div>

            <div v-else class="row">
              <div class="col-md-6 mb-3">
                <label class="form-label">Company name</label>
                <input v-model="form.company_name" class="form-control" />
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">HR contact</label>
                <input v-model="form.hr_contact" class="form-control" />
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">Website</label>
                <input v-model="form.website" class="form-control" />
              </div>
              <div class="col-12 mb-3">
                <label class="form-label">Description</label>
                <textarea v-model="form.description" class="form-control" rows="2"></textarea>
              </div>
            </div>

            <button class="btn btn-primary w-100">Register</button>
          </form>
          <p class="mt-3 mb-0 text-center">
            Already have an account?
            <a href="#" @click.prevent="store.authView = 'login'">Login</a>
          </p>
        </div>
      </div>
    </div>
  </div>`,
};
