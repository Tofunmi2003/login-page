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

    // Sidebar Toggle
    let mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.querySelector('.sidebar');
    const mainHeader = document.querySelector('.main-content header'); // Find header to inject btn if missing

    // Check if button exists, if not create it (common in refactors)
    if (!mobileMenuBtn && mainHeader) {
        mobileMenuBtn = document.createElement('i');
        mobileMenuBtn.id = 'mobile-menu-btn';
        mobileMenuBtn.className = 'ri-menu-line';
        mobileMenuBtn.style.fontSize = '1.5rem';
        mobileMenuBtn.style.cursor = 'pointer';
        mobileMenuBtn.style.marginRight = '15px';
        mobileMenuBtn.style.display = 'none'; // Hidden by default (CSS handles block on mobile)

        // Insert at start of header
        mainHeader.insertBefore(mobileMenuBtn, mainHeader.firstChild);
    }

    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            sidebar.classList.toggle('active');
        });

        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 &&
                sidebar.classList.contains('active') &&
                !sidebar.contains(e.target) &&
                !mobileMenuBtn.contains(e.target)) {
                sidebar.classList.remove('active');
            }
        });
    }

    // Notification Logic
    // Notification Logic
    // Notification Logic
    const notificationBtn = document.getElementById('notify-btn');
    const notificationDropdown = document.getElementById('notify-dropdown');
    const notificationBadge = document.querySelector('.icon-btn .badge');

    // Notification Count Logic
    // Notification Count Logic
    let notificationCount = 3; // Initial dummy count

    // --- DATA FETCHING (NEW) ---
    async function fetchData() {
        try {
            const res = await fetch('/api/audits');
            if (res.ok) {
                audits = await res.json();
                renderRecentAudits();
                if (window.location.hash === '#projects') renderProjects();

                // Update Overview Stats (Commented out to keep dashboard fresh on reload)
                // if (audits.length > 0) {
                //    updateOverviewStats(audits[0]);
                // }
            }
        } catch (e) {
            console.error('Failed to fetch audits:', e);
        }
    }

    function updateOverviewStats(data) {
        const scoreDisplay = document.getElementById('score-display');
        const scoreMessage = document.getElementById('score-message');
        const progressCircle = document.getElementById('progress');
        const issuesList = document.getElementById('issues-list');
        const auditDetails = document.getElementById('audit-details');

        if (!scoreDisplay || !progressCircle) return;

        // 1. Update Score
        const score = data.score;
        scoreDisplay.textContent = score + '%';

        // Circular Progress calculation
        const circumference = 440;
        const offset = circumference - (circumference * score / 100);
        progressCircle.style.strokeDasharray = circumference;

        // Force Reflow Technique for Reliable Animation
        progressCircle.style.transition = 'none'; // Disable transition
        progressCircle.style.strokeDashoffset = circumference; // Set to 0%
        void progressCircle.offsetHeight; // Trigger reflow (important!)
        progressCircle.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1)'; // Re-enable
        progressCircle.style.strokeDashoffset = offset; // Animate to target

        // Color coding
        if (score >= 80) {
            progressCircle.style.stroke = '#2ecc71';
            scoreMessage.textContent = 'Excellent! Your site is healthy.';
            scoreMessage.className = 'trend positive';
        } else if (score >= 50) {
            progressCircle.style.stroke = '#f1c40f';
            scoreMessage.textContent = 'Good start, but needs improvement.';
            scoreMessage.className = 'trend warning';
        } else {
            progressCircle.style.stroke = '#e74c3c';
            scoreMessage.textContent = 'Critical issues found!';
            scoreMessage.className = 'trend negative';
        }

        // 2. Update Issues List
        if (issuesList) {
            issuesList.innerHTML = '';
            if (data.vulnerabilities.length === 0) {
                issuesList.innerHTML = '<div class="issue-item" style="border-left-color: #2ecc71;"><span class="issue-label" style="color: #2ecc71;">No vulnerabilities found! Clean scan.</span></div>';
            } else {
                const severityOrder = { 'High': 0, 'Mid': 1, 'Low': 2 };
                // Clone to not affect original sort order if needed, or just sort
                const sortedVulns = [...data.vulnerabilities].sort((a, b) => severityOrder[a.level] - severityOrder[b.level]);

                sortedVulns.forEach(issue => {
                    const item = document.createElement('div');
                    let colorClass = 'notice';
                    let badgeClass = 'low';

                    if (issue.level === 'High') { colorClass = 'critical'; badgeClass = 'high'; }
                    if (issue.level === 'Mid') { colorClass = 'warning'; badgeClass = 'mid'; }

                    item.className = `issue-item ${colorClass}`;

                    item.innerHTML = `
                        <div class="issue-header">
                            <span class="issue-badge ${badgeClass}">${(issue.level || 'INFO')} | ${issue.category || 'General'}</span>
                            <span class="issue-affected">${issue.affected || 'Site'}</span>
                        </div>
                        <div class="issue-message">${issue.message}</div>
                    `;
                    issuesList.appendChild(item);
                });
            }
        }

        // 3. Update Crawl Card (If exists)
        const crawlCard = document.getElementById('crawl-card');
        const robotStatus = document.getElementById('robot-status');
        const sitemapStatus = document.getElementById('sitemap-status');
        const depthMetric = document.getElementById('depth-metric');
        const noindexMetric = document.getElementById('noindex-metric');
        const crawlWarnings = document.getElementById('crawl-warnings');

        if (crawlCard && data.meta && data.meta.crawl) {
            crawlCard.style.display = 'block';
            const c = data.meta.crawl;
            robotStatus.textContent = c.robots.status;
            robotStatus.className = 'status-indicator ' + (c.robots.status === 'Found' && c.robots.allowed ? 'status-good' : 'status-bad');

            sitemapStatus.textContent = c.sitemap.status;
            sitemapStatus.className = 'status-indicator ' + (c.sitemap.status === 'Found' ? 'status-good' : 'status-bad');

            depthMetric.textContent = c.crawl.largeDepthPages.length;
            depthMetric.className = 'status-metric ' + (c.crawl.largeDepthPages.length > 0 ? 'metric-bad' : 'metric-good');

            noindexMetric.textContent = c.crawl.noIndexPages.length;
            noindexMetric.className = 'status-metric ' + (c.crawl.noIndexPages.length > 0 ? 'metric-bad' : 'metric-good');
        } else if (crawlCard) {
            crawlCard.style.display = 'none';
        }
    }

    // Initial Load
    fetchData();

    // Make global for audit.js
    window.fetchData = fetchData;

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

    // Free Trial Button
    const trialBtn = document.querySelector('.btn-trial');
    if (trialBtn) {
        trialBtn.addEventListener('click', () => {
            window.showNotification('Premium upgrade page coming soon!', 'info');
        });
    }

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
                // updateOverviewStats(); // Removed to keep dashboard fresh on load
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
            <td><span class="score-badge ${scoreClass}">${audit.score}/100</span></td>
            <td>
                <div class="action-menu-container" style="position: relative;">
                    <button class="action-btn" onclick="toggleReportMenu('${audit._id}', event)">
                        <i class="ri-more-2-fill"></i>
                    </button>
                    <div id="menu-${audit._id}" class="action-dropdown" style="display: none;">
                        <button onclick="deleteAudit('${audit._id}')" class="delete-btn"><i class="ri-delete-bin-line"></i> Delete</button>
                    </div>
                </div>
            </td>
        `;
        return tr;
    }

    // New: Toggle Menu
    window.toggleReportMenu = (id, event) => {
        event.stopPropagation();
        // Close others
        document.querySelectorAll('.action-dropdown').forEach(d => {
            if (d.id !== `menu-${id}`) d.style.display = 'none';
        });
        const menu = document.getElementById(`menu-${id}`);
        menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    };

    // New: Close menus on click outside
    window.addEventListener('click', () => {
        document.querySelectorAll('.action-dropdown').forEach(d => d.style.display = 'none');
    });

    // New: Delete Audit
    window.deleteAudit = async (id) => {
        if (!confirm('Are you sure you want to delete this report? This cannot be undone.')) return;

        try {
            const res = await fetch(`/api/audit/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                // Remove from local array
                audits = audits.filter(a => a._id !== id);
                renderRecentAudits(); // Re-render overview widget

                // Re-render reports page if it's potentially visible or just to be safe
                if (typeof renderReports === 'function') {
                    // Check if we are filtering by URL (context dependent), but simple re-render is safer
                    // Ideally we know if we are in "Project View" mode to pass filterUrl
                    // For now, let's just re-render full list or rely on state. 
                    // To be smarter: check if #section-reports is active
                    if (document.getElementById('section-reports').style.display === 'block') {
                        // If we are viewing a specific project, we might need to know that.
                        // But dashboard.js doesn't easily store "current view filter".
                        // Let's simple re-render with NO filter for now to avoid breaking.
                        // Or better: Let renderReports handle empty properly, which it does.
                        renderReports();
                    }
                }

                if (window.showNotification) showNotification('Report deleted', 'success');
            } else {
                alert(data.message);
            }
        } catch (e) {
            console.error(e);
            alert('Failed to delete report');
        }
    };


    // Helper to extract clean site name
    function getSiteName(url) {
        try {
            const hostname = new URL(url.startsWith('http') ? url : `https://${url}`).hostname;
            // Remove 'www.' and return just the name part (e.g. google.com -> google)
            // Or just return the hostname for clarity (e.g. google.com)
            // User asked for "name of the website". 'google.com' is good, 'Google' is better.
            // Let's try to capitalize the first part of the domain.
            let name = hostname.replace('www.', '');
            // Split by dot and take first part, capitalize
            name = name.split('.')[0];
            return name.charAt(0).toUpperCase() + name.slice(1);
        } catch (e) {
            return url;
        }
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
            const siteName = getSiteName(url);

            const card = document.createElement('div');
            card.className = 'card project-card';
            // Removed inline styles in favor of CSS class

            // Determine score color
            let scoreColor = '#e74c3c'; // Red
            if (latest.score >= 80) scoreColor = '#2ecc71'; // Green
            else if (latest.score >= 50) scoreColor = '#f1c40f'; // Yellow

            card.innerHTML = `
                <div class="project-header">
                    <h3 class="project-title">${siteName}</h3>
                </div>
                
                <div class="project-body">
                    <div class="project-row">
                        <i class="ri-link"></i>
                        <a href="${url}" target="_blank" class="project-link" title="${url}">${url}</a>
                    </div>
                    <div class="project-row">
                        <i class="ri-calendar-line"></i>
                        <span>Last Scan: ${new Date(latest.timestamp).toLocaleDateString()}</span>
                    </div>
                </div>

                <div class="project-footer">
                    <div class="health-container">
                        <span class="health-label">Health Score:</span>
                        <span style="color: ${scoreColor}; font-weight:700;">${latest.score}%</span>
                    </div>
                     <button class="btn-icon" style="width:30px; height:30px; font-size:1rem;" onclick="viewProjectReports('${url}')" title="View Report"><i class="ri-arrow-right-line"></i></button>
                </div>
            `;
            container.appendChild(card);
        });
    }

    // Exposed function for clicking "View Reports" from Project Card
    // Exposed function for clicking "View Reports" from Project Card
    window.viewProjectReports = function (url) {
        console.log('Navigating to reports for:', url);

        // 1. Switch Active Nav
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        // Find 'Reports' nav item by text content
        const reportsNav = Array.from(document.querySelectorAll('.nav-item')).find(item => item.textContent.trim().includes('Reports'));
        if (reportsNav) reportsNav.classList.add('active');

        // 2. Switch Section
        // Manually query sections to ensure we have the latest DOM and handle visibility directly
        const sectionsList = ['section-overview', 'section-projects', 'section-reports', 'section-settings'];
        sectionsList.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.classList.remove('active');
                el.style.display = 'none'; // Force hide
            }
        });

        const reportsSec = document.getElementById('section-reports');
        if (reportsSec) {
            reportsSec.classList.add('active');
            reportsSec.style.display = 'block'; // Force show
        }

        // 3. Render filtered reports
        // Explicitly check for renderReports existence
        if (typeof renderReports === 'function') {
            renderReports(url);
        } else {
            console.error('renderReports function is missing!');
            alert('Error: Reporting module not initialized.');
            return;
        }

        // Get site name helper (re-implement basic if missing)
        let name = url;
        try {
            name = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace('www.', '').split('.')[0];
            name = name.charAt(0).toUpperCase() + name.slice(1);
        } catch (e) { }

        if (window.showNotification) {
            window.showNotification(`Viewing reports for ${name}`, 'success');
        } else {
            // Fallback
            console.log(`Viewing reports for ${name}`);
        }
    };

    function renderReports(filterUrl = null) {
        const container = document.getElementById('reports-container');
        container.innerHTML = '';

        // If filterUrl is provided, filter audits
        let displayAudits = audits;
        if (filterUrl) {
            displayAudits = audits.filter(a => a.url === filterUrl);
        }

        if (displayAudits.length === 0) {
            container.innerHTML = `<p>No reports found ${filterUrl ? 'for ' + filterUrl : ''}.</p>`;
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
        displayAudits.forEach(audit => {
            const tr = document.createElement('tr');
            const date = new Date(audit.timestamp).toLocaleString();

            let scoreClass = 'score-high';
            if (audit.score < 50) scoreClass = 'score-low';
            else if (audit.score < 80) scoreClass = 'score-med';

            tr.innerHTML = `
                <td>${audit.url}</td>
                <td>${date}</td>
                <td><span class="score ${scoreClass}">${audit.score}</span></td>
                <td>${audit.vulnerabilities.length} Found</td>
                <td>
                    <div class="action-menu-container" style="position: relative;">
                        <button class="action-btn" onclick="toggleReportMenu('rep-${audit._id}', event)">
                            <i class="ri-more-2-fill"></i>
                        </button>
                        <div id="menu-rep-${audit._id}" class="action-dropdown" style="display: none;">
                            <button class="download-btn"><i class="ri-file-download-line"></i> Download PDF</button>
                            <button onclick="deleteAudit('${audit._id}')" class="delete-btn"><i class="ri-delete-bin-line"></i> Delete</button>
                        </div>
                    </div>
                </td>
            `;

            // Wire up PDF button manually since we need to pass the audit object
            // and avoiding inline JS for complex objects is better
            const downloadBtn = tr.querySelector('.download-btn');
            if (downloadBtn) {
                downloadBtn.addEventListener('click', () => generatePDF(audit));
            }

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
        if (!audits || audits.length === 0) {
            // Reset if no audits
            const text = document.getElementById('score-display');
            if (text) text.textContent = '0%';
            return;
        }

        // Use latest audit score
        const latestAudit = audits[0]; // audits is already sorted desc in fetch
        const score = latestAudit ? latestAudit.score : 0;

        // Circular Progress Logic
        const circle = document.querySelector('.progress-ring__circle');
        const text = document.getElementById('score-display');

        // Radius is 52 (defined in HTML r=52)
        const radius = 52;
        const circumference = 2 * Math.PI * radius; // ~326.72

        if (circle && text) {
            // Calculate offset
            const offset = circumference - (score / 100) * circumference;

            // Set styles
            setTimeout(() => {
                circle.style.strokeDashoffset = offset;

                // Dynamic Color
                if (score >= 80) circle.style.stroke = '#2ecc71'; // Green (var(--success))
                else if (score >= 50) circle.style.stroke = '#f1c40f'; // Yellow (var(--warning))
                else circle.style.stroke = '#e74c3c'; // Red (var(--danger))
            }, 100);

            // Text Counter Animation
            let currentScore = 0;
            const duration = 1000; // 1 second
            const stepTime = Math.abs(Math.floor(duration / score));

            // Clear any previous interval if quick re-render
            if (window.scoreInterval) clearInterval(window.scoreInterval);

            window.scoreInterval = setInterval(() => {
                if (currentScore >= score) {
                    clearInterval(window.scoreInterval);
                    text.textContent = score + '%';
                } else {
                    currentScore++;
                    text.textContent = currentScore + '%';
                }
            }, stepTime || 10);
        }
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
            const btn = profileForm.querySelector('button[type="submit"]');
            const originalText = btn.innerHTML;

            // Perfer file upload if available
            if (fileInput && fileInput.dataset.base64) {
                avatarUrl = fileInput.dataset.base64;
            }

            // UI Loading State
            btn.disabled = true;
            btn.textContent = 'Saving...';

            try {
                const res = await fetch('/api/user/profile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ displayName, avatarUrl })
                });
                const data = await res.json();

                if (data.success) {
                    if (window.showNotification) showNotification('In-App Notification: Profile photo & info updated!', 'success');
                    else alert('Profile updated!');

                    // Update global state and UI
                    currentUser = data.user;
                    updateUserProfile(currentUser);
                    btn.textContent = 'Saved!';
                } else {
                    if (window.showNotification) showNotification(data.message, 'error');
                    else alert(data.message);
                    btn.innerHTML = originalText;
                }
            } catch (err) {
                console.error(err);
                if (window.showNotification) showNotification('Failed to update profile', 'error');
                btn.innerHTML = originalText;
            } finally {
                setTimeout(() => {
                    btn.disabled = false;
                    if (btn.textContent === 'Saved!') btn.innerHTML = originalText;
                }, 2000);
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
            const btn = passwordForm.querySelector('button[type="submit"]');
            const originalText = btn.innerHTML;

            if (newPassword !== confirmPassword) {
                if (window.showNotification) showNotification('New passwords do not match', 'warning');
                else alert('Passwords do not match');
                return;
            }

            btn.disabled = true;
            btn.textContent = 'Updating...';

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
                    btn.textContent = 'Done!';
                } else {
                    if (window.showNotification) showNotification(data.message, 'error');
                    else alert(data.message);
                    btn.innerHTML = originalText;
                }
            } catch (err) {
                console.error(err);
                if (window.showNotification) showNotification('Failed to change password', 'error');
                btn.innerHTML = originalText;
            } finally {
                setTimeout(() => {
                    btn.disabled = false;
                    if (btn.textContent === 'Done!') btn.innerHTML = originalText;
                }, 2000);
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

    // Listen for Audit Completion (Triggered by audit.js)
    window.addEventListener('auditCompleted', () => {
        console.log('Audit completed, refreshing dashboard...');
        fetchData(); // Reload stats and recent audits
        // Switch to overview if not already
        document.querySelector('.nav-item.active').click();
    });
});
