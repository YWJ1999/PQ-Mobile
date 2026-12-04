(() => {
  let instanceCount = 0;

  class EmployeeFeedbackFields extends HTMLElement {
    connectedCallback() {
      this.initialize();
    }

    initialize() {
      if (this.attachments) return;
      const suffix = instanceCount === 0 ? '' : '-' + instanceCount;
      instanceCount++;
      this.style.display = 'block';
      this.innerHTML = `
        <div class="employee-career-form-grid">
          <div class="employee-career-field"><label for="feedbackType${suffix}">Feedback Type</label><div class="employee-career-form-select"><select name="type" id="feedbackType${suffix}" class="employee-career-control"><option value="">Select Feedback Type</option><option>General</option><option>Suggestion</option><option>Compliment</option><option>Complaint</option></select></div></div>
          <div class="employee-career-field"><label for="feedbackCategory${suffix}">Category</label><div class="employee-career-form-select"><select name="category" id="feedbackCategory${suffix}" class="employee-career-control"><option value="">Select Category</option><option>Workplace</option><option>Management</option><option>Policy</option><option>Facilities</option><option>Other</option></select></div></div>
        </div>
        <div class="employee-career-field"><label for="feedbackTitle${suffix}">Title</label><input name="title" id="feedbackTitle${suffix}" class="employee-career-control" type="text" placeholder="Enter feedback title"></div>
        <div class="employee-career-form-grid">
          <div class="employee-career-field"><label for="feedbackDate1${suffix}">Feedback Date 1</label><input name="feedbackDate1" id="feedbackDate1${suffix}" class="employee-career-control" type="date"></div>
          <div class="employee-career-field"><label for="feedbackDate2${suffix}">Feedback Date 2</label><input name="feedbackDate2" id="feedbackDate2${suffix}" class="employee-career-control" type="date"></div>
        </div>
        <div class="employee-career-form-grid">
          <div class="employee-career-field"><label for="feedbackReference1${suffix}">Reference 1</label><input name="reference1" id="feedbackReference1${suffix}" class="employee-career-control" type="text" placeholder="Enter reference"></div>
          <div class="employee-career-field"><label for="feedbackReference2${suffix}">Reference 2</label><input name="reference2" id="feedbackReference2${suffix}" class="employee-career-control" type="text" placeholder="Enter reference"></div>
        </div>
        <div class="employee-career-field"><label for="feedbackBody${suffix}">Your Feedback</label><textarea name="note" id="feedbackBody${suffix}" class="employee-career-control" placeholder="Write your feedback"></textarea></div>
        <div class="employee-career-field"><label for="feedbackRemarks${suffix}">Remarks</label><textarea name="remarks" id="feedbackRemarks${suffix}" class="employee-career-control" placeholder="Add remarks"></textarea></div>
        <fieldset class="employee-career-field employee-career-fieldset" style="margin-bottom: 0">
          <legend class="form-section-heading">Upload Attachments</legend>
          <div class="employee-career-upload-actions">
            <button class="employee-career-upload-button" type="button" data-file-picker="feedbackFiles${suffix}"><span class="employee-career-upload-icon"><i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i></span><span>Select File(s)</span></button>
            <button class="employee-career-upload-button" type="button" data-file-picker="feedbackCamera${suffix}"><span class="employee-career-upload-icon"><i class="fa-solid fa-camera" aria-hidden="true"></i></span><span>Take a Picture</span></button>
          </div>
          <input id="feedbackFiles${suffix}" type="file" multiple hidden>
          <input id="feedbackCamera${suffix}" type="file" accept="image/*" capture="environment" hidden>
          <div id="feedbackAttachments${suffix}" class="form-attachment-list" aria-live="polite"></div>
        </fieldset>
      `;
      this.controls = this.querySelectorAll('[name]');
      this.attachments = window.EmployeeCareerForms.initAttachments(
        this, ['feedbackFiles' + suffix, 'feedbackCamera' + suffix], 'feedbackAttachments' + suffix
      );
    }

    loadRecord(record) {
      this.initialize();
      const values = {
        ...record,
        note: record.note ?? record.feedbackNote ?? record.feedback,
        remarks: record.remarks ?? record.feedbackRemarks
      };
      for (const field of this.controls) {
        const value = values[field.name] ?? '';
        if (field.tagName === 'SELECT') {
          field.querySelector('[data-record-option]')?.remove();
          if (value && !Array.from(field.options).some(option => option.value === value)) {
            const option = new Option(value, value);
            option.dataset.recordOption = '';
            field.add(option);
          }
        }
        field.value = value;
      }
      this.attachments.load([].concat(record.attachments || []).filter(Boolean));
    }

    readChanges() {
      this.initialize();
      const changes = {};
      for (const field of this.controls) changes[field.name] = field.value.trim();
      changes.attachments = this.attachments.read();
      return changes;
    }
  }

  customElements.define('employee-feedback-fields', EmployeeFeedbackFields);
})();
