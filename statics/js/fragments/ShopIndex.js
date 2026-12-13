import '../components/PageLayout.js';
import '../components/StatusPanel.js';
import '../forms/ShopForm.js';
import './Navigation.js';
import { AuthServices } from '../services/AuthServices.js';
import { ShopServices } from '../services/ShopServices.js';
import { LOGIN_URL } from '../config.js';

const SHOP_KEY = 'sr:shopId';
const ROLES = { ROLE_OWNER: 'Chủ cửa hàng', ROLE_ADMIN: 'Quản trị viên', ROLE_STAFF: 'Nhân viên' };

const navigation = document.querySelector('app-navigation');
const panel = document.querySelector('status-panel');
const createForm = document.querySelector('shop-form:not([mode])');
const editForm = document.querySelector('shop-form[mode="edit"]');

let shops = [];
let selected = null;

const toLogin = () => location.replace(LOGIN_URL);

function readShopId() {
    try { return Number(localStorage.getItem(SHOP_KEY)); } catch { return null; }
}

function saveShopId(id) {
    try { localStorage.setItem(SHOP_KEY, id); } catch { /* bỏ qua */ }
}

function statusOf(shop) {
    if (!shop) return 'none';
    if (shop.status === 'PENDING' && shop.statusReason) return 'rejected';
    return shop.status.toLowerCase();
}

function setStatus(status, reason) {
    navigation.setAttribute('shop-status', status);
    panel.setAttribute('status', status);
    panel.setAttribute('reason', reason ?? '');
    panel.hidden = status === 'active';
    document.querySelector('[data-when="active"]').hidden = status !== 'active';
    document.querySelectorAll('page-layout').forEach(page => {
        page.setAttribute('status', status);
        page.setAttribute('shop-name', selected?.name ?? '');
    });
}

function selectShop(id) {
    selected = shops.find(shop => shop.id === id) ?? shops[0] ?? null;
    if (selected) saveShopId(selected.id);
    navigation.setShops(shops, selected?.id);
    editForm.fill(selected ?? {});
    notify('edit', '');
    setStatus(statusOf(selected), selected?.statusReason);
}

function notify(name, text, isError = false) {
    const element = document.querySelector(`[data-message="${name}"]`);
    element.textContent = text;
    element.classList.toggle('text-app-danger', isError);
}

function openCreate() {
    createForm.fill();
    notify('create', '');
    location.hash = 'create-shop';
}

async function save(form, name, task) {
    notify(name, '');
    form.loading = true;
    try {
        await task();
    } catch (error) {
        notify(name, error.message, true);
    } finally {
        form.loading = false;
    }
}

document.addEventListener('shop-create', openCreate);
document.addEventListener('shop-select', e => {
    selectShop(e.detail);
    location.hash = 'overview';
});
createForm.addEventListener('form-action', e => {
    if (e.detail === 'cancel') location.hash = 'overview';
});
createForm.addEventListener('form-submit', () => save(createForm, 'create', async () => {
    const shop = await ShopServices.create(createForm.data);
    shops = [...shops, shop];
    createForm.fill();
    selectShop(shop.id);
    location.hash = 'overview';
}));
editForm.addEventListener('form-submit', () => save(editForm, 'edit', async () => {
    const updated = await ShopServices.update(selected.id, editForm.data);
    shops = shops.map(shop => shop.id === updated.id ? updated : shop);
    selectShop(updated.id);
    notify('edit', 'Đã lưu thay đổi');
}));

async function start() {
    if (!AuthServices.isLoggedIn()) return toLogin();
    try {
        const user = await AuthServices.me();
        const role = user.roleResponses?.[0]?.name;
        navigation.setAttribute('user-name', user.name);
        navigation.setAttribute('user-role', ROLES[role] ?? role ?? '');
        shops = await ShopServices.getMine();
        selectShop(readShopId());
    } catch (error) {
        if (error.status === 401) {
            AuthServices.clearSession();
            return toLogin();
        }
        panel.setAttribute('status', 'error');
        panel.setAttribute('reason', error.message);
    }
}

start();