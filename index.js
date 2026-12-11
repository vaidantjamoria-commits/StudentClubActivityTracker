// CampusCrew - JavaScript matched to the supplied index.html
// This file intentionally uses the role-selection layout in index.html.

"use strict";

const STORAGE_KEY = "campuscrew_v1";

const defaultData = {
    clubs: [
        { id: 1, name: "Coding Club", category: "Technology", description: "Learn programming and build exciting projects." },
        { id: 2, name: "Photography Club", category: "Arts", description: "Explore photography and creative storytelling." },
        { id: 3, name: "Sports Club", category: "Sports", description: "Promote sports, fitness and teamwork." }
    ],
    members: [],
    events: [
        { id: 1, name: "Coding Competition", club: "Coding Club", date: "2026-12-15", venue: "Computer Lab" },
        { id: 2, name: "Photography Workshop", club: "Photography Club", date: "2026-12-20", venue: "Seminar Hall" }
    ],
    announcements: [
        { id: 1, title: "Welcome to CampusCrew", message: "Explore clubs and participate in campus activities.", date: new Date().toLocaleDateString() }
    ],
    attendance: {},
    history: []
};

let data = loadData();
let currentUser = null;
let currentView = "dashboard";

function loadData() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (!saved) return structuredClone(defaultData);
        return {
            clubs: Array.isArray(saved.clubs) ? saved.clubs : structuredClone(defaultData.clubs),
            members: Array.isArray(saved.members) ? saved.members : [],
            events: Array.isArray(saved.events) ? saved.events : structuredClone(defaultData.events),
            announcements: Array.isArray(saved.announcements) ? saved.announcements : structuredClone(defaultData.announcements),
            attendance: saved.attendance && typeof saved.attendance === "object" ? saved.attendance : {},
            history: Array.isArray(saved.history) ? saved.history : []
        };
    } catch (error) {
        console.warn("Saved CampusCrew data could not be read. Starting with demo data.", error);
        return structuredClone(defaultData);
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function nextId(items) {
    return Math.max(0, ...items.map(item => Number(item.id) || 0)) + 1;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
}

function addHistory(message) {
    data.history.unshift({ message, date: new Date().toLocaleString() });
    data.history = data.history.slice(0, 30);
    saveData();
}

function showModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    if (id === "event-modal") {
        const select = document.getElementById("event-club-id");
        select.innerHTML = `<option value="">Choose a club</option>` +
            data.clubs.filter(c => c.status !== "Pending")
                .map(c => `<option value="${c.id}">${escapeHTML(c.name)}</option>`).join("");
    }
    modal.style.display = "flex";
}

function hideModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = "none";
}

function setRole(role) {
    const names = {
        student: "Campus Student",
        coordinator: "Club Coordinator",
        admin: "Administrator"
    };
    currentUser = {
        name: names[role],
        role,
        email: role + "@campuscrew.demo"
    };

    document.getElementById("login-overlay").classList.add("hidden");
    document.getElementById("user-role-display").textContent = "Role: " + role.toUpperCase();
    document.querySelector(".profile-mini strong").textContent = currentUser.name;
    document.querySelector(".top-avatar").textContent = currentUser.name.charAt(0);
    updateRoleControls();
    switchView("dashboard");
}

function updateRoleControls() {
    document.querySelectorAll(".nav-coordinator").forEach(el => {
        el.classList.toggle("hidden", !["coordinator", "admin"].includes(currentUser.role));
    });
    document.querySelectorAll(".nav-admin").forEach(el => {
        el.classList.toggle("hidden", currentUser.role !== "admin");
    });
}

function switchView(view) {
    const target = document.getElementById("view-" + view);
    if (!target) return;

    currentView = view;
    document.querySelectorAll(".view").forEach(section => section.classList.add("hidden"));
    target.classList.remove("hidden");

    document.querySelectorAll(".nav-item[data-view]").forEach(button => {
        button.classList.toggle("active", button.dataset.view === view);
    });

    const titles = {
        dashboard: "Dashboard",
        clubs: "Explore Clubs",
        events: "Events",
        announcements: "Announcements",
        attendance: "Attendance",
        "admin-panel": "Admin Approvals"
    };
    document.getElementById("view-title").textContent = titles[view] || "CampusCrew";

    renderAll();
}

function renderAll() {
    renderDashboard();
    renderClubs();
    renderEvents();
    renderAnnouncements();
    renderAdminRequests();
    populateEventSelect();
    if (currentView === "attendance") loadAttendanceList();
}

function renderDashboard() {
    const approvedMembers = data.members.filter(member => member.status === "Approved").length;
    const pendingClubs = data.clubs.filter(club => club.status === "Pending").length;

    document.getElementById("stat-clubs").textContent = data.clubs.filter(c => c.status !== "Pending").length;
    document.getElementById("stat-members").textContent = approvedMembers;
    document.getElementById("stat-events").textContent = data.events.length;
    document.getElementById("stat-pending").textContent = pendingClubs;

    const activity = document.getElementById("activity-log");
    activity.innerHTML = data.history.length
        ? data.history.slice(0, 5).map(item => `<li>${escapeHTML(item.message)} <small>· ${escapeHTML(item.date)}</small></li>`).join("")
        : "<li>Your campus activity will appear here.</li>";

    const preview = document.getElementById("dashboard-announcements");
    preview.innerHTML = data.announcements.slice(0, 2).map(item =>
        `<article class="card"><strong>${escapeHTML(item.title)}</strong><p>${escapeHTML(item.message)}</p><small>${escapeHTML(item.date)}</small></article>`
    ).join("") || "<p class='muted'>No announcements yet.</p>";
}

function renderClubs() {
    const grid = document.getElementById("clubs-grid");
    if (!grid) return;

    const visibleClubs = data.clubs.filter(club =>
        currentUser.role === "admin" || club.status !== "Pending"
    );

    grid.innerHTML = visibleClubs.map(club => {
        const joined = data.members.some(m => m.email === currentUser.email && m.clubId === club.id);
        const count = data.members.filter(m => m.clubId === club.id && m.status === "Approved").length;
        let action = "";

        if (currentUser.role === "student") {
            action = joined
                ? `<span class="muted">Request submitted</span>`
                : `<button class="btn-primary" onclick="joinClub(${club.id})">Join Club</button>`;
        } else if (currentUser.role === "admin") {
            action = `<span class="muted">${escapeHTML(club.status || "Approved")}</span>`;
        } else {
            action = `<span class="muted">Coordinator view</span>`;
        }

        return `<article class="card">
            <h3>${escapeHTML(club.name)}</h3>
            <p>${escapeHTML(club.description)}</p>
            <p><strong>Category:</strong> ${escapeHTML(club.category)}</p>
            <p><strong>Members:</strong> ${count}</p>
            ${action}
        </article>`;
    }).join("") || "<p class='muted'>No clubs available.</p>";
}

function joinClub(id) {
    const club = data.clubs.find(item => item.id === id);
    if (!club || currentUser.role !== "student") return;

    const alreadyApplied = data.members.some(m => m.email === currentUser.email && m.clubId === id);
    if (alreadyApplied) {
        alert("You have already requested to join this club.");
        return;
    }

    data.members.push({
        id: nextId(data.members),
        name: currentUser.name,
        email: currentUser.email,
        clubId: id,
        club: club.name,
        status: "Pending"
    });
    addHistory(`${currentUser.name} requested to join ${club.name}.`);
    alert("Your membership request has been submitted.");
    renderAll();
}

function renderEvents() {
    const list = document.getElementById("events-list");
    if (!list) return;

    list.innerHTML = data.events.map(event => `
        <article class="list-item">
            <div><strong>${escapeHTML(event.name)}</strong><br>
            <small>${escapeHTML(event.club)} · ${escapeHTML(event.venue)} · ${escapeHTML(event.date)}</small></div>
            ${currentUser.role === "admin" || currentUser.role === "coordinator"
                ? `<button class="text-button" onclick="deleteEvent(${event.id})">Delete</button>` : ""}
        </article>
    `).join("") || "<p class='muted'>No events have been created yet.</p>";
}

function renderAnnouncements() {
    const list = document.getElementById("announcements-list");
    if (!list) return;

    list.innerHTML = data.announcements.map(item => `
        <article class="card">
            <h3>${escapeHTML(item.title)}</h3>
            <p>${escapeHTML(item.message)}</p>
            <small>${escapeHTML(item.date)}</small>
            ${["admin", "coordinator"].includes(currentUser.role)
                ? `<p><button class="text-button" onclick="deleteAnnouncement(${item.id})">Delete</button></p>` : ""}
        </article>
    `).join("") || "<p class='muted'>No announcements yet.</p>";
}

function renderAdminRequests() {
    const container = document.getElementById("admin-club-requests");
    if (!container) return;

    if (currentUser.role !== "admin") {
        container.innerHTML = "<p class='muted'>Administrator access is required to review requests.</p>";
        return;
    }

    const pending = data.clubs.filter(club => club.status === "Pending");
    container.innerHTML = pending.length ? pending.map(club => `
        <div class="list-item">
            <div><strong>${escapeHTML(club.name)}</strong><br>
            <small>${escapeHTML(club.category)} · Coordinator: ${escapeHTML(club.coordinator)}</small>
            <p>${escapeHTML(club.description)}</p></div>
            <div>
                <button class="btn-primary" onclick="approveClub(${club.id})">Approve</button>
                <button class="btn-quiet" onclick="rejectClub(${club.id})">Reject</button>
            </div>
        </div>
    `).join("") : "<p class='muted'>There are no pending club requests.</p>";
}

function approveClub(id) {
    const club = data.clubs.find(item => item.id === id);
    if (!club || currentUser.role !== "admin") return;
    club.status = "Approved";
    addHistory(`${club.name} was approved.`);
    renderAll();
}

function rejectClub(id) {
    const index = data.clubs.findIndex(item => item.id === id);
    if (index < 0 || currentUser.role !== "admin") return;
    const name = data.clubs[index].name;
    data.clubs.splice(index, 1);
    addHistory(`${name} was rejected.`);
    renderAll();
}

function populateEventSelect() {
    const select = document.getElementById("attendance-event-select");
    if (!select) return;
    const previous = select.value;
    select.innerHTML = `<option value="">Choose Event...</option>` +
        data.events.map(event => `<option value="${event.id}">${escapeHTML(event.name)}</option>`).join("");
    if (data.events.some(event => String(event.id) === previous)) select.value = previous;
}

function loadAttendanceList() {
    const select = document.getElementById("attendance-event-select");
    const container = document.getElementById("attendance-list-container");
    if (!select || !container) return;

    const event = data.events.find(item => String(item.id) === select.value);
    if (!event) {
        container.innerHTML = "<p class='muted'>Choose an event to view its attendance list.</p>";
        return;
    }

    const attendees = data.members.filter(member =>
        member.club === event.club && member.status === "Approved"
    );
    if (!attendees.length) {
        container.innerHTML = "<p class='muted'>No approved members are registered for this event's club.</p>";
        return;
    }

    const saved = data.attendance[event.id] || [];
    container.innerHTML = `<table style="width:100%;text-align:left;border-collapse:collapse">
        <thead><tr><th>Member</th><th>Present</th></tr></thead>
        <tbody>${attendees.map(member => `
            <tr><td>${escapeHTML(member.name)}</td>
            <td><input type="checkbox" class="attendance-check" value="${member.id}" ${saved.includes(member.id) ? "checked" : ""}></td></tr>
        `).join("")}</tbody>
    </table>
    <button class="btn-primary" style="margin-top:15px" onclick="saveAttendance(${event.id})">Save Attendance</button>`;
}

function saveAttendance(eventId) {
    const checks = [...document.querySelectorAll(".attendance-check:checked")];
    data.attendance[eventId] = checks.map(input => Number(input.value));
    addHistory(`Attendance was saved for ${data.events.find(e => e.id === eventId)?.name || "an event"}.`);
    alert("Attendance saved successfully.");
}

function deleteEvent(id) {
    if (!["admin", "coordinator"].includes(currentUser.role)) return;
    const event = data.events.find(item => item.id === id);
    if (!event || !confirm(`Delete "${event.name}"?`)) return;
    data.events = data.events.filter(item => item.id !== id);
    delete data.attendance[id];
    addHistory(`${event.name} was deleted.`);
    renderAll();
}

function deleteAnnouncement(id) {
    if (!["admin", "coordinator"].includes(currentUser.role)) return;
    const item = data.announcements.find(a => a.id === id);
    if (!item || !confirm(`Delete "${item.title}"?`)) return;
    data.announcements = data.announcements.filter(a => a.id !== id);
    addHistory(`Announcement "${item.title}" was deleted.`);
    renderAll();
}

// Club registration form
document.getElementById("club-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!["coordinator", "admin"].includes(currentUser?.role)) return;

    const name = document.getElementById("club-name").value.trim();
    const description = document.getElementById("club-desc").value.trim();
    const coordinator = document.getElementById("club-coord").value.trim();
    if (!name || !description || !coordinator) return;

    if (data.clubs.some(club => club.name.toLowerCase() === name.toLowerCase())) {
        alert("A club with this name already exists.");
        return;
    }

    data.clubs.push({
        id: nextId(data.clubs), name, description,
        category: "General", coordinator, status: "Pending"
    });
    addHistory(`${name} was submitted for approval.`);
    event.target.reset();
    hideModal("club-modal");
    alert("Club request sent to the administrator.");
    renderAll();
});

// Event creation form
document.getElementById("event-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!["coordinator", "admin"].includes(currentUser?.role)) return;

    const name = document.getElementById("event-name").value.trim();
    const date = document.getElementById("event-date").value;
    const venue = document.getElementById("event-venue").value.trim();
    const clubId = Number(document.getElementById("event-club-id").value);
    const club = data.clubs.find(item => item.id === clubId && item.status !== "Pending");
    if (!name || !date || !venue || !club) {
        alert("Please complete all fields and choose an approved club.");
        return;
    }

    data.events.push({ id: nextId(data.events), name, date, venue, club: club.name });
    addHistory(`${name} was created for ${club.name}.`);
    event.target.reset();
    hideModal("event-modal");
    renderAll();
});

// Announcement form
document.getElementById("announcement-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!["coordinator", "admin"].includes(currentUser?.role)) return;

    const title = document.getElementById("ann-title").value.trim();
    const message = document.getElementById("ann-body").value.trim();
    if (!title || !message) return;

    data.announcements.unshift({
        id: nextId(data.announcements), title, message,
        date: new Date().toLocaleDateString()
    });
    addHistory(`Announcement "${title}" was published.`);
    event.target.reset();
    hideModal("announcement-modal");
    renderAll();
});

// Close a modal when the dark backdrop itself is clicked.
document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", event => {
        if (event.target === backdrop) backdrop.style.display = "none";
    });
});

// Expose functions used by the HTML's inline onclick/onchange attributes.
window.app = { setRole, switchView, loadAttendanceList };
window.ui = { showModal, hideModal };
window.joinClub = joinClub;
window.approveClub = approveClub;
window.rejectClub = rejectClub;
window.deleteEvent = deleteEvent;
window.deleteAnnouncement = deleteAnnouncement;
window.saveAttendance = saveAttendance;

// Initial state
saveData();
document.querySelectorAll(".modal-backdrop").forEach(modal => modal.style.display = "none");
