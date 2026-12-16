import { Areas, Tables, Categories, all } from '../services/ResourceServices.js';
import { authorized } from '../services/HttpClient.js';
import { ShopPage, badge, button, chips, section, table, esc } from './ui.js';
import { permissionLabel, switches, picked } from './perms.js';

const TABS = [{ id: 'info', text: 'Thông tin' }, { id: 'roles', text: 'Vai trò' }, { id: 'areas', text: 'Khu vực bàn' }, { id: 'categories', text: 'Danh mục món' }];

const Roles = {
    list: shopId => all(`/role/roles/${shopId}`, { status: 'ACTIVE' }),
    remove: id => authorized('DELETE', `/role/${id}`),
};

const stateBadge = item => item.status === 'ACTIVE' ? badge('Đang dùng', 'success') : badge('Đã tắt');
const rowActions = (item, extra = '') => `<div class="flex flex-wrap justify-end gap-2">${extra}${button('Sửa', 'edit', { id: item.id })}${item.status === 'ACTIVE'
    ? button('Tắt', 'remove', { id: item.id, tone: 'danger' })
    : button('Bật lại', 'activate', { id: item.id })}</div>`;

const named = item => [
    { name: 'name', label: 'Tên', value: item.name, required: true },
    { name: 'description', label: 'Mô tả', type: 'textarea', value: item.description },
];

class ShopSettings extends ShopPage {
    tab = 'info';
    area = null;

    render() {
        this.infoForm = this.firstElementChild;
        const message = this.infoForm?.nextElementSibling;
        super.render();
        this.innerHTML = `
        <div data-part="tabs"></div>
        <section data-part="info" class="grid items-start gap-4 border-t border-primary-tint pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
            <div class="flex flex-col items-start gap-3"><h3>Thông tin cửa hàng</h3><p class="text-primary-on-tint!">Tên, địa chỉ, số điện thoại và giờ hoạt động của cửa hàng.</p>
                <div data-part="location">${button('Đặt vị trí chấm công', 'location')}</div></div>
            <div data-part="form" class="flex flex-col gap-2"></div>
        </section>
        <section data-part="list" class="flex flex-col gap-4"></section>`;
        this.part('form').append(this.infoForm, message);
    }

    afterRender() {
        super.afterRender();
        Object.assign(this.actions, {
            location: () => this.setLocation(),
            tab: id => { this.tab = id; this.area = null; this.reload(); },
            back: () => { this.area = null; this.reload(); },
            open: id => { this.area = this.data.items.find(a => a.id === id); this.reload(); },
            add: () => this.tab === 'roles' ? this.editRole({}) : this.edit({}),
            edit: id => this.tab === 'roles' ? this.editRole(this.data.items.find(i => i.id === id)) : this.edit(this.data.items.find(i => i.id === id)),
            remove: id => this.run(() => this.api.remove(id)),
            activate: id => this.run(() => this.api.activate(id)),
        });
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    get api() {
        if (this.tab === 'roles') return Roles;
        if (this.tab === 'categories') return Categories;
        return this.area ? Tables : Areas;
    }

    reset() {
        this.area = null;
    }

    load(shop) {
        if (this.shop?.id !== shop.id) this.reset();
        this.shop = shop;
        if (shop.status !== 'ACTIVE') this.tab = 'info';
        return this.reload();
    }

    async reload() {
        if (!this._rendered) return;
        const request = this.request = (this.request ?? 0) + 1;
        this.part('tabs').innerHTML = chips(this.shop.status === 'ACTIVE' ? TABS : TABS.slice(0, 1), this.tab, 'tab');
        this.part('info').hidden = this.tab !== 'info';
        this.part('list').hidden = this.tab === 'info';
        this.part('location').hidden = this.shop.status !== 'ACTIVE';
        if (this.tab === 'info') return;
        try {
            const items = await this.api.list(this.tab === 'areas' && this.area ? this.area.id : this.shop.id);
            if (request !== this.request) return;
            this.data = { items };
            this.draw(this.data);
        } catch (error) {
            if (request === this.request) this.part('list').innerHTML = `<p class="text-app-danger!">${esc(error.message)}</p>`;
        }
    }

    setLocation() {
        const element = this.form({
            title: 'Vị trí chấm công',
            fields: [
                { name: 'latitude', label: 'Vĩ độ', type: 'number', step: 'any', required: true },
                { name: 'longitude', label: 'Kinh độ', type: 'number', step: 'any', required: true },
                { name: 'attendanceRadius', label: 'Bán kính cho phép (mét)', type: 'number', min: 1, step: 1, value: 100, required: true },
            ],
            body: button('Lấy vị trí hiện tại', 'here'),
            submit: values => authorized('PUT', `/shop/${this.shop.id}/location`, {
                body: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Number(value)])),
            }),
        });
        const form = element.querySelector('form');
        element.querySelector('[data-act="here"]').addEventListener('click', () => navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                form.elements.latitude.value = coords.latitude;
                form.elements.longitude.value = coords.longitude;
            },
            () => form.querySelector('[data-part="error"]').textContent = 'Không lấy được vị trí, hãy cho phép quyền truy cập vị trí',
        ));
    }

    draw({ items }) {
        const list = this.part('list');
        if (this.tab === 'roles') {
            list.innerHTML = section('Vai trò', 'Mỗi vai trò gồm một nhóm quyền. Tạo vai trò trước, rồi gán cho nhân viên ở trang Nhân viên.', button('+ Thêm vai trò', 'add', { tone: 'primary' }))
                + table(['Vai trò', 'Quyền', ''], items.map(r => [
                    esc(r.name), `${r.permissions?.length ?? 0} quyền`,
                    `<div class="flex flex-wrap justify-end gap-2">${button('Sửa', 'edit', { id: r.id })}${button('Tạm ngưng', 'remove', { id: r.id, tone: 'danger' })}</div>`,
                ]), 'Chưa có vai trò');
        } else if (this.tab === 'categories') {
            list.innerHTML = section('Danh mục món ăn', 'Tạo danh mục trước, sau đó thêm món ở trang Thực đơn.', button('+ Thêm danh mục', 'add', { tone: 'primary' }))
                + table(['Danh mục', 'Mô tả', 'Trạng thái', ''],
                    items.map(i => [esc(i.name), esc(i.description ?? ''), stateBadge(i), rowActions(i)]), 'Chưa có danh mục');
        } else if (this.area) {
            list.innerHTML = section(`Cài đặt bàn · ${this.area.name}`, 'Bàn đang dùng sẽ xuất hiện ở trang Điều phối bàn.',
                button('← Khu vực', 'back') + button('+ Thêm bàn', 'add', { tone: 'primary' }))
                + table(['Bàn', 'Gọi món bằng QR', 'Trạng thái', ''],
                    items.map(i => [esc(i.name), i.qrEnabled ? 'Bật' : 'Tắt', stateBadge(i), rowActions(i)]), 'Khu vực này chưa có bàn');
        } else {
            list.innerHTML = section('Khu vực bàn', 'Tạo khu vực, rồi vào Cài đặt bàn để thêm bàn cho khu vực đó.', button('+ Thêm khu vực', 'add', { tone: 'primary' }))
                + table(['Khu vực', 'Mô tả', 'Trạng thái', ''],
                    items.map(i => [esc(i.name), esc(i.description ?? ''), stateBadge(i),
                        rowActions(i, button('Cài đặt bàn', 'open', { id: i.id }))]), 'Chưa có khu vực');
        }
    }

    editRole(role) {
        return this.run(async () => {
            const data = await authorized('GET', '/permissions');
            const permissions = Array.isArray(data) ? data : data?.content ?? [];
            this.form({
                title: role.id ? 'Sửa vai trò' : 'Thêm vai trò',
                fields: [{ name: 'name', label: 'Tên vai trò', value: role.name, required: true }],
                body: `<p>Quyền</p>${switches(permissions.map(p => [p.id, permissionLabel(p.name)]), (role.permissions ?? []).map(p => p.id))}`,
                submit: ({ name }, form) => authorized(role.id ? 'PUT' : 'POST', `/role/${role.id ?? this.shop.id}`,
                    { body: { name, permissionIds: picked(form) } }),
            });
        });
    }

    edit(item) {
        const isTable = this.tab === 'areas' && this.area;
        const what = this.tab === 'categories' ? 'danh mục' : isTable ? 'bàn' : 'khu vực';
        const api = this.api;
        const parent = isTable ? this.area.id : this.shop.id;
        this.form({
            title: `${item.id ? 'Sửa' : 'Thêm'} ${what}`,
            fields: isTable ? [
                { name: 'name', label: 'Tên bàn', value: item.name, required: true },
                { name: 'qrEnabled', label: 'Cho khách gọi món bằng QR', type: 'switch', value: item.qrEnabled },
            ] : named(item),
            submit: values => item.id ? api.update(item.id, values) : api.create(parent, values),
        });
    }
}

customElements.define('shop-settings', ShopSettings);
