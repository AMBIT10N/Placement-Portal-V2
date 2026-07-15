window.AdminDashboard = {
  data() {
    return {
      stats: {}, companies: [], students: [], drives: [], applications: [],
      companyQ: "", studentQ: "", msg: "",
    };
  },
  computed: {
    pendingCompanies() { return this.companies.filter(c => c.approval_status === "pending"); },
    pendingDrives() { return this.drives.filter(d => d.status === "pending"); },
  },
  methods: {
    async loadAll() {
      this.stats = (await this.$api("/admin/stats")).data || {};
      await this.loadCompanies();
      await this.loadStudents();
      this.drives = (await this.$api("/admin/drives")).data || [];
      this.applications = (await this.$api("/admin/applications")).data || [];
    },
    async loadCompanies() {
      this.companies = (await this.$api("/admin/companies?q=" + encodeURIComponent(this.companyQ))).data || [];
    },
    async loadStudents() {
      this.students = (await this.$api("/admin/students?q=" + encodeURIComponent(this.studentQ))).data || [];
    },
    async companyAction(id, action) {
      await this.$api(`/admin/companies/${id}/${action}`, { method: "POST" });
      this.flash(`Company ${action}d`);
      await this.loadAll();
    },
    async driveAction(id, action) {
      await this.$api(`/admin/drives/${id}/${action}`, { method: "POST" });
      this.flash(`Drive ${action}d`);
      await this.loadAll();
    },
    async toggleActive(id) {
      await this.$api(`/admin/users/${id}/toggle-active`, { method: "POST" });
      await this.loadAll();
    },
    flash(t) { this.msg = t; setTimeout(() => (this.msg = ""), 1500); },
    badge(s) {
      return { approved: "success", selected: "success", pending: "warning text-dark",
               applied: "primary", shortlisted: "info text-dark",
               rejected: "danger", closed: "secondary" }[s] || "secondary";
    },
  },
  mounted() { this.loadAll(); },
  template: `
  <div>
    <h3 class="mb-3">Admin Dashboard</h3>
    <div v-if="msg" class="alert alert-success py-2">{{ msg }}</div>

    <div class="row g-3 mb-4">
      <div class="col"><div class="card text-center"><div class="card-body">
        <div class="display-6">{{ stats.students || 0 }}</div><div class="text-muted">Students</div></div></div></div>
      <div class="col"><div class="card text-center"><div class="card-body">
        <div class="display-6">{{ stats.companies || 0 }}</div><div class="text-muted">Companies</div></div></div></div>
      <div class="col"><div class="card text-center"><div class="card-body">
        <div class="display-6">{{ stats.drives || 0 }}</div><div class="text-muted">Drives</div></div></div></div>
      <div class="col"><div class="card text-center"><div class="card-body">
        <div class="display-6">{{ stats.selected || 0 }}</div><div class="text-muted">Selected</div></div></div></div>
    </div>

    <div class="row">
      <div class="col-lg-6 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>Company Approvals</h5>
          <p v-if="!pendingCompanies.length" class="text-muted mb-0">No pending companies.</p>
          <table v-else class="table table-sm align-middle mb-0">
            <tbody>
              <tr v-for="c in pendingCompanies" :key="c.user_id">
                <td>{{ c.company_name }}</td>
                <td class="text-end">
                  <button class="btn btn-success btn-sm me-1" @click="companyAction(c.user_id,'approve')">Approve</button>
                  <button class="btn btn-outline-danger btn-sm" @click="companyAction(c.user_id,'reject')">Reject</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div></div>
      </div>

      <div class="col-lg-6 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>Drive Approvals</h5>
          <p v-if="!pendingDrives.length" class="text-muted mb-0">No pending drives.</p>
          <table v-else class="table table-sm align-middle mb-0">
            <tbody>
              <tr v-for="d in pendingDrives" :key="d.id">
                <td>{{ d.job_title }} <small class="text-muted">— {{ d.company_name }}</small></td>
                <td class="text-end">
                  <button class="btn btn-success btn-sm me-1" @click="driveAction(d.id,'approve')">Approve</button>
                  <button class="btn btn-outline-danger btn-sm" @click="driveAction(d.id,'reject')">Reject</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div></div>
      </div>
    </div>

    <div class="row">
      <div class="col-lg-6 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>Companies</h5>
          <div class="input-group input-group-sm mb-2">
            <input v-model="companyQ" @keyup.enter="loadCompanies" class="form-control" placeholder="Search companies" />
            <button class="btn btn-outline-secondary" @click="loadCompanies">Search</button>
          </div>
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Name</th><th>Status</th><th></th></tr></thead>
            <tbody>
              <tr v-for="c in companies" :key="c.user_id" :class="{'table-secondary': !c.active}">
                <td>{{ c.company_name }}</td>
                <td><span class="badge" :class="'bg-'+badge(c.approval_status)">{{ c.approval_status }}</span></td>
                <td class="text-end">
                  <button class="btn btn-sm" :class="c.active ? 'btn-outline-danger' : 'btn-outline-success'"
                          @click="toggleActive(c.user_id)">
                    {{ c.active ? 'Blacklist' : 'Reactivate' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div></div>
      </div>

      <div class="col-lg-6 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>Students</h5>
          <div class="input-group input-group-sm mb-2">
            <input v-model="studentQ" @keyup.enter="loadStudents" class="form-control" placeholder="Search students" />
            <button class="btn btn-outline-secondary" @click="loadStudents">Search</button>
          </div>
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Name</th><th>Branch</th><th>CGPA</th><th></th></tr></thead>
            <tbody>
              <tr v-for="s in students" :key="s.user_id" :class="{'table-secondary': !s.active}">
                <td>{{ s.name }}</td><td>{{ s.branch }}</td><td>{{ s.cgpa }}</td>
                <td class="text-end">
                  <button class="btn btn-sm" :class="s.active ? 'btn-outline-danger' : 'btn-outline-success'"
                          @click="toggleActive(s.user_id)">
                    {{ s.active ? 'Blacklist' : 'Reactivate' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div></div>
      </div>
    </div>

    <div class="card mb-4"><div class="card-body">
      <h5>All Student Applications</h5>
      <table class="table table-sm align-middle mb-0">
        <thead><tr><th>#</th><th>Student</th><th>Drive</th><th>Company</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>
          <tr v-for="a in applications" :key="a.id">
            <td>{{ a.id }}</td><td>{{ a.student_name }}</td><td>{{ a.drive_title }}</td>
            <td>{{ a.company_name }}</td><td>{{ a.applied_date }}</td>
            <td><span class="badge" :class="'bg-'+badge(a.status)">{{ a.status }}</span></td>
          </tr>
          <tr v-if="!applications.length"><td colspan="6" class="text-muted">No applications yet.</td></tr>
        </tbody>
      </table>
    </div></div>
  </div>`,
};
