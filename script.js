document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.querySelector('.login-form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const togglePasswordBtn = document.querySelector('.toggle-password');

    // Toggle Password Visibility
    togglePasswordBtn.addEventListener('click', () => {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);

        // Toggle icon class
        if (type === 'text') {
            togglePasswordBtn.classList.remove('ri-eye-off-line');
            togglePasswordBtn.classList.add('ri-eye-line');
        } else {
            togglePasswordBtn.classList.remove('ri-eye-line');
            togglePasswordBtn.classList.add('ri-eye-off-line');
        }
    });

    // Handle Form Submission
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault(); // Prevent actual submission

        const email = emailInput.value;
        const password = passwordInput.value;

        // Simple Validation Mock
        // In a real app, this would be an API call
        if (password !== 'Tofie') {
            alert('Incorrect password! Please try again.');
            passwordInput.value = ''; // Clear password field
            passwordInput.focus();
        } else {
            // Login successful
            loginForm.reset();
            window.location.href = 'dashboard.html';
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
