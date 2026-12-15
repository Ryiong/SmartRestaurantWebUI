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

export const itemTable = (order, action = () => '') => table(['Món', 'SL', 'Thành tiền', 'Gọi lúc', ''],
    (order.itemResponses ?? []).map(i => {
        const gone = i.itemStatus === 'INACTIVE';
        return [
            `<span class="text-sm! ${gone ? 'line-through opacity-60' : ''}">${esc(i.productName)}</span>${i.note ? `<br><span class="text-primary-on-tint!">${esc(i.note)}</span>` : ''}`,
            num(i.quantity), money(i.totalPrice), dateTime(i.createdAt), gone ? badge('Đã huỷ', 'danger') : action(i),
        ];
    }), 'Chưa có món');

export async function addDishes(shop, tableItem, done) {
    const categories = await Categories.list(shop.id, 'ACTIVE');
    const groups = await Promise.all(categories.map(async c => ({ ...c, products: await Products.list(c.id, 'ACTIVE') })));
    const list = groups.filter(g => g.products.length);
    const body = list.length ? `<div class="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto">${list.map(g => `
        <fieldset><legend class="text-sm font-bold uppercase text-primary-on-tint">${esc(g.name)}</legend>${g.products.map(p => `
            <div class="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-x-3 gap-y-1 border-b border-primary-tint py-2" data-product="${p.id}">
                <p>${esc(p.name)} · <b>${money(p.price)}</b></p>
                <input type="number" min="0" step="1" value="" placeholder="0" aria-label="Số lượng ${esc(p.name)}" data-quantity>
                <input type="text" placeholder="Ghi chú" aria-label="Ghi chú ${esc(p.name)}" data-note class="col-span-2">
            </div>`).join('')}
        </fieldset>`).join('')}</div>`
        : '<p>Chưa có món nào đang bán. Hãy thêm món ở trang Thực đơn.</p>';

    formModal({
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
            if (!items.length) throw new Error('Hãy nhập số lượng cho ít nhất một món');
            await Orders.add(shop.id, tableItem.id, items);
            done();
        },
    });
}
