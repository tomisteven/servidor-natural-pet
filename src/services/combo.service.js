const Combo = require('../models/Combo.model');
const Product = require('../models/Product.model');

const CARD_SURCHARGE = 1.1; // 10% recargo con tarjeta

const round = (n) => Math.round(Number(n) || 0);

class ComboService {
    async createCombo(comboData) {
        const data = { ...comboData };
        await this.calculatePrices(data);
        const combo = new Combo(data);
        return await combo.save();
    }

    async getAllCombos(user = null) {
        const isAdmin = user && user.role === 'admin';
        const filter = isAdmin ? {} : { isActive: true };
        const combos = await Combo.find(filter)
            .populate('products.product')
            .sort({ createdAt: -1 });
        return combos.map(combo => this.applyDynamicPricing(combo));
    }

    async getComboById(id, user = null) {
        const isAdmin = user && user.role === 'admin';
        const combo = await Combo.findById(id).populate('products.product');
        if (!combo || (!combo.isActive && !isAdmin)) {
            throw Object.assign(new Error('Combo no encontrado'), { statusCode: 404 });
        }
        return this.applyDynamicPricing(combo);
    }

    async updateCombo(id, updateData) {
        const combo = await Combo.findById(id);
        if (!combo) throw Object.assign(new Error('Combo no encontrado'), { statusCode: 404 });

        const allowed = ['name', 'description', 'products', 'discountPercentage', 'isActive', 'isExclusive', 'exclusiveFinalPrice'];
        allowed.forEach(field => {
            if (updateData[field] !== undefined) combo[field] = updateData[field];
        });

        // Si cambian productos o descuento, recalcular precios siempre
        if (updateData.products !== undefined || updateData.discountPercentage !== undefined) {
            await this.calculatePrices(combo);
        }

        return await combo.save();
    }

    async deleteCombo(id) {
        const combo = await Combo.findByIdAndDelete(id);
        if (!combo) throw Object.assign(new Error('Combo no encontrado'), { statusCode: 404 });
        return combo;
    }

    async calculatePrices(comboData) {
        if (!Array.isArray(comboData.products) || comboData.products.length === 0) {
            throw Object.assign(new Error('El combo debe incluir al menos un producto'), { statusCode: 400 });
        }

        let basePrice = 0;

        for (const item of comboData.products) {
            const product = await Product.findById(item.product);
            if (!product || product.isDeleted) {
                throw Object.assign(new Error(`Producto ${item.product} no encontrado`), { statusCode: 404 });
            }
            if (product.stock < item.quantity) {
                throw Object.assign(new Error(`Stock insuficiente para el producto ${product.nombre}`), { statusCode: 400 });
            }
            const unitPrice = product.precio > 0 ? product.precio : (product.precioMenor || 0);
            basePrice += unitPrice * item.quantity;
        }

        comboData.basePrice = round(basePrice);

        let discount = Number(comboData.discountPercentage) || 0;
        discount = Math.min(100, Math.max(0, discount));
        comboData.discountPercentage = discount;

        // El precio final siempre se recalcula a partir del descuento
        comboData.finalPrice = round(basePrice * (1 - discount / 100));
        comboData.finalPriceWithCard = round(comboData.finalPrice * CARD_SURCHARGE);
    }

    // Recalcular precios en base a productos populados (precios siempre actualizados)
    applyDynamicPricing(combo) {
        if (!combo || !combo.products) return combo;

        let dynamicBasePrice = 0;
        let hasMissingProduct = false;

        combo.products.forEach(item => {
            const product = item.product;
            if (product) {
                const unitPrice = product.precio > 0 ? product.precio : (product.precioMenor || 0);
                dynamicBasePrice += unitPrice * item.quantity;
            } else {
                hasMissingProduct = true;
            }
        });

        if (!hasMissingProduct && dynamicBasePrice > 0) {
            const discount = Number(combo.discountPercentage) || 0;
            combo.basePrice = round(dynamicBasePrice);
            combo.finalPrice = round(dynamicBasePrice * (1 - discount / 100));
            combo.finalPriceWithCard = round(combo.finalPrice * CARD_SURCHARGE);
        }

        return combo;
    }
}

module.exports = new ComboService();
