const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const { getJwtSecret } = require('../config/auth');

const extractToken = (req) => {
    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        return req.headers.authorization.split(' ')[1];
    }
    return null;
};

/**
 * Middleware obligatorio: exige un token válido y un usuario activo.
 */
exports.protect = async (req, res, next) => {
    const token = extractToken(req);

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'No autorizado para acceder a esta ruta'
        });
    }

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'No autorizado para acceder a esta ruta'
            });
        }

        if (user.isActive === false) {
            return res.status(401).json({
                success: false,
                message: 'Tu cuenta está desactivada. Contactá al administrador.'
            });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'No autorizado para acceder a esta ruta'
        });
    }
};

/**
 * Middleware opcional: si hay un token válido completa req.user.
 * Si no hay token o es inválido, continúa como invitado.
 * Útil para endpoints públicos que muestran más info a administradores
 * (por ejemplo, productos inactivos) o para validar cupones.
 */
exports.protectOptional = async (req, res, next) => {
    const token = extractToken(req);
    if (!token) return next();

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.id);
        if (user && user.isActive !== false) {
            req.user = user;
        }
    } catch (error) {
        // Token inválido o expirado: seguimos como invitado.
    }
    next();
};

exports.isAdmin = (req) => req.user && req.user.role === 'admin';

exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `El rol de usuario (${req.user?.role || 'invitado'}) no está autorizado para acceder a esta ruta`
            });
        }
        next();
    };
};
