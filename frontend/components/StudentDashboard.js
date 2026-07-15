window.StudentDashboard = {
  data() {
    return {
      profile: {}, drives: [], applications: [],
      q: "", onlyEligible: false, msg: "", error: "",
      exportState: "", exportFile: "",
      resumeFile: null, resumeMsg: "",
    };
  },
  methods: {
    async load() {
      this.profile = (await this.$api("/student/me")).data || {};
      await this.loadDrives();
      this.applications = (await this.$api("/student/applications")).data || [];
    },
    async loadDrives() {
      let url = "/student/drives?q=" + encodeURIComponent(this.q);
      if (this.onlyEligible) url += "&eligible=1";
      this.drives = (await this.$api(url)).data || [];
    },
    async saveProfile() {
      this.msg = ""; this.error = "";
      const { ok, data } = await this.$api("/student/me", { method: "PUT", body: this.profile });
      if (ok) this.flash("Profile updated");
      else this.error = (data && data.msg) || "could not save";
    },
    async apply(drive) {
      const { ok, data } = await this.$api(`/student/drives/${drive.id}/apply`, { method: "POST" });
      if (ok) { this.flash("Applied to " + drive.job_title); await this.load(); }
      else this.error = (data && data.msg) || "could not apply";
    },
    async startExport() {
      this.exportState = "PENDING"; this.exportFile = "";
      const { data } = await this.$api("/student/export", { method: "POST" });
      if (!data || !data.task_id) { this.exportState = "FAILURE"; return; }
      this.pollExport(data.task_id);
    },
    async pollExport(taskId) {
      const { data } = await this.$api("/student/export/" + taskId);
      this.exportState = data ? data.state : "FAILURE";
      if (this.exportState === "SUCCESS") { this.exportFile = data.filename; return; }
      if (this.exportState === "FAILURE") return;
      setTimeout(() => this.pollExport(taskId), 1500);
    },
    async downloadExport() {
      const res = await fetch(this.$apiBase + "/student/download/" + this.exportFile, {
        headers: { Authorization: "Bearer " + this.$store.token },
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = this.exportFile; a.click();
      URL.revokeObjectURL(url);
    },
    onResumePicked(e) { this.resumeFile = e.target.files[0] || null; },
    async uploadResume() {
      if (!this.resumeFile) return;
      const fd = new FormData();
      fd.append("resume", this.resumeFile);
      const { ok, data } = await this.$api("/student/resume", { method: "POST", body: fd });
      if (ok) {
        this.profile.resume_url = data.resume_url;
        this.resumeFile = null;
        this.resumeMsg = "Resume uploaded";
        setTimeout(() => (this.resumeMsg = ""), 2000);
      } else {
        this.error = (data && data.msg) || "resume upload failed";
      }
    },
    async viewResume(studentId) {
      const res = await fetch(this.$apiBase + "/student/resume/" + studentId, {
        headers: { Authorization: "Bearer " + this.$store.token },
      });
      if (!res.ok) { this.error = "could not open resume"; return; }
      const blob = await res.blob();
      window.open(URL.createObjectURL(blob), "_blank");
    },
    flash(t) { this.msg = t; this.error = ""; setTimeout(() => (this.msg = ""), 1500); },
    badge(s) {
      return { approved: "success", selected: "success", pending: "warning text-dark",
               applied: "primary", shortlisted: "info text-dark",
               rejected: "danger", closed: "secondary" }[s] || "secondary";
    },
  },
  mounted() { this.load(); },
  template: `
  <div>
    <h3 class="mb-3">Student Dashboard</h3>
    <div v-if="msg" class="alert alert-success py-2">{{ msg }}</div>
    <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>

    <div class="row">
      <div class="col-lg-4 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>My Profile</h5>
          <div class="mb-2"><label class="form-label">Name</label>
            <input v-model="profile.name" class="form-control" /></div>
          <div class="mb-2"><label class="form-label">Branch</label>
            <input v-model="profile.branch" class="form-control" /></div>
          <div class="row">
            <div class="col-6 mb-2"><label class="form-label">CGPA</label>
              <input v-model="profile.cgpa" type="number" step="0.01" class="form-control" /></div>
            <div class="col-6 mb-2"><label class="form-label">Grad year</label>
              <input v-model="profile.grad_year" type="number" class="form-control" /></div>
          </div>
          <div class="mb-2">
            <label class="form-label">Resume (PDF / DOC / DOCX)</label>
            <input type="file" class="form-control form-control-sm" accept=".pdf,.doc,.docx" @change="onResumePicked" />
            <div class="d-flex align-items-center gap-2 mt-2">
              <button class="btn btn-outline-secondary btn-sm" @click="uploadResume" :disabled="!resumeFile">Upload resume</button>
              <a v-if="profile.resume_url" href="#" class="small" @click.prevent="viewResume(profile.user_id)">View current resume</a>
              <span v-else class="text-muted small">No resume uploaded</span>
            </div>
            <div v-if="resumeMsg" class="small text-success mt-1">{{ resumeMsg }}</div>
          </div>
          <button class="btn btn-primary w-100" @click="saveProfile">Save profile</button>
        </div></div>
      </div>

      <div class="col-lg-8 mb-4">
        <div class="card h-100"><div class="card-body">
          <h5>Placement Drives</h5>
          <div class="input-group input-group-sm mb-2">
            <input v-model="q" @keyup.enter="loadDrives" class="form-control" placeholder="Search drives / companies" />
            <div class="input-group-text">
              <input v-model="onlyEligible" @change="loadDrives" type="checkbox" class="form-check-input mt-0 me-1" />
              eligible only
            </div>
            <button class="btn btn-outline-secondary" @click="loadDrives">Search</button>
          </div>
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Title</th><th>Company</th><th>CGPA</th><th>Branch</th><th>Deadline</th><th></th></tr></thead>
            <tbody>
              <tr v-for="d in drives" :key="d.id">
                <td>{{ d.job_title }}</td><td>{{ d.company_name }}</td>
                <td>{{ d.min_cgpa }}</td><td>{{ d.eligible_branch }}</td><td>{{ d.deadline || '—' }}</td>
                <td class="text-end">
                  <span v-if="d.applied" class="badge bg-primary">applied</span>
                  <button v-else-if="d.eligible" class="btn btn-success btn-sm" @click="apply(d)">Apply</button>
                  <span v-else class="badge bg-secondary" title="You do not meet eligibility">not eligible</span>
                </td>
              </tr>
              <tr v-if="!drives.length"><td colspan="6" class="text-muted">No drives found.</td></tr>
            </tbody>
          </table>
        </div></div>
      </div>
    </div>

    <div class="card mb-4"><div class="card-body">
      <div class="d-flex justify-content-between align-items-center mb-2">
        <h5 class="mb-0">My Applications (Placement History)</h5>
        <div>
          <button class="btn btn-outline-primary btn-sm" @click="startExport"
                  :disabled="exportState === 'PENDING' || exportState === 'STARTED'">
            Export CSV
          </button>
          <span v-if="exportState && exportState !== 'SUCCESS'" class="ms-2 text-muted small">{{ exportState }}...</span>
          <button v-if="exportState === 'SUCCESS'" class="btn btn-success btn-sm ms-2" @click="downloadExport">
            Download {{ exportFile }}
          </button>
        </div>
      </div>
      <table class="table table-sm align-middle mb-0">
        <thead><tr><th>#</th><th>Drive</th><th>Company</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>
          <tr v-for="a in applications" :key="a.id">
            <td>{{ a.id }}</td><td>{{ a.drive_title }}</td><td>{{ a.company_name }}</td>
            <td>{{ a.applied_date }}</td>
            <td><span class="badge" :class="'bg-'+badge(a.status)">{{ a.status }}</span></td>
          </tr>
          <tr v-if="!applications.length"><td colspan="5" class="text-muted">You have not applied to any drives yet.</td></tr>
        </tbody>
      </table>
    </div></div>
  </div>`,
};
