// Particle animation
const particleContainer = document.getElementById('particles');
for (let i = 0; i < 30; i++) {
  const p = document.createElement('div');
  p.className = 'particle';
  p.style.left = Math.random() * 100 + '%';
  p.style.animationDuration = (8 + Math.random() * 12) + 's';
  p.style.animationDelay = (Math.random() * 10) + 's';
  p.style.width = p.style.height = (1 + Math.random() * 3) + 'px';
  particleContainer.appendChild(p);
}

// Toggle password visibility
document.getElementById('togglePwd').addEventListener('click', () => {
  const pwd = document.getElementById('password');
  const icon = document.querySelector('#togglePwd i');
  if (pwd.type === 'password') {
    pwd.type = 'text';
    icon.className = 'fas fa-eye-slash';
  } else {
    pwd.type = 'password';
    icon.className = 'fas fa-eye';
  }
});

// Redirect if already logged in
if (localStorage.getItem('lab_token')) {
  window.location.href = '/';
}

// Login form submit
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const btnText = btn.querySelector('.btn-text');
  const btnLoader = btn.querySelector('.btn-loader');
  const errorBox = document.getElementById('loginError');
  const loginMsg = document.getElementById('loginMsg');

  btnText.classList.add('hidden');
  btnLoader.classList.remove('hidden');
  btn.disabled = true;
  errorBox.classList.add('hidden');

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (data.success && data.token) {
      localStorage.setItem('lab_token', data.token);
      localStorage.setItem('lab_user', data.username);
      window.location.href = '/';
    } else {
      loginMsg.textContent = data.error || 'Invalid credentials';
      errorBox.classList.remove('hidden');
    }
  } catch (err) {
    loginMsg.textContent = 'Server error. Please try again.';
    errorBox.classList.remove('hidden');
  } finally {
    btnText.classList.remove('hidden');
    btnLoader.classList.add('hidden');
    btn.disabled = false;
  }
});
