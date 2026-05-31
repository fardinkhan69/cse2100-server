// Simple, dependency-free HTML email templates for Clinic OS.
// Each template returns { subject, html }.

const BRAND = 'Clinic OS';
const COLORS = { primary: '#0d9488', text: '#1f2937', muted: '#6b7280', bg: '#f3f4f6' };

const layout = (heading, bodyHtml) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:${COLORS.bg};font-family:Arial,Helvetica,sans-serif;color:${COLORS.text};">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    <div style="background:${COLORS.primary};color:#ffffff;padding:20px 24px;border-radius:8px 8px 0 0;">
      <h1 style="margin:0;font-size:20px;">${BRAND}</h1>
    </div>
    <div style="background:#ffffff;padding:24px;border-radius:0 0 8px 8px;">
      <h2 style="margin-top:0;font-size:18px;color:${COLORS.text};">${heading}</h2>
      ${bodyHtml}
    </div>
    <p style="text-align:center;color:${COLORS.muted};font-size:12px;margin-top:16px;">
      This is an automated message from ${BRAND}. Please do not reply.
    </p>
  </div>
</body>
</html>`;

const row = (label, value) =>
    value
        ? `<tr><td style="padding:6px 12px 6px 0;color:${COLORS.muted};">${label}</td><td style="padding:6px 0;font-weight:bold;">${value}</td></tr>`
        : '';

const detailsTable = (rows) =>
    `<table style="width:100%;border-collapse:collapse;margin:16px 0;">${rows}</table>`;

const appointmentConfirmation = (data = {}) => ({
    subject: `Appointment Confirmed - ${BRAND}`,
    html: layout(
        'Your appointment is confirmed',
        `<p>Hi ${data.patientName || 'there'},</p>
     <p>Your appointment has been confirmed. Here are the details:</p>
     ${detailsTable(
         row('Doctor', data.doctorName) +
             row('Date', data.appointmentDate) +
             row('Time', data.appointmentTime) +
             row('Reason', data.problemDescription)
     )}
     <p>Please arrive 10 minutes early for check-in.</p>`
    )
});

const appointmentReminder = (data = {}) => ({
    subject: `Appointment Reminder - ${BRAND}`,
    html: layout(
        `Reminder: appointment ${data.when || 'soon'}`,
        `<p>Hi ${data.patientName || 'there'},</p>
     <p>This is a friendly reminder about your upcoming appointment:</p>
     ${detailsTable(
         row('Doctor', data.doctorName) +
             row('Date', data.appointmentDate) +
             row('Time', data.appointmentTime)
     )}
     <p>If you need to reschedule, please contact us as soon as possible.</p>`
    )
});

const prescriptionReady = (data = {}) => ({
    subject: `Your Prescription is Ready - ${BRAND}`,
    html: layout(
        'Prescription ready',
        `<p>Hi ${data.patientName || 'there'},</p>
     <p>Dr. ${data.doctorName || ''} has issued a new prescription for you${
         data.diagnosis ? ` (${data.diagnosis})` : ''
     }.</p>
     <p>You can collect your medication from the clinic pharmacy or view it in your patient portal.</p>`
    )
});

const paymentReceipt = (data = {}) => ({
    subject: `Payment Receipt ${data.invoiceNumber || ''} - ${BRAND}`,
    html: layout(
        'Payment receipt',
        `<p>Hi ${data.patientName || 'there'},</p>
     <p>Thank you. We have recorded the following payment:</p>
     ${detailsTable(
         row('Invoice', data.invoiceNumber) +
             row('Amount Paid', data.paidAmount != null ? `${data.paidAmount}` : '') +
             row('Amount Due', data.dueAmount != null ? `${data.dueAmount}` : '') +
             row('Status', data.status)
     )}`
    )
});

const paymentDue = (data = {}) => ({
    subject: `Payment Due ${data.invoiceNumber || ''} - ${BRAND}`,
    html: layout(
        'Payment reminder',
        `<p>Hi ${data.patientName || 'there'},</p>
     <p>Our records show an outstanding balance on your account:</p>
     ${detailsTable(
         row('Invoice', data.invoiceNumber) +
             row('Amount Due', data.dueAmount != null ? `${data.dueAmount}` : '') +
             row('Due Date', data.dueDate)
     )}
     <p>Please settle the balance at your earliest convenience.</p>`
    )
});

const appointmentCancelled = (data = {}) => ({
    subject: `Appointment Cancelled - ${BRAND}`,
    html: layout(
        'Appointment cancelled',
        `<p>Hi ${data.recipientName || 'there'},</p>
     <p>The following appointment has been cancelled:</p>
     ${detailsTable(
         row('Doctor', data.doctorName) +
             row('Patient', data.patientName) +
             row('Date', data.appointmentDate) +
             row('Time', data.appointmentTime) +
             row('Reason', data.cancellationReason)
     )}`
    )
});

const generic = (data = {}) => ({
    subject: data.title ? `${data.title} - ${BRAND}` : `Notification - ${BRAND}`,
    html: layout(data.title || 'Notification', `<p>${data.message || ''}</p>`)
});

module.exports = {
    appointmentConfirmation,
    appointmentReminder,
    prescriptionReady,
    paymentReceipt,
    paymentDue,
    appointmentCancelled,
    generic
};
