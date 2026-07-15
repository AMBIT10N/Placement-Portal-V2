window.CompanyDashboard = {
  data() {
    return {
      profile: {}, drives: [], msg: "", error: "",
      newDrive: { job_title: "", job_description: "", salary: "", location: "",
                  eligible_branch: "", min_cgpa: "", eligible_year: "", deadline: "" },
      selectedDrive: null, applicants: [],
    };
  },
  computed: {
    approved() { return this.profile.approval_status === "approved"; },
  },
  methods: {
    async load() {
      this.profile = (await this.$api("/company/me")).data || {};
      this.drives = (await this.$api("/company/drives")).data || [];
    },
    async createDrive() {
      this.msg = ""; this.error = "";
      const { ok, data } = await this.$api("/company/drives", { method: "POST", body: this.newDrive });
      if (ok) {
        this.msg = data.msg;
        this.newDrive = { job_title: "", job_description: "", salary: "", location: "",
                          eligible_branch: "", min_cgpa: "", eligible_year: "", deadline: "" };
        await this.load();
      } else {
        this.error = (data && data.msg) || "could not create drive";
      }
    },
    async viewApplicants(drive) {
      this.selectedDrive = drive;
      this.applicants = (await this.$api(`/company/drives/${drive.id}/applications`)).data || [];
    },
    async updateStatus(app, status) {
      await this.$api(`/company/applications/${app.id}`, { method: "PATCH", body: { status } });
      app.status = status;
    },
    async viewResume(studentId) {
      const res = await fetch(this.$apiBase + "/student/resume/" + studentId, {
        headers: { Authorization: "Bearer " + this.$store.token },
      });
      if (!res.ok) { alert("Could not open resume"); return; }
      const blob = await res.blob();
      window.open(URL.createObjectURL(blob), "_blank");
    },
    badge(s) {
      return { approved: "success", selected: "success", pending: "warning text-dark",
               applied: "primary", shortlisted: "info text-dark",
               rejected: "danger", closed: "secondary" }[s] || "secondary";
    },
  },
  mounted() { this.load(); },
  template: `
  <div>
    <h3 class="mb-3">Company Dashboard</h3>

    <div class="card mb-4"><div class="card-body">
      <h5>{{ profile.company_name }}
        <span class="badge" :class="'bg-'+badge(profile.approval_status)">{{ profile.approval_status }}</span>
      </h5>
      <p class="mb-1 text-muted">{{ profile.description }}</p>
      <small class="text-muted">HR: {{ profile.hr_contact }} &nbsp;|&nbsp; {{ profile.website }}</small>
      <div v-if="!approved" class="alert alert-warning py-2 mt-3 mb-0">
        Your company is awaiting admin approval. You can create drives once approved.
      </div>
    </div></div>

    <div class="row">
      <div class="col-lg-5 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>Create Placement Drive</h5>
          <div v-if="msg" class="alert alert-success py-2">{{ msg }}</div>
          <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
          <form @submit.prevent="createDrive">
            <fieldset :disabled="!approved">
              <div class="mb-2">
                <label class="form-label">Job title</label>
                <input v-model="newDrive.job_title" class="form-control" required />
              </div>
              <div class="mb-2">
                <label class="form-label">Job description</label>
                <textarea v-model="newDrive.job_description" class="form-control" rows="2"></textarea>
              </div>
              <div class="row">
                <div class="col-6 mb-2">
                  <label class="form-label">Salary</label>
                  <input v-model="newDrive.salary" type="number" class="form-control" />
                </div>
                <div class="col-6 mb-2">
                  <label class="form-label">Location</label>
                  <input v-model="newDrive.location" class="form-control" />
                </div>
                <div class="col-6 mb-2">
                  <label class="form-label">Eligible branch</label>
                  <input v-model="newDrive.eligible_branch" class="form-control" placeholder="Any" />
                </div>
                <div class="col-6 mb-2">
                  <label class="form-label">Min CGPA</label>
                  <input v-model="newDrive.min_cgpa" type="number" step="0.01" class="form-control" />
                </div>
                <div class="col-6 mb-2">
                  <label class="form-label">Eligible grad year</label>
                  <input v-model="newDrive.eligible_year" type="number" class="form-control" placeholder="0 = any" />
                </div>
                <div class="col-6 mb-2">
                  <label class="form-label">Deadline</label>
                  <input v-model="newDrive.deadline" type="date" class="form-control" />
                </div>
              </div>
              <button class="btn btn-primary w-100 mt-2">Create drive</button>
            </fieldset>
          </form>
        </div></div>
      </div>

      <div class="col-lg-7 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>My Drives</h5>
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Title</th><th>Status</th><th>Applicants</th><th></th></tr></thead>
            <tbody>
              <tr v-for="d in drives" :key="d.id">
                <td>{{ d.job_title }}</td>
                <td><span class="badge" :class="'bg-'+badge(d.status)">{{ d.status }}</span></td>
                <td>{{ d.applicant_count }}</td>
                <td class="text-end">
                  <button class="btn btn-outline-primary btn-sm" @click="viewApplicants(d)">Applicants</button>
                </td>
              </tr>
              <tr v-if="!drives.length"><td colspan="4" class="text-muted">No drives yet.</td></tr>
            </tbody>
          </table>
        </div></div>
      </div>
    </div>

    <div v-if="selectedDrive" class="card mb-4"><div class="card-body">
      <h5>Applicants — {{ selectedDrive.job_title }}
        <button class="btn-close float-end" @click="selectedDrive = null"></button>
      </h5>
      <table class="table table-sm align-middle mb-0">
        <thead><tr><th>Name</th><th>Branch</th><th>CGPA</th><th>Resume</th><th>Status</th><th>Set status</th></tr></thead>
        <tbody>
          <tr v-for="a in applicants" :key="a.id">
            <td>{{ a.student_name }}</td><td>{{ a.branch }}</td><td>{{ a.cgpa }}</td>
            <td><a v-if="a.resume_url" href="#" @click.prevent="viewResume(a.student_id)">view</a><span v-else class="text-muted">—</span></td>
            <td><span class="badge" :class="'bg-'+badge(a.status)">{{ a.status }}</span></td>
            <td>
              <select class="form-select form-select-sm" :value="a.status" @change="updateStatus(a, $event.target.value)">
                <option value="applied">applied</option>
                <option value="shortlisted">shortlisted</option>
                <option value="selected">selected</option>
                <option value="rejected">rejected</option>
              </select>
            </td>
          </tr>
          <tr v-if="!applicants.length"><td colspan="6" class="text-muted">No applicants yet.</td></tr>
        </tbody>
      </table>
    </div></div>
  </div>`,
};
