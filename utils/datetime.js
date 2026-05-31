// Helpers for working with the appointment date/time which are stored as strings
// (e.g. appointmentDate = "2025-06-01", appointmentTime = "10:00 AM").

/**
 * Combine a date string and a time string into a JS Date.
 * Supports times like "10:00 AM", "1:30 pm", "14:00".
 * @returns {Date|null} parsed Date or null when it cannot be parsed.
 */
const parseAppointmentDateTime = (dateStr, timeStr) => {
    if (!dateStr) return null;

    const base = new Date(dateStr);
    if (Number.isNaN(base.getTime())) return null;

    if (!timeStr) return base;

    const match = String(timeStr)
        .trim()
        .match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
    if (!match) {
        // Could not parse the time portion; fall back to the date at midnight
        return base;
    }

    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = match[3] ? match[3].toLowerCase() : null;

    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;

    const result = new Date(base);
    result.setHours(hours, minutes, 0, 0);
    return result;
};

/** Return YYYY-MM-DD for a Date (local time). */
const toDateKey = (date) => {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

/** Start (00:00:00.000) and end (23:59:59.999) of the given day. */
const dayRange = (date) => {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    return { start, end };
};

module.exports = { parseAppointmentDateTime, toDateKey, dayRange };
