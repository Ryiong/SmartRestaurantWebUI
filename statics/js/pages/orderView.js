import { Categories, Products, Orders } from '../services/ResourceServices.js';
import { badge, money, num, table, dateTime, esc, formModal } from './ui.js';

export const ORDER_STATUS = {
    PENDING: ['Chờ thanh toán', 'warning'],
    PAID: ['Đã thanh toán', 'success'],
    CANCELLED: ['Đã huỷ', 'danger'],
    MERGED: ['Đã gộp', 'muted'],
};
export const orderBadge = order => badge(...(ORDER_STATUS[order.orderStatus] ?? [order.orderStatus]));
export const activeItems = order => (order.itemResponses ?? []).filter(i => i.itemStatus !== 'INACTIVE');
export const orderTotal = order => Number(order.totalPrice ?? activeItems(order).reduce((sum, i) => sum + Number(i.totalPrice), 0));

export const hhmm = value => value ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
const goneText = i => `Đã xoá${i.deletedByUserName ? ` bởi ${esc(i.deletedByUserName)}` : ''}${i.deletedAt ? ` · ${hhmm(i.deletedAt)}` : ''}`;

export const itemTable = (order, action = () => '') => table(['Món', 'SL', 'Thành tiền', 'Gọi lúc', ''],
    (order.itemResponses ?? []).map(i => {
        const gone = i.itemStatus === 'INACTIVE';
        return [
            `<span class="text-sm! ${gone ? 'line-through opacity-60' : ''}">${esc(i.productName)}</span>${i.note ? `<br><span class="text-primary-on-tint!">${esc(i.note)}</span>` : ''}`,
            num(i.quantity), money(i.totalPrice),
            `${dateTime(i.createdAt)}${i.userName ? `<br><span class="text-primary-on-tint!">${esc(i.userName)}</span>` : ''}`,
            gone ? `${badge('Đã huỷ', 'danger')}<br><span class="text-app-on-danger!">${goneText(i)}</span>` : action(i),
        ];
    }), 'Chưa có món');

// danh sách món gọn cho khung chi tiết bên cạnh sơ đồ bàn
export const compactItems = (order, action = () => '') => `<ul class="flex flex-col divide-y divide-primary-tint rounded-2xl border border-primary-tint">${(order.itemResponses ?? []).map(i => {
    const gone = i.itemStatus === 'INACTIVE';
    return `<li class="flex items-start justify-between gap-3 px-3 py-2 text-sm">
        <div class="min-w-0"><p class="${gone ? 'line-through opacity-60' : ''}"><b>${num(i.quantity)} ×</b> ${esc(i.productName)}</p>
            ${i.note ? `<p class="text-primary-on-tint!">${esc(i.note)}</p>` : ''}
            <p class="text-xs! text-primary-on-tint!">${hhmm(i.createdAt)}${i.userName ? ` · ${esc(i.userName)}` : ''}</p>
            ${gone ? `<p class="text-xs! text-app-on-danger!">${goneText(i)}</p>` : ''}</div>
        <div class="flex shrink-0 flex-col items-end gap-1"><b>${money(i.totalPrice)}</b>${gone ? badge('Đã huỷ', 'danger') : action(i)}</div>
    </li>`;
}).join('') || '<li class="px-3 py-2 text-sm">Chưa có món</li>'}</ul>`;

const STEP = 'size-10 rounded-xl border border-app-control bg-app-white text-xl font-bold leading-none text-primary-accent cursor-pointer hover:bg-primary-tint disabled:opacity-40 disabled:pointer-events-none';

export async function addDishes(shop, tableItem, done) {
    const categories = await Categories.list(shop.id, 'ACTIVE');
    const groups = await Promise.all(categories.map(async c => ({ ...c, products: await Products.list(c.id, 'ACTIVE') })));
    const list = groups.filter(g => g.products.length);
    const body = list.length ? `<div class="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto">${list.map(g => `
        <fieldset><legend class="text-sm font-bold uppercase text-primary-on-tint">${esc(g.name)}</legend>${g.products.map(p => `
            <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-primary-tint py-2" data-product="${p.id}">
                <p>${esc(p.name)} · <b>${money(p.price)}</b></p>
                <div class="flex items-center gap-2">
                    <button type="button" data-step="-1" data-price="${p.price}" aria-label="Giảm ${esc(p.name)}" disabled class="${STEP}">−</button>
                    <output data-quantity aria-label="Số lượng ${esc(p.name)}" class="w-8 text-center text-lg font-bold">0</output>
                    <button type="button" data-step="1" data-price="${p.price}" aria-label="Tăng ${esc(p.name)}" class="${STEP} bg-primary-surface2!">+</button>
                </div>
                <input type="text" placeholder="Ghi chú" aria-label="Ghi chú ${esc(p.name)}" data-note class="col-span-2">
            </div>`).join('')}
        </fieldset>`).join('')}</div>
        <p class="text-right">Tạm tính: <b data-total>${money(0)}</b></p>`
        : '<p>Chưa có món nào đang bán. Hãy thêm món ở trang Thực đơn.</p>';

    const element = formModal({
        title: `Gọi món · ${tableItem.name}`,
        body,
        ok: 'Gửi bếp',
        wide: true,
        async submit(_, form) {
            const items = [...form.querySelectorAll('[data-product]')].map(row => ({
                productId: Number(row.dataset.product),
                quantity: Number(row.querySelector('[data-quantity]').value),
                note: row.querySelector('[data-note]').value.trim() || null,
            })).filter(item => item.quantity > 0);
            if (!items.length) throw new Error('Hãy chọn số lượng cho ít nhất một món');
            await Orders.add(shop.id, tableItem.id, items);
            done();
        },
    });
    element.addEventListener('click', e => {
        const step = e.target.closest('[data-step]');
        if (!step) return;
        const row = step.closest('[data-product]');
        const output = row.querySelector('[data-quantity]');
        const next = Math.max(0, Number(output.value) + Number(step.dataset.step));
        output.value = next;
        row.querySelector('[data-step="-1"]').disabled = next === 0;
        const total = [...element.querySelectorAll('[data-product]')].reduce((sum, r) =>
            sum + Number(r.querySelector('[data-quantity]').value) * Number(r.querySelector('[data-step="1"]').dataset.price), 0);
        element.querySelector('[data-total]').textContent = money(total);
    });
    return element;
}
