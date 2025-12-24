document.addEventListener('DOMContentLoaded', () => {
    // global state
    let audits = [];
    let currentUser = null;

    // elements
    const navItems = document.querySelectorAll('.nav-item:not(.logout)');
    const mainContent = document.querySelector('.main-content');
    const sections = {
        'Overview': document.getElementById('section-overview'),
        'Projects': document.getElementById('section-projects'),
        'Reports': document.getElementById('section-reports'),
        'Settings': document.getElementById('section-settings')
    };
    const resultsArea = document.getElementById('results-area');

    // Notification Logic
    // Notification Logic
    // Notification Logic
    const notificationBtn = document.getElementById('notify-btn');
    const notificationDropdown = document.getElementById('notify-dropdown');
    const notificationBadge = document.querySelector('.icon-btn .badge');

    // Notification Count Logic
    let notificationCount = 3; // Initial dummy count

    // Expose globally for other scripts
    window.showNotification = function (message, type = 'info') {
        const dropdown = document.getElementById('notify-dropdown');
        if (!dropdown) return;

        notificationCount++;

        // Update Badge
        notificationBadge.textContent = notificationCount;
        notificationBadge.style.display = 'flex';

        // Update Header
        const header = dropdown.querySelector('.notification-header');
        if (header) header.textContent = `Notifications (${notificationCount})`;

        // Create Item
        const item = document.createElement('div');
        item.className = 'notification-item';

        // Color/Icon based on type
        let icon = 'ri-information-line';
        if (type === 'success') icon = 'ri-checkbox-circle-line';
        if (type === 'error') icon = 'ri-error-warning-line';
        if (type === 'warning') icon = 'ri-alert-line';

        item.innerHTML = `
            <div style="display: flex; gap: 10px; align-items: flex-start;">
                <i class="${icon}" style="margin-top: 2px; color: ${type === 'error' ? '#e74c3c' : (type === 'success' ? '#2ecc71' : '#3498db')}"></i>
                <div style="display: flex; flex-direction: column; gap: 2px;">
                    <span>${message}</span>
                    <span class="notification-time">Just now</span>
                </div>
            </div>
        `;

        // Insert after header
        dropdown.insertBefore(item, dropdown.children[1]);

        // Optional: Auto-open for important alerts? 
        // For now, let's just animate the badge or button
        notificationBtn.classList.add('shake');
        setTimeout(() => notificationBtn.classList.remove('shake'), 500);
    };

    notificationBtn.addEventListener('click', (e) => {
        // Prevent closing immediately when clicking inside
        if (e.target.closest('.notification-dropdown')) return;

        notificationDropdown.classList.toggle('active');

        // Hide badge when opened (optional, user preference might vary)
        // logic was: hide badge when opened.
        if (notificationDropdown.classList.contains('active')) {
            notificationBadge.style.display = 'none';
            notificationCount = 0; // Reset count? Or just hide? 
            // If we reset count, we should update header? 
            // Let's just hide badge for now -> "mark as read" behavior
        }
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!notificationBtn.contains(e.target)) {
            notificationDropdown.classList.remove('active');
        }
    });

    // Navigation Logic
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const text = item.querySelector('span').textContent;

            // Handle Navigation
            if (sections[text]) {
                // Update Active State
                navItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');

                // Show Section
                Object.values(sections).forEach(sec => sec.style.display = 'none');
                sections[text].style.display = 'block';

                // Specific Logic
                if (text === 'Projects') renderProjects();
                if (text === 'Reports') renderReports();
                if (text === 'Settings') renderSettings();
            } else if (text === 'Start New Audit') {
                // Reset to Overview
                navItems[0].click();
                document.getElementById('audit-url-input').value = '';
                document.getElementById('audit-url-input').focus();
                resultsArea.style.opacity = '0.5';
            }
        });
    });

    // Initial Data Fetch
    fetchData();

    // Listen for new audits
    window.addEventListener('auditCompleted', fetchData);

    async function fetchData() {
        try {
            // Get User
            const userRes = await fetch('/api/user');
            if (userRes.ok) {
                currentUser = await userRes.json();
                updateUserProfile(currentUser);
            }

            // Get Audits
            const auditsRes = await fetch('/api/audits');
            if (auditsRes.ok) {
                audits = await auditsRes.json();
                renderRecentAudits();
                updateOverviewStats();
            }
        } catch (error) {
            console.error('Failed to load dashboard data', error);
        }
    }

    function updateUserProfile(user) {
        if (!user) return;
        // Text
        const nameEl = document.querySelector('.user-info .name');
        if (nameEl) nameEl.textContent = user.displayName || user.email.split('@')[0];

        // Avatar (Header) - First Letter
        const avatarEl = document.getElementById('header-avatar');
        if (avatarEl && user.email) {
            avatarEl.innerText = user.email.charAt(0).toUpperCase();
        }

        // Settings Page Avatar (Still use full image preview because it's settings)
        const settingsAvatar = document.getElementById('settings-avatar');
        if (settingsAvatar) {
            if (user.photos && user.photos.length > 0) {
                settingsAvatar.src = user.photos[0].value;
            } else {
                // Fallback for settings page
                settingsAvatar.src = `https://ui-avatars.com/api/?name=${user.displayName || 'User'}&background=0D8ABC&color=fff`;
            }
        }
    }

    function renderRecentAudits() {
        const tbody = document.querySelector('.card.table-card tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        // Show top 5
        audits.slice(0, 5).forEach(audit => {
            tbody.appendChild(createAuditRow(audit));
        });
    }

    function createAuditRow(audit) {
        const tr = document.createElement('tr');
        const date = new Date(audit.timestamp).toLocaleDateString() + ' ' + new Date(audit.timestamp).toLocaleTimeString();

        let scoreClass = 'score-high';
        if (audit.score < 50) scoreClass = 'score-low';
        else if (audit.score < 80) scoreClass = 'score-med';

        tr.innerHTML = `
            <td>${audit.url}</td>
            <td class="url"><a href="${audit.url}" target="_blank">${audit.url}</a></td>
            <td>${date}</td>
            <td><span class="score ${scoreClass}">${audit.score}</span></td>
            <td><span class="status status-completed">Completed</span></td>
            <td><button class="btn-icon" onclick="window.showNotification ? showNotification('View details feature coming soon!', 'info') : alert('View details feature coming soon!')"><i class="ri-eye-line"></i></button></td>
        `;
        return tr;
    }

    function renderProjects() {
        const container = document.getElementById('projects-container');
        container.innerHTML = '';

        // Group by URL
        const uniqueProjects = [...new Set(audits.map(a => a.url))];

        if (uniqueProjects.length === 0) {
            container.innerHTML = '<p>No projects yet. Run an audit to start!</p>';
            return;
        }

        uniqueProjects.forEach(url => {
            const projectAudits = audits.filter(a => a.url === url);
            const latest = projectAudits[0];

            const card = document.createElement('div');
            card.className = 'card project-card';
            card.style.padding = '20px';
            card.style.marginBottom = '15px';
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <h3 style="margin:0;">${url}</h3>
                    <span class="badge">${projectAudits.length} Scans</span>
                </div>
                <p style="color:#888; margin: 10px 0;">Last Scan: ${new Date(latest.timestamp).toLocaleDateString()}</p>
                <div style="margin-top:10px;">
                    <strong>Latest Health:</strong> 
                    <span style="color: ${latest.score >= 80 ? '#2ecc71' : (latest.score >= 50 ? '#f1c40f' : '#e74c3c')}">${latest.score}%</span>
                </div>
            `;
            container.appendChild(card);
        });
    }

    function renderReports() {
        const container = document.getElementById('reports-container');
        container.innerHTML = '';

        if (audits.length === 0) {
            container.innerHTML = '<p>No reports found.</p>';
            return;
        }

        // Reuse table logic but full list
        const table = document.createElement('table');
        table.style.width = '100%';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>Target</th>
                    <th>Date</th>
                    <th>Score</th>
                    <th>Issues</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;

        const tbody = table.querySelector('tbody');
        audits.forEach(audit => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${audit.url}</td>
                <td>${new Date(audit.timestamp).toLocaleString()}</td>
                <td>${audit.score}</td>
                <td>${audit.vulnerabilities.length} Found</td>
                <td><button class="btn-primary-sm btn-pdf">Download PDF</button></td>
            `;

            // Wire up PDF button
            tr.querySelector('.btn-pdf').addEventListener('click', () => generatePDF(audit));

            tbody.appendChild(tr);
        });

        container.appendChild(table);
    }

    // PDF Generation Logic
    function generatePDF(audit) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // 1. Header
        doc.setFillColor(13, 138, 188); // Brand Blue
        doc.rect(0, 0, 210, 20, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.text('AuditPro Vulnerability Report', 10, 13);

        // 2. Summary Info
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(10);
        doc.text(`Target URL: ${audit.url}`, 10, 30);
        doc.text(`Scan Date: ${new Date(audit.timestamp).toLocaleString()}`, 10, 35);

        // Score
        doc.setFontSize(14);
        doc.text(`Security Score: ${audit.score}/100`, 160, 30);

        // 3. Vulnerability Table
        const tableBody = audit.vulnerabilities.map(v => [
            v.level.toUpperCase(),
            v.category,
            v.message,
            v.affected || 'N/A'
        ]);

        doc.autoTable({
            startY: 45,
            head: [['Severity', 'Category', 'Issue', 'Affected']],
            body: tableBody,
            headStyles: { fillColor: [13, 138, 188] },
            columnStyles: {
                0: { fontStyle: 'bold' }, // Severity bold
                2: { cellWidth: 80 } // Wider column for message
            },
            didParseCell: function (data) {
                // Color code Severity column
                if (data.section === 'body' && data.column.index === 0) {
                    const val = data.cell.raw;
                    if (val === 'HIGH') data.cell.styles.textColor = [231, 76, 60]; // Red
                    if (val === 'MID') data.cell.styles.textColor = [241, 196, 15]; // Orange
                    if (val === 'LOW') data.cell.styles.textColor = [52, 152, 219]; // Blue
                }
            }
        });

        // 4. Footer
        const finalY = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text('Generated by AuditPro Scanner', 10, finalY);

        // Save
        doc.save(`Audit_Report_${audit.url.replace(/[^a-z0-9]/gi, '_')}.pdf`);
    }

    function updateOverviewStats() {
        // Optional: Update dashboard top cards if you had Total Scans / Avg Score cards
    }

    // --- SETTINGS LOGIC ---

    // 1. Render Settings Data
    function renderSettings() {
        if (!currentUser) return;
        document.getElementById('settings-name').value = currentUser.displayName || '';
        document.getElementById('settings-email').value = currentUser.email || '';
        if (currentUser.photos && currentUser.photos.length > 0) {
            document.getElementById('settings-avatar').src = currentUser.photos[0].value;
            // Only autofill URL input if it looks like a custom URL (optional)
        }
    }

    // 2. Avatar Preview & File Input
    const avatarInput = document.getElementById('avatar-url-input');
    const fileInput = document.getElementById('avatar-input');

    // Handle URL Input
    if (avatarInput) {
        avatarInput.addEventListener('input', (e) => {
            const url = e.target.value;
            if (url) document.getElementById('settings-avatar').src = url;
            else if (currentUser && currentUser.photos) document.getElementById('settings-avatar').src = currentUser.photos[0].value;
        });
    }

    // Handle File Input
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function (event) {
                    const base64String = event.target.result;
                    document.getElementById('settings-avatar').src = base64String;
                    // Also populate URL field just to show something happened or keep it separate?
                    // Let's keep URL field clear or maybe indicate "Image Selected"
                    // But crucially, we need to pass this base64String to the submit handler
                    fileInput.dataset.base64 = base64String;
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // 3. Profile Form Submit
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const displayName = document.getElementById('settings-name').value;
            let avatarUrl = document.getElementById('avatar-url-input').value;

            // Perfer file upload if available
            if (fileInput && fileInput.dataset.base64) {
                avatarUrl = fileInput.dataset.base64;
            }

            try {
                const res = await fetch('/api/user/profile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ displayName, avatarUrl })
                });
                const data = await res.json();
                if (data.success) {
                    if (window.showNotification) showNotification('Profile updated successfully!', 'success');
                    else alert('Profile updated!');

                    // Update global state and UI
                    currentUser = data.user;
                    updateUserProfile(currentUser);
                } else {
                    if (window.showNotification) showNotification(data.message, 'error');
                    else alert(data.message);
                }
            } catch (err) {
                console.error(err);
                if (window.showNotification) showNotification('Failed to update profile', 'error');
            }
        });
    }

    // 4. Password Form Submit
    const passwordForm = document.getElementById('password-form');
    if (passwordForm) {
        passwordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const currentPassword = document.getElementById('current-password').value;
            const newPassword = document.getElementById('new-password').value;
            const confirmPassword = document.getElementById('confirm-new-password').value;

            if (newPassword !== confirmPassword) {
                if (window.showNotification) showNotification('New passwords do not match', 'warning');
                else alert('Passwords do not match');
                return;
            }

            try {
                const res = await fetch('/api/user/password', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ currentPassword, newPassword })
                });
                const data = await res.json();
                if (data.success) {
                    if (window.showNotification) showNotification(data.message, 'success');
                    else alert(data.message);
                    passwordForm.reset();
                } else {
                    if (window.showNotification) showNotification(data.message, 'error');
                    else alert(data.message);
                }
            } catch (err) {
                console.error(err);
                if (window.showNotification) showNotification('Failed to change password', 'error');
            }
        });
    }

    // 5. Preferences Logic (Theme Toggle)
    const themeBtn = document.getElementById('theme-btn');
    const themeIcon = themeBtn ? themeBtn.querySelector('i') : null;

    if (themeBtn && themeIcon) {
        // Check local storage or default to system preference
        function getPreferredTheme() {
            const storedTheme = localStorage.getItem('darkMode');
            if (storedTheme !== null) {
                return storedTheme !== 'false';
            }
            return window.matchMedia('(prefers-color-scheme: dark)').matches;
        }

        let isDarkMode = getPreferredTheme();

        // Initial Render
        updateThemeUI(isDarkMode);

        themeBtn.addEventListener('click', () => {
            isDarkMode = !isDarkMode;
            localStorage.setItem('darkMode', isDarkMode);
            updateThemeUI(isDarkMode);
        });

        // System Sync
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
            if (localStorage.getItem('darkMode') === null) {
                isDarkMode = e.matches;
                updateThemeUI(isDarkMode);
            }
        });

        function updateThemeUI(dark) {
            if (dark) {
                document.body.classList.remove('light-mode');
                themeIcon.className = 'ri-moon-fill'; // Dark Mode -> Moon
            } else {
                document.body.classList.add('light-mode');
                themeIcon.className = 'ri-sun-fill';  // Light Mode -> Sun
            }
        }
    }

    // Hook into Navigation to render settings when clicked
    // Add to existing nav listener logic (simplest way is to check in the existing loop)
});
