import '../components/CustomButton.js';
import '../components/SidebarCustom.js';
import { AuthServices } from '../services/AuthServices.js';
import { LOGIN_URL } from '../config.js';

const toLogin = () => location.replace(LOGIN_URL);
const button = document.querySelector('#logout');

button.addEventListener('click', async () => {
    button.setAttribute('loading', '');
    try {
        await AuthServices.logout();
    } catch (error) {
        console.error(error);
    }
    toLogin();
});

if (!AuthServices.isLoggedIn()) {
    toLogin();
} else {
    try {
        const user = await AuthServices.me();
        document.querySelector('#user-name').textContent = `Xin chào, ${user.name}`;
    } catch (error) {
        if (error.status === 401 || error.status === 403) {
            AuthServices.clearSession();
            toLogin();
        } else {
            document.querySelector('#user-name').textContent = error.message;
        }
    }
}