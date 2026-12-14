import '../components/PageLayout.js';
import '../components/StatusPanel.js';
import '../forms/ShopForm.js';
import '../components/AppSettings.js';
import '../components/AppModal.js';
import '../components/ShopOverview.js';
import './Navigation.js';
import { AuthServices } from '../services/AuthServices.js';
import { ShopServices } from '../services/ShopServices.js';
import { LOGIN_URL, ADMIN_URL } from '../config.js';

const SHOP_KEY = 'sr:shopId';
const ROLES = { ROLE_OWNER: 'Chủ cửa hàng', ROLE_ADMIN: 'Quản trị viên', ROLE_STAFF: 'Nhân viên' };

const navigation = document.querySelector('app-navigation');
const panel = document.querySelector('status-panel');
const createForm = document.querySelector('shop-form:not([mode])');
const editForm = document.querySelector('shop-form[mode="edit"]');
const createModal = document.querySelector('app-modal[data-modal="create"]');
const editModal = document.querySelector('app-modal[data-modal="edit"]');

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
    const data = document.querySelector('[data-when="active"]');
    data.hidden = status !== 'active';
    panel.hidden = status === 'active' && data.childElementCount > 0;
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
    if (statusOf(selected) === 'active') loadOverview();
}

function loadOverview() {
    document.querySelector('shop-overview').load(selected.id);
}

let page = null;
document.addEventListener('page-change', e => {
    if (e.detail === 'overview' && page && page !== 'overview' && statusOf(selected) === 'active') loadOverview();
    page = e.detail;
});

function notify(name, text, isError = false) {
    const element = document.querySelector(`[data-message="${name}"]`);
    element.textContent = text;
    element.classList.toggle('text-app-danger', isError);
}

function openCreate() {
    createForm.fill();
    notify('create', '');
    createModal.open();
}

function openEdit() {
    if (!selected) {
        return;
    }
    editForm.fill(selected);
    notify('edit', '');
    editModal.open();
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
    navigation.open('overview');
});
document.addEventListener('sidebar-action', e => {
    if (e.detail === 'popup:shop-settings') {
        openEdit();
    }
});
document.addEventListener('panel-link', e => {
    if (e.detail === 'shop-settings') {
        openEdit();
    }
    else {
        navigation.open(e.detail);
    }
});
createForm.addEventListener('form-action', e => {
    if (e.detail === 'cancel') {
        createModal.close();
    }
});
editForm.addEventListener('form-action', e => {
    if (e.detail === 'cancel') {
        editModal.close();
    }
});
createForm.addEventListener('form-submit', () => save(createForm, 'create', async () => {
    const shop = await ShopServices.create(createForm.data);
    shops = [...shops, shop];
    createForm.fill();
    selectShop(shop.id);
    createModal.close();
    navigation.open('overview');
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
        if (user.type === 'ADMIN') return location.replace(ADMIN_URL);
        const role = user.roleResponses?.[0]?.name;
        navigation.setAttribute('user-name', user.name);
        navigation.setAttribute('user-role', ROLES[role] ?? role ?? '');
        shops = await ShopServices.getMine();
        selectShop(readShopId());
    } catch (error) {
        if (error.status === 401) {
            AuthServices.clearSeason();
            return toLogin();
        }
        panel.setAttribute('status', 'error');
        panel.setAttribute('reason', error.message);
    }
}

start();