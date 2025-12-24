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
        // 1. Update Score
        const score = data.score;
        scoreDisplay.textContent = score + '%';

        // Circular Progress calculation (440 is roughly circumference of r=70)
        // Offset = Total - (Total * percentage / 100)
        const circumference = 440;
        const offset = circumference - (circumference * score / 100);
        progressCircle.style.strokeDasharray = circumference;
        progressCircle.style.strokeDashoffset = offset;

        // Color coding
        if (score >= 80) {
            progressCircle.style.stroke = '#2ecc71'; // Green
            scoreMessage.textContent = 'Excellent! Your site is healthy.';
            scoreMessage.className = 'trend positive';
        } else if (score >= 50) {
            progressCircle.style.stroke = '#f1c40f'; // Yellow
            scoreMessage.textContent = 'Good start, but needs improvement.';
            scoreMessage.className = 'trend warning';
        } else {
            progressCircle.style.stroke = '#e74c3c'; // Red
            scoreMessage.textContent = 'Critical issues found!';
            scoreMessage.className = 'trend negative';
        }

        // 2. Update Issues List (Vulnerabilities)
        issuesList.innerHTML = '';
        if (data.vulnerabilities.length === 0) {
            issuesList.innerHTML = '<div class="issue-item" style="border-left-color: #2ecc71;"><span class="issue-label" style="color: #2ecc71;">No vulnerabilities found! Clean scan.</span></div>';
        } else {
            // Sort by severity (High -> Mid -> Low)
            const severityOrder = { 'High': 0, 'Mid': 1, 'Low': 2 };
            data.vulnerabilities.sort((a, b) => severityOrder[a.level] - severityOrder[b.level]);

            data.vulnerabilities.forEach(issue => {
                const item = document.createElement('div');

                // Color mapping
                let colorClass = 'notice'; // Low (Blue)
                let colorHex = '#3498db';
                if (issue.level === 'High') { colorClass = 'critical'; colorHex = '#e74c3c'; }
                if (issue.level === 'Mid') { colorClass = 'warning'; colorHex = '#f1c40f'; }

                item.className = `issue-item ${colorClass}`;
                item.style.display = 'flex';
                item.style.flexDirection = 'column';
                item.style.alignItems = 'flex-start';
                item.innerHTML = `
                    <div style="display: flex; align-items: center; width: 100%; justify-content: space-between; margin-bottom: 5px;">
                        <span style="font-weight: bold; font-size: 0.8rem; background: ${colorHex}22; color: ${colorHex}; padding: 2px 8px; border-radius: 4px;">
                            ${issue.level.toUpperCase()} | ${issue.category}
                        </span>
                        <span style="font-size: 0.75rem; color: #888;">${issue.affected}</span>
                    </div>
                    <span class="issue-label" style="font-size: 0.9rem;">${issue.message}</span>
                `;
                issuesList.appendChild(item);
            });
        }

        // 3. Update Details (Summary)
        auditDetails.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 5px;">
                    <span style="color: #888;">Target</span>
                    <span style="color: #fff; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${data.url}">${data.url}</span>
                </div>
                <!-- ... -->
            </div>
        `;

        // REFRESH DASHBOARD DATA (New)
        if (typeof fetchData === 'function') fetchData();
        // Or if fetchData is not global, reload page or trigger event.
        // Since dashboard.js loads after audit.js, we might not have access to fetchData if it's not global.
        // Let's reload to be safe or just let the user see it next time.
        // BETTER: Dispatch event
        window.dispatchEvent(new Event('auditCompleted'));
    }
});
