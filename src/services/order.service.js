const Order = require('../models/Order.model');
const Product = require('../models/Product.model');
const Combo = require('../models/Combo.model');
const Discount = require('../models/Discount.model');
const Settings = require('../models/Settings.model');
const User = require('../models/User.model');

const badRequest = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const round = (n) => Math.round(Number(n) || 0);

/** Precio por kilo suelto: usa precioXKilo manual o lo deriva de lista / kilos */
const getKiloPrice = (product) => {
    if (!product) return 0;
    if (product.precioXKilo > 0) return product.precioXKilo;
    if (product.kilos > 0 && product.precioLista > 0) {
        return Math.round(product.precioLista / product.kilos);
    }
    return 0;
};

/** Precio por bolsa cerrada: aplica precio mayorista desde el mínimo configurado */
const getBagPrice = (product, quantity, wholesaleMinQuantity) => {
    if (!product) return 0;
    if (quantity >= wholesaleMinQuantity && product.precioMayor > 0) {
        return product.precioMayor;
    }
    return product.precioMenor > 0 ? product.precioMenor : (product.precio || 0);
};

const getWholesaleMinQuantity = async () => {
    const settings = await Settings.findOne().lean();
    const min = Number(settings?.wholesaleMinQuantity);
    return Number.isFinite(min) && min >= 1 ? min : 10;
};

const sanitizeShipping = (shipping = {}) => ({
    name: (shipping.name || '').toString().trim(),
    address: (shipping.address || '').toString().trim(),
    phone: (shipping.phone || '').toString().trim(),
    email: (shipping.email || '').toString().trim(),
    city: (shipping.city || '').toString().trim()
});

const getSurchargePercentage = (paymentMethod = '') => {
    if (paymentMethod.includes('Transferencia')) return 3.5;
    if (paymentMethod.includes('Tarjeta')) return 10;
    return 0;
};

/**
 * Crea un pedido recalculando TODOS los importes del lado del servidor
 * (precios por bolsa/mayor/kilo, cupones, recargos y stock).
 */
const createOrder = async (body = {}, user = null) => {
    const { items = [], paymentMethod = 'Efectivo', observations = '', shippingData = {}, discountCode } = body;

    if (!Array.isArray(items) || items.length === 0) {
        throw badRequest('El pedido no contiene productos');
    }

    const wholesaleMinQuantity = await getWholesaleMinQuantity();
    const stockRequirements = new Map(); // productId -> { product, units }
    const orderItems = [];
    let subtotal = 0;

    const requireStock = (product, units) => {
        const key = product._id.toString();
        const current = stockRequirements.get(key);
        if (current) current.units += units;
        else stockRequirements.set(key, { product, units });
    };

    for (const rawItem of items) {
        const quantity = Number(rawItem?.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) {
            throw badRequest('Cantidad inválida en uno de los productos');
        }

        if (rawItem.type === 'combo') {
            const combo = await Combo.findById(rawItem.product).populate('products.product');
            if (!combo || !combo.isActive) {
                throw badRequest('Uno de los combos ya no está disponible');
            }
            const unitPrice = round(combo.finalPrice);
            if (unitPrice <= 0) throw badRequest(`El combo ${combo.name} no tiene un precio válido`);
            if (!Number.isInteger(quantity)) throw badRequest('La cantidad de combos debe ser un número entero');

            for (const component of combo.products) {
                if (!component.product) throw badRequest(`El combo ${combo.name} tiene productos no disponibles`);
                requireStock(component.product, component.quantity * quantity);
            }

            orderItems.push({
                product: combo._id,
                nombre: combo.name,
                precio: unitPrice,
                quantity,
                type: 'combo',
                purchaseMode: 'bag',
                extraKilos: 0
            });
            subtotal += unitPrice * quantity;
            continue;
        }

        const product = await Product.findById(rawItem.product);
        if (!product || product.isDeleted || !product.isActive) {
            throw badRequest('Uno de los productos ya no está disponible');
        }

        const purchaseMode = rawItem.purchaseMode === 'kilo' ? 'kilo' : 'bag';
        let unitPrice;
        let requiredUnits;

        if (purchaseMode === 'kilo') {
            if (!Number.isInteger(quantity)) throw badRequest('La cantidad en kilos debe ser un número entero');
            if (!product.esAlimento) throw badRequest(`${product.nombre} no se vende por kilo`);
            unitPrice = getKiloPrice(product);
            if (unitPrice <= 0) throw badRequest(`${product.nombre} no tiene precio por kilo`);
            const bagWeight = product.kilos > 0 ? product.kilos : 1;
            requiredUnits = Math.ceil(quantity / bagWeight);
        } else {
            if (!Number.isInteger(quantity)) throw badRequest('La cantidad de bolsas debe ser un número entero');
            unitPrice = getBagPrice(product, quantity, wholesaleMinQuantity);
            if (unitPrice <= 0) throw badRequest(`${product.nombre} no tiene un precio válido`);
            requiredUnits = quantity;
        }

        requireStock(product, requiredUnits);

        orderItems.push({
            product: product._id,
            nombre: product.nombre,
            precio: unitPrice,
            quantity,
            type: 'product',
            purchaseMode,
            extraKilos: 0
        });
        subtotal += unitPrice * quantity;
    }

    // Validar stock antes de tocar la base
    for (const { product, units } of stockRequirements.values()) {
        if ((product.stock || 0) < units) {
            throw badRequest(`Stock insuficiente para ${product.nombre}. Disponible: ${product.stock || 0}`);
        }
    }

    // Cupón
    let appliedDiscount = null;
    let discountValue = 0;

    if (discountCode) {
        const code = discountCode.toString().trim().toUpperCase();
        const coupon = await Discount.findOne({ code });
        if (!coupon || !coupon.isValid()) {
            throw badRequest('El cupón no es válido o ya expiró');
        }
        if (coupon.assignedTo && (!user || coupon.assignedTo.toString() !== user._id.toString())) {
            throw badRequest('Este cupón no es válido para tu cuenta');
        }
        if (coupon.targetAudience === 'mayorista' && !user) {
            throw badRequest('Este cupón es exclusivo para clientes registrados');
        }
        if (coupon.targetAudience === 'minorista' && user) {
            throw badRequest('Este cupón es solo para clientes minoristas');
        }
        if (subtotal < (coupon.minPurchase || 0)) {
            throw badRequest(`La compra mínima para este cupón es de $${coupon.minPurchase}`);
        }

        if (coupon.type === 'percentage') {
            discountValue = round((subtotal * coupon.value) / 100);
        } else if (coupon.type === 'fixed') {
            discountValue = Math.min(coupon.value, subtotal);
        } else {
            discountValue = 0; // envío gratis (no se cobra envío en el sitio)
        }
        appliedDiscount = coupon;
    }

    const method = String(paymentMethod || 'Efectivo').trim();
    const discountedTotal = Math.max(0, subtotal - discountValue);
    const surcharge = round((discountedTotal * getSurchargePercentage(method)) / 100);
    const total = discountedTotal + surcharge;

    const order = await Order.create({
        user: user ? user._id : null,
        isGuestOrder: !user,
        items: orderItems,
        subtotal,
        discountCode: appliedDiscount ? appliedDiscount.code : undefined,
        discountValue,
        surcharge,
        total,
        exchangeRate: 1,
        subtotalARS: subtotal,
        totalARS: total,
        shippingData: sanitizeShipping(shippingData),
        paymentMethod: method,
        observations: (observations || '').toString().slice(0, 1000),
        status: 'pendiente'
    });

    // Descontar stock
    try {
        for (const { product, units } of stockRequirements.values()) {
            const result = await Product.updateOne(
                { _id: product._id, stock: { $gte: units } },
                { $inc: { stock: -units } }
            );
            if (result.modifiedCount === 0) {
                throw badRequest(`Stock insuficiente para ${product.nombre}`);
            }
        }
    } catch (error) {
        // Revertir el pedido si falló la reserva de stock
        await Order.deleteOne({ _id: order._id });
        throw error;
    }

    if (appliedDiscount) {
        await Discount.updateOne({ _id: appliedDiscount._id }, { $inc: { usageCount: 1 } });
    }

    if (user) {
        const pointsEarned = Math.floor(total / 100);
        if (pointsEarned > 0) {
            await User.updateOne({ _id: user._id }, { $inc: { points: pointsEarned } });
        }
    }

    return order;
};

module.exports = {
    createOrder,
    getKiloPrice,
    getBagPrice,
    getWholesaleMinQuantity
};
