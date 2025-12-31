document.addEventListener('DOMContentLoaded', () => {
    const auditBtn = document.getElementById('audit-btn');
    const urlInput = document.getElementById('audit-url-input');
    const loadingOverlay = document.getElementById('loading-overlay');
    const resultsArea = document.getElementById('results-area');
    const scoreDisplay = document.getElementById('score-display');
    const scoreMessage = document.getElementById('score-message');
    const progressCircle = document.getElementById('progress');
    const issuesList = document.getElementById('issues-list');
    const auditDetails = document.getElementById('audit-details');

    auditBtn.addEventListener('click', async () => {
        const url = urlInput.value.trim();
        if (!url) {
            if (window.showNotification) showNotification('Please enter a valid URL', 'warning');
            else alert('Please enter a valid URL');
            return;
        }

        // Show loading state
        loadingOverlay.style.display = 'flex';
        resultsArea.style.opacity = '0.5';

        try {
            const response = await fetch('/api/audit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });

            if (response.status === 401) {
                if (window.showNotification) showNotification('Session expired. Please log in again.', 'error');
                else alert('Session expired. Please log in again.');
                window.location.href = '/';
                return;
            }

            const result = await response.json();

            if (result.success) {
                updateDashboard(result.data);
            } else {
                if (window.showNotification) showNotification('Audit Error: ' + result.message, 'error');
                else alert('Audit Error: ' + result.message);
            }
        } catch (error) {
            console.error('Audit failed:', error);
            if (window.showNotification) showNotification('An unexpected error occurred during the audit.', 'error');
            else alert('An unexpected error occurred during the audit.');
        } finally {
            loadingOverlay.style.display = 'none';
            resultsArea.style.opacity = '1';
            resultsArea.style.pointerEvents = 'auto'; // Enable interactions
        }
    });

    function updateDashboard(data) {
        console.log('Updating dashboard with data:', data); // Debugging

        // 1. Update Score
        try {
            const score = data.score;
            if (scoreDisplay) scoreDisplay.textContent = score + '%';

            // Circular Progress calculation
            const circumference = 440;
            const offset = circumference - (circumference * score / 100);
            if (progressCircle) {
                progressCircle.style.strokeDasharray = circumference;

                // Force Reflow Technique
                progressCircle.style.transition = 'none';
                progressCircle.style.strokeDashoffset = circumference;
                void progressCircle.offsetHeight; // Trigger reflow
                progressCircle.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1)';
                progressCircle.style.strokeDashoffset = offset;

                // Color coding
                if (score >= 80) {
                    progressCircle.style.stroke = '#2ecc71';
                    if (scoreMessage) {
                        scoreMessage.textContent = 'Excellent! Your site is healthy.';
                        scoreMessage.className = 'trend positive';
                    }
                } else if (score >= 50) {
                    progressCircle.style.stroke = '#f1c40f';
                    if (scoreMessage) {
                        scoreMessage.textContent = 'Good start, but needs improvement.';
                        scoreMessage.className = 'trend warning';
                    }
                } else {
                    progressCircle.style.stroke = '#e74c3c';
                    if (scoreMessage) {
                        scoreMessage.textContent = 'Critical issues found!';
                        scoreMessage.className = 'trend negative';
                    }
                }
            }
        } catch (e) { console.error('Error updating score:', e); }

        // 2. Update Issues List (Vulnerabilities)
        try {
            if (issuesList) {
                issuesList.innerHTML = '';
                if (!data.vulnerabilities || data.vulnerabilities.length === 0) {
                    issuesList.innerHTML = '<div class="issue-item" style="border-left-color: #2ecc71;"><span class="issue-label" style="color: #2ecc71;">No vulnerabilities found! Clean scan.</span></div>';
                } else {
                    const severityOrder = { 'High': 0, 'Mid': 1, 'Low': 2 };
                    data.vulnerabilities.sort((a, b) => (severityOrder[a.level] || 2) - (severityOrder[b.level] || 2));

                    data.vulnerabilities.forEach(issue => {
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
        } catch (e) { console.error('Error updating issues:', e); }

        // 3. Update Details (Summary)
        try {
            if (auditDetails && data.meta) {
                auditDetails.innerHTML = `
                    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 5px;">
                            <span style="color: #888;">Target</span>
                            <span style="color: #fff; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${data.url}">${data.url}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 5px;">
                            <span style="color: #888;">Load Time</span>
                            <span style="color: #fff;">${data.meta.loadTime || 'N/A'}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between;">
                            <span style="color: #888;">Server</span>
                            <span style="color: #fff;">${data.meta.server || 'Unknown'}</span>
                        </div>
                    </div>
                `;
            }
        } catch (e) { console.error('Error updating details:', e); }

        // 4. Update Crawl Card (New)
        try {
            const crawlCard = document.getElementById('crawl-card');
            const robotStatus = document.getElementById('robot-status');
            const sitemapStatus = document.getElementById('sitemap-status');
            const depthMetric = document.getElementById('depth-metric');
            const noindexMetric = document.getElementById('noindex-metric');
            const crawlWarnings = document.getElementById('crawl-warnings');

            if (crawlCard && data.meta && data.meta.crawl) {
                crawlCard.style.display = 'block';
                const c = data.meta.crawl;

                // Google Index (New)
                const googleIndexStatus = document.getElementById('google-index-status');
                if (googleIndexStatus && c.googleIndex) {
                    googleIndexStatus.textContent = c.googleIndex.status;
                    let cls = 'status-indicator ';
                    if (c.googleIndex.status === 'Indexed') cls += 'status-good';
                    else if (c.googleIndex.status === 'Not Indexed') cls += 'status-bad';
                    else if (c.googleIndex.status === 'Not Configured') cls += 'status-unknown'; // CSS needed for this?
                    else cls += 'status-bad'; // Error

                    googleIndexStatus.className = cls;
                    googleIndexStatus.title = c.googleIndex.details; // Tooltip
                }

                if (robotStatus && c.robots) {
                    robotStatus.textContent = c.robots.status;
                    robotStatus.className = 'status-indicator ' + (c.robots.status === 'Found' && c.robots.allowed ? 'status-good' : 'status-bad');
                    if (c.robots.status === 'Found' && !c.robots.allowed) robotStatus.textContent = 'Blocking Root';
                }

                if (sitemapStatus && c.sitemap) {
                    sitemapStatus.textContent = c.sitemap.status;
                    sitemapStatus.className = 'status-indicator ' + (c.sitemap.status === 'Found' ? 'status-good' : 'status-bad');
                }

                if (depthMetric && c.crawl) {
                    depthMetric.textContent = c.crawl.largeDepthPages ? c.crawl.largeDepthPages.length : 0;
                    depthMetric.className = 'status-metric ' + (c.crawl.largeDepthPages && c.crawl.largeDepthPages.length > 0 ? 'metric-bad' : 'metric-good');
                }

                if (noindexMetric && c.crawl) {
                    noindexMetric.textContent = c.crawl.noIndexPages ? c.crawl.noIndexPages.length : 0;
                    noindexMetric.className = 'status-metric ' + (c.crawl.noIndexPages && c.crawl.noIndexPages.length > 0 ? 'metric-bad' : 'metric-good');
                }

                // Warnings
                if (crawlWarnings && c.crawl) {
                    crawlWarnings.innerHTML = '';
                    if (c.crawl.blockedPages && c.crawl.blockedPages.length > 0) {
                        const w = document.createElement('div');
                        w.style.color = '#e74c3c';
                        w.style.fontSize = '0.85rem';
                        w.innerHTML = `&bull; ${c.crawl.blockedPages.length} blocked/error pages found.`;
                        crawlWarnings.appendChild(w);
                    }
                    if (c.crawl.paramUrls && c.crawl.paramUrls.length > 3) {
                        const w = document.createElement('div');
                        w.style.color = '#f1c40f';
                        w.style.fontSize = '0.85rem';
                        w.innerHTML = `&bull; High number of parameter URLs (${c.crawl.paramUrls.length}).`;
                        crawlWarnings.appendChild(w);
                    }
                }
            } else if (crawlCard) {
                crawlCard.style.display = 'none';
            }
        } catch (e) { console.error('Error updating crawl card:', e); }

        // REFRESH DASHBOARD DATA
        window.dispatchEvent(new Event('auditCompleted'));
    }
});
