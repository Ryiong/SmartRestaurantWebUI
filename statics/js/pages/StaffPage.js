import { authorized } from '../services/HttpClient.js';
import { all } from '../services/ResourceServices.js';
import { isoDate } from '../services/DashboardServices.js';
import { ShopPage, badge, button, chips, section, table, money, confirmModal, formModal, esc } from './ui.js';

const TABS = [['staff', 'Nhân viên'], ['roles', 'Vai trò'], ['shifts', 'Ca làm'], ['schedule', 'Lịch làm'], ['review', 'Duyệt công'], ['salary', 'Tính lương']]
    .map(([id, text]) => ({ id, text }));
const REVIEW = { PENDING: ['Chờ duyệt', 'warning'], APPROVED: ['Đã duyệt', 'success'], REJECTED: ['Từ chối', 'danger'] };

const ACTIONS = { VIEW: 'Xem', CREATE: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xoá', ACTIVATE: 'Bật lại', APPROVE: 'Duyệt', REJECT: 'Từ chối', TERMINATE: 'Cho nghỉ', PAYMENT: 'Thanh toán', PRINT: 'In', MERGE: 'Gộp', MOVE: 'Chuyển', REGISTER: 'Đăng ký', EXPLAIN: 'Giải trình', STATUS: 'Duyệt' };
const OBJECTS = { ORDER_ITEM: 'món trong đơn', ORDER_TABLE: 'bàn của đơn', ORDER: 'đơn hàng', AREA: 'khu vực', TABLE: 'bàn', CATEGORY: 'danh mục', PRODUCT: 'món', RECIPE_INGREDIENT: 'công thức', INGREDIENT: 'nguyên liệu', INVENTORY: 'phiếu kho', EMPLOYMENT: 'nhân viên', SHIFT: 'ca làm', WORK_SCHEDULE_ATTENDANCE: 'công nhân viên', WORK_SCHEDULE_UPDATE: 'công', WORK_SCHEDULE: 'lịch làm', HOST_DEVICE: 'máy chủ in', PRINTER_SYSTEM: 'máy in của máy chủ', PRINTER: 'máy in' };
const SPECIAL = { PERM_CHECK_ATTENDANCE: 'Chấm công', PERM_SHOP_SET_LOCATION: 'Đặt vị trí cửa hàng' };
export function permissionLabel(name) {
    if (SPECIAL[name]) return SPECIAL[name];
    const key = name.replace(/^PERM_/, '');
    const object = Object.keys(OBJECTS).find(o => key.startsWith(`${o}_`));
    const action = ACTIONS[key.split('_').pop()];
    return object && action ? `${action} ${OBJECTS[object]}` : key;
}

const hm = time => String(time ?? '').slice(0, 5);
const shiftText = s => `${s.name} (${hm(s.startTime)}–${hm(s.endTime)})`;
const listOf = data => Array.isArray(data) ? data : data?.content ?? [];

const switches = (items, selected = []) => `<fieldset class="flex max-h-[35dvh] flex-col gap-2 overflow-y-auto">${items.map(([id, text]) => `
    <label class="flex items-center justify-between gap-3 text-sm">${esc(text)}<input type="checkbox" data-pick="${id}" ${selected.includes(id) ? 'checked' : ''}></label>`).join('')}</fieldset>`;
const picked = form => [...form.querySelectorAll('[data-pick]:checked')].map(input => Number(input.dataset.pick));

export function toCsv(rows) {
    // chặn công thức khi mở bằng Excel
    const cell = value => `"${String(value ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    return '﻿' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}

class StaffPage extends ShopPage {
    tab = 'staff';
    date = isoDate(new Date());
    from = `${isoDate(new Date()).slice(0, 8)}01`;
    to = isoDate(new Date());

    afterRender() {
        super.afterRender();
        const find = id => this.data.items.find(i => i.id === id);
        const call = (method, path, options) => this.run(() => authorized(method, path, options));
        Object.assign(this.actions, {
            tab: id => { this.tab = id; this.reload(); },
            addStaff: () => this.editStaff({}),
            editStaff: id => this.editStaff(find(id)),
            endStaff: id => confirmModal('Cho nghỉ việc', `${find(id).user.name} sẽ ngừng làm việc tại cửa hàng.`, async () => {
                await authorized('DELETE', `/employment/${id}`);
                this.reload();
            }, 'Cho nghỉ'),
            addRole: () => this.editRole({}),
            editRole: id => this.editRole(find(id)),
            removeRole: id => call('DELETE', `/role/${id}`),
            addShift: () => this.editShift({}),
            editShift: id => this.editShift(find(id)),
            removeShift: id => call('DELETE', `/shift/${id}`),
            activateShift: id => call('PATCH', `/shift/${id}/activate`),
            assign: () => this.assign(),
            changeShift: id => this.changeShift(find(id)),
            cancelSchedule: id => call('DELETE', `/work-schedule/${id}`),
            approve: id => this.run(() => this.review(find(id), { status: 'APPROVED' })),
            reject: id => formModal({
                title: 'Từ chối công', ok: 'Từ chối',
                fields: [{ name: 'rejectReason', label: 'Lý do', type: 'textarea', required: true }],
                submit: async values => {
                    await this.review(find(id), { status: 'REJECTED', ...values });
                    this.reload();
                },
            }),
            csv: () => this.exportCsv(),
        });
        this.addEventListener('change', e => {
            const { name, value } = e.target;
            if (['date', 'from', 'to'].includes(name) && value) {
                this[name] = value;
                this.reload();
            }
        });
    }

    employments(status = 'ACTIVE') {
        return all(`/employment/shop/${this.shop.id}`, { status });
    }

    roles() {
        return all(`/role/roles/${this.shop.id}`, { status: 'ACTIVE' });
    }

    shifts() {
        return all(`/shift/shop/${this.shop.id}`);
    }

    attendance(employmentId, startDate, endDate) {
        return authorized('GET', `/work-schedule/${this.shop.id}/attendance/${employmentId}`, { query: { startDate, endDate } }).then(listOf);
    }

    async fetch() {
        const tab = this.tab;
        const shopId = this.shop.id;
        if (tab === 'staff') {
            const [active, ended, roles] = await Promise.all([this.employments(), this.employments('TERMINATED'), this.roles()]);
            return { tab, items: [...active, ...ended], roles };
        }
        if (tab === 'roles') {
            const [items, permissions] = await Promise.all([this.roles(), authorized('GET', '/permissions')]);
            return { tab, items, permissions };
        }
        if (tab === 'shifts') {
            return { tab, items: await this.shifts() };
        }
        if (tab === 'schedule') {
            const [items, employments, shifts] = await Promise.all([
                authorized('GET', `/work-schedule/${shopId}`, { query: { date: this.date, size: 100 } }).then(listOf),
                this.employments(), this.shifts(),
            ]);
            return { tab, items: items.filter(w => w.status !== 'CANCELLED'), employments, shifts: shifts.filter(s => s.status === 'ACTIVE') };
        }
        const employments = await this.employments();
        if (tab === 'review') {
            const lists = await Promise.all(employments.map(e => this.attendance(e.id, this.from, this.to)));
            const items = lists.flatMap((list, i) => list.map(w => ({ ...w, employment: w.employment ?? employments[i] })));
            return { tab, items: items.sort((a, b) => String(b.date).localeCompare(String(a.date))) };
        }
        const items = await Promise.all(employments.map(async e => ({
            ...e,
            shifts: (await this.attendance(e.id, this.from, this.to)).filter(w => w.attendanceStatus === 'APPROVED').length,
            pay: await authorized('POST', `/work-schedule/${shopId}/attendance/${e.id}/salaray`, { query: { startDate: this.from, endDate: this.to } }),
        })));
        return { tab, items };
    }

    draw(data) {
        this.innerHTML = `<div>${chips(TABS, data.tab, 'tab')}</div>${this[`${data.tab}View`](data)}`;
    }

    range() {
        return `<label class="flex items-center gap-2 text-sm whitespace-nowrap">Từ <input type="date" name="from" value="${this.from}" class="w-44!"></label>
            <label class="flex items-center gap-2 text-sm whitespace-nowrap">Đến <input type="date" name="to" value="${this.to}" class="w-44!"></label>`;
    }

    actionsCell(...buttons) {
        return `<div class="flex flex-wrap justify-end gap-2">${buttons.join('')}</div>`;
    }

    staffView({ items }) {
        return section('Nhân viên', 'Tạo tài khoản và gán vai trò cho nhân viên.', button('+ Thêm nhân viên', 'addStaff', { tone: 'primary' }))
            + table(['Nhân viên', 'Liên hệ', 'Vai trò', 'Lương tháng', 'Trạng thái', ''], items.map(e => [
                esc(e.user?.name), `${esc(e.user?.email)}<br>${esc(e.user?.phoneNumber)}`,
                esc((e.user?.roleResponses ?? []).map(r => r.name).join(', ')), money(e.salary),
                e.status === 'ACTIVE' ? badge('Đang làm', 'success') : badge('Đã nghỉ'),
                e.status === 'ACTIVE' ? this.actionsCell(button('Sửa', 'editStaff', { id: e.id }), button('Cho nghỉ', 'endStaff', { id: e.id, tone: 'danger' })) : '',
            ]), 'Chưa có nhân viên');
    }

    rolesView({ items }) {
        return section('Vai trò', 'Mỗi vai trò gồm một nhóm quyền.', button('+ Thêm vai trò', 'addRole', { tone: 'primary' }))
            + table(['Vai trò', 'Quyền', ''], items.map(r => [
                esc(r.name), `${r.permissions?.length ?? 0} quyền`,
                this.actionsCell(button('Sửa', 'editRole', { id: r.id }), button('Tạm ngưng', 'removeRole', { id: r.id, tone: 'danger' })),
            ]), 'Chưa có vai trò');
    }

    shiftsView({ items }) {
        return section('Ca làm', 'Khung giờ dùng để phân lịch.', button('+ Thêm ca', 'addShift', { tone: 'primary' }))
            + table(['Ca', 'Giờ', 'Trạng thái', ''], items.map(s => [
                esc(s.name), `${hm(s.startTime)} – ${hm(s.endTime)}`,
                s.status === 'ACTIVE' ? badge('Đang dùng', 'success') : badge('Đã tắt'),
                this.actionsCell(button('Sửa', 'editShift', { id: s.id }), s.status === 'ACTIVE'
                    ? button('Tắt', 'removeShift', { id: s.id, tone: 'danger' }) : button('Bật lại', 'activateShift', { id: s.id })),
            ]), 'Chưa có ca làm');
    }

    scheduleView({ items }) {
        return section('Lịch làm', 'Phân ca cho nhân viên theo ngày.',
            `<input type="date" name="date" value="${this.date}" aria-label="Ngày" class="w-44!">${button('+ Phân ca', 'assign', { tone: 'primary' })}`)
            + table(['Nhân viên', 'Ca', 'Giờ', ''], items.map(w => [
                esc(w.employmentResponse?.user?.name), esc(w.shift?.name), `${hm(w.shift?.startTime)} – ${hm(w.shift?.endTime)}`,
                this.actionsCell(button('Đổi ca', 'changeShift', { id: w.id }), button('Huỷ', 'cancelSchedule', { id: w.id, tone: 'danger' })),
            ]), 'Chưa phân ca cho ngày này');
    }

    reviewView({ items }) {
        const time = (w, type) => {
            const at = w.attendances?.find(a => a.type === type)?.createdAt;
            return at ? new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—';
        };
        return section('Duyệt công', 'Chỉ công đã duyệt mới được tính lương.', this.range())
            + table(['Ngày', 'Nhân viên', 'Ca', 'Vào', 'Ra', 'Trạng thái', ''], items.map(w => [
                new Date(`${w.date}T00:00`).toLocaleDateString('vi-VN'), esc(w.employment?.user?.name), esc(w.shift?.name),
                time(w, 'CHECK_IN'), time(w, 'CHECK_OUT'), badge(...(REVIEW[w.attendanceStatus] ?? ['Chưa chấm'])),
                this.actionsCell(
                    w.attendanceStatus !== 'APPROVED' ? button('Duyệt', 'approve', { id: w.id, tone: 'primary' }) : '',
                    w.attendanceStatus !== 'REJECTED' ? button('Từ chối', 'reject', { id: w.id, tone: 'danger' }) : ''),
            ]), 'Không có ca nào trong khoảng này');
    }

    salaryView({ items }) {
        return section('Tính lương', 'Lương tháng × số ca đã duyệt ÷ 30 (máy chủ tính).', this.range() + button('Xuất CSV', 'csv'))
            + table(['Nhân viên', 'Lương tháng', 'Ca đã duyệt', 'Thực nhận'], items.map(e => [
                esc(e.user?.name), money(e.salary), e.shifts, `<b>${money(e.pay)}</b>`,
            ]), 'Chưa có nhân viên');
    }

    exportCsv() {
        const rows = [['Nhân viên', 'Email', 'Lương tháng', 'Ca đã duyệt', 'Thực nhận'],
            ...this.data.items.map(e => [e.user?.name, e.user?.email, e.salary, e.shifts, e.pay])];
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
        link.download = `bang-luong_${this.from}_${this.to}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    review(schedule, action) {
        return authorized('POST', `/work-schedule/${this.shop.id}/update-attendance-status/${schedule.employment.id}`,
            { body: [{ id: schedule.id, ...action }] });
    }

    editStaff(employment) {
        const creating = !employment.id;
        const mine = (employment.user?.roleResponses ?? []).map(r => r.name);
        const roles = this.data.roles;
        this.form({
            title: creating ? 'Thêm nhân viên' : `Sửa · ${employment.user.name}`,
            fields: [
                ...(creating ? [
                    { name: 'name', label: 'Họ tên', required: true },
                    { name: 'email', label: 'Email', type: 'email', required: true },
                    { name: 'phoneNumber', label: 'Số điện thoại', type: 'tel', required: true },
                    { name: 'password', label: 'Mật khẩu (ít nhất 8 ký tự)', type: 'password', required: true },
                ] : []),
                { name: 'salary', label: 'Lương tháng (đ)', type: 'number', min: 0, value: employment.salary, required: true },
                { name: 'workFrom', label: 'Ngày vào làm', type: 'date', value: employment.workFrom ?? isoDate(new Date()), required: true },
            ],
            body: `<p>Vai trò</p>${switches(roles.map(r => [r.id, r.name]), roles.filter(r => mine.includes(r.name)).map(r => r.id))}`,
            submit: ({ salary, workFrom, ...account }, form) => {
                const body = { salary: Number(salary), workFrom, roleIds: picked(form) };
                return creating
                    ? authorized('POST', `/employment/${this.shop.id}`, { body: { ...body, registerRequest: account } })
                    : authorized('PUT', `/employment/${employment.id}`, { body });
            },
        });
    }

    editRole(role) {
        this.form({
            title: role.id ? 'Sửa vai trò' : 'Thêm vai trò',
            fields: [{ name: 'name', label: 'Tên vai trò', value: role.name, required: true }],
            body: `<p>Quyền</p>${switches(this.data.permissions.map(p => [p.id, permissionLabel(p.name)]), (role.permissions ?? []).map(p => p.id))}`,
            submit: ({ name }, form) => authorized(role.id ? 'PUT' : 'POST', `/role/${role.id ?? this.shop.id}`,
                { body: { name, permissionIds: picked(form) } }),
        });
    }

    editShift(shift) {
        this.form({
            title: shift.id ? 'Sửa ca' : 'Thêm ca',
            fields: [
                { name: 'name', label: 'Tên ca', value: shift.name, required: true },
                { name: 'startTime', label: 'Bắt đầu', type: 'time', value: hm(shift.startTime), required: true },
                { name: 'endTime', label: 'Kết thúc', type: 'time', value: hm(shift.endTime), required: true },
            ],
            submit: body => authorized(shift.id ? 'PUT' : 'POST', `/shift/${shift.id ?? this.shop.id}`, { body }),
        });
    }

    assign() {
        const { employments, shifts } = this.data;
        this.form({
            title: `Phân ca ngày ${new Date(`${this.date}T00:00`).toLocaleDateString('vi-VN')}`,
            fields: [{ name: 'shiftId', label: 'Ca', type: 'select', options: shifts.map(s => [s.id, shiftText(s)]) }],
            body: `<p>Nhân viên</p>${switches(employments.map(e => [e.id, e.user?.name]))}`,
            submit: ({ shiftId }, form) => {
                const ids = picked(form);
                if (!shiftId) throw new Error('Hãy tạo ca làm trước ở tab Ca làm');
                if (!ids.length) throw new Error('Hãy chọn ít nhất một nhân viên');
                return authorized('POST', `/work-schedule/${this.shop.id}`, {
                    query: { date: this.date },
                    body: ids.map(employmentId => ({ shiftId: Number(shiftId), employmentId })),
                });
            },
        });
    }

    changeShift(schedule) {
        this.form({
            title: `Đổi ca · ${schedule.employmentResponse?.user?.name ?? ''}`,
            fields: [{ name: 'shiftId', label: 'Ca mới', type: 'select', value: schedule.shift?.id, options: this.data.shifts.map(s => [s.id, shiftText(s)]) }],
            submit: ({ shiftId }) => authorized('PATCH', `/work-schedule/${this.shop.id}`,
                { query: { workScheduleId: schedule.id }, body: { shiftId: Number(shiftId) } }),
        });
    }
}

customElements.define('staff-page', StaffPage);
