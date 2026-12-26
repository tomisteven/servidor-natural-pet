const Order = require('../models/Order.model');
const OrderService = require('../services/order.service');

// @desc    Crear un nuevo pedido (usuario autenticado)
// @route   POST /api/orders
exports.createOrder = async (req, res, next) => {
    try {
        const order = await OrderService.createOrder(req.body, req.user);
        res.status(201).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Crear un pedido como invitado (sin autenticación)
// @route   POST /api/orders/guest
exports.createGuestOrder = async (req, res, next) => {
    try {
        const order = await OrderService.createOrder(req.body, null);
        res.status(201).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Obtener pedidos del usuario actual
// @route   GET /api/orders/my-orders
exports.getMyOrders = async (req, res, next) => {
    try {
        const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Obtener todos los pedidos (Admin)
// @route   GET /api/orders
exports.getAllOrders = async (req, res, next) => {
    try {
        const orders = await Order.find().populate('user', 'nombre email').sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Actualizar estado del pedido (Admin)
// @route   PUT /api/orders/:id
exports.updateOrderStatus = async (req, res, next) => {
    try {
        const allowedStatuses = ['pendiente', 'procesando', 'enviado', 'entregado', 'cancelado'];
        if (!allowedStatuses.includes(req.body.status)) {
            return res.status(400).json({
                success: false,
                message: 'Estado de pedido inválido'
            });
        }

        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true, runValidators: true }
        );

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Pedido no encontrado'
            });
        }

        res.status(200).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};
