document.addEventListener('DOMContentLoaded', () => {
    // --- Theme Logic ---
    const themeBtn = document.getElementById('theme-btn');
    const themeIcon = themeBtn.querySelector('i');

    function getPreferredTheme() {
        const storedTheme = localStorage.getItem('darkMode');
        if (storedTheme !== null) {
            return storedTheme !== 'false';
        }
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function applyTheme(isDark) {
        if (isDark) {
            document.body.classList.remove('light-mode');
            themeIcon.className = 'ri-moon-fill';
        } else {
            document.body.classList.add('light-mode');
            themeIcon.className = 'ri-sun-fill';
        }
    }

    // Init
    let isDarkMode = getPreferredTheme();
    applyTheme(isDarkMode);

    // Toggle
    themeBtn.addEventListener('click', () => {
        isDarkMode = !isDarkMode;
        localStorage.setItem('darkMode', isDarkMode);
        applyTheme(isDarkMode);
    });

    // System Sync (Only if no manual override? Or always?)
    // User asked: "if my phone is in dark mode... automatically change"
    // AND "manual option will remain"
    // Best UX: Listen to changes. If user explicitly toggles, that wins. 
    // If user CLEARS preference (not possible here yet), it would sync.
    // BUT, simple implementation: If system changes, update ONLY IF the user hasn't hard-set it yet? 
    // OR: Just let system change override current view but keep toggle working. 
    // Let's go with: Update if localStorage is NOT set.
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
        if (localStorage.getItem('darkMode') === null) {
            isDarkMode = e.matches;
            applyTheme(isDarkMode);
        }
    });


    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const toggleLink = document.getElementById('toggle-form');
    const toggleText = document.getElementById('toggle-text');

    // Toggle between Login and Signup
    toggleLink.addEventListener('click', (e) => {
        e.preventDefault();
        if (loginForm.style.display === 'none') {
            // Show Login
            loginForm.style.display = 'block';
            signupForm.style.display = 'none';
            toggleText.innerHTML = 'Don\'t have an account? <a href="#" id="toggle-form">Sign up</a>';
            // Re-attach listener since innerHTML replaced the element
            document.getElementById('toggle-form').addEventListener('click', arguments.callee);
        } else {
            // Show Signup
            loginForm.style.display = 'none';
            signupForm.style.display = 'block';
            toggleText.innerHTML = 'Already have an account? <a href="#" id="toggle-form">Sign in</a>';
            document.getElementById('toggle-form').addEventListener('click', arguments.callee);
        }
    });


    // Toggle Password Visibility (Universal)
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', function () {
            const targetId = this.getAttribute('data-target') || 'password';
            const input = document.getElementById(targetId);
            const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
            input.setAttribute('type', type);

            if (type === 'text') {
                this.classList.remove('ri-eye-off-line');
                this.classList.add('ri-eye-line');
            } else {
                this.classList.remove('ri-eye-line');
                this.classList.add('ri-eye-off-line');
            }
        });
    });

    // Handle Login Submission
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        try {
            const res = await fetch('/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();

            if (data.success) {
                window.location.href = data.redirect;
            } else {
                alert(data.message || 'Login failed');
            }
        } catch (err) {
            console.error('Error:', err);
            alert('An error occurred. Please try again.');
        }
    });

    // Handle Signup Submission
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        const confirmPass = document.getElementById('confirm-password').value;

        if (password !== confirmPass) {
            alert("Passwords do not match!");
            return;
        }

        try {
            const res = await fetch('/auth/signup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            // Check content type to avoid JSON parse errors on HTML responses
            const contentType = res.headers.get("content-type");
            if (contentType && contentType.indexOf("application/json") !== -1) {
                const data = await res.json();
                if (data.success) {
                    // alert('Account created! Logging you in...');
                    // Show Welcome Popup
                    const popup = document.getElementById('welcome-popup');
                    popup.style.display = 'flex';

                    // Redirect after 2 seconds (matching the loader animation)
                    setTimeout(() => {
                        window.location.href = data.redirect;
                    }, 2000);
                } else {
                    alert(data.message || 'Signup failed');
                }
            } else {
                const text = await res.text();
                console.error('Non-JSON response:', text);
                alert('Server returned an unexpected error. Check console for details.');
            }
        } catch (err) {
            console.error('Error:', err);
            alert('An error occurred: ' + err.message);
        }
    });

    // Add floating label effect fix if needed (though CSS handles it mostly)
    // This ensures label stays up if value is pre-filled by browser
    const inputs = document.querySelectorAll('.input-group input');
    inputs.forEach(input => {
        input.addEventListener('input', () => {
            if (input.value !== '') {
                input.classList.add('has-value');
            } else {
                input.classList.remove('has-value');
            }
        });
    });
});
